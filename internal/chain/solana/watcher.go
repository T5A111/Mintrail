package solana

import (
	"bytes"
	"context"
	"encoding/json"
	"log/slog"
	"math/big"
	"net/http"
	"strings"
	"time"

	"github.com/mintrail/mintrail/internal/chain"
)

const (
	// Official Solana SPL Mint addresses (6 decimals each).
	SPLUSDCMint = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
	SPLUSDTMint = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"
	DefaultRPC  = "https://api.mainnet-beta.solana.com"
)

// Watcher polls Solana mainnet JSON-RPC for finalized incoming SPL USDC/USDT transfers.
type Watcher struct {
	address      string
	rpcURL       string
	pollInterval time.Duration
	client       *http.Client
	logger       *slog.Logger
	seenSigs     map[string]struct{}
}

func NewWatcher(address string, logger *slog.Logger) *Watcher {
	if logger == nil {
		logger = slog.Default()
	}
	return &Watcher{
		address:      strings.TrimSpace(address),
		rpcURL:       DefaultRPC,
		pollInterval: 8 * time.Second,
		client:       &http.Client{Timeout: 8 * time.Second},
		logger:       logger,
		seenSigs:     make(map[string]struct{}),
	}
}

func (w *Watcher) ChainID() string           { return "solana" }
func (w *Watcher) Family() chain.ChainFamily { return chain.FamilySolana }

func (w *Watcher) Run(ctx context.Context, onTransfer chain.TransferHandler) error {
	if w.address == "" {
		return nil
	}
	w.logger.Info("solana watcher started", "address", w.address)
	ticker := time.NewTicker(w.pollInterval)
	defer ticker.Stop()

	for {
		w.pollOnce(ctx, onTransfer)
		select {
		case <-ctx.Done():
			return nil
		case <-ticker.C:
		}
	}
}

func (w *Watcher) pollOnce(ctx context.Context, onTransfer func(context.Context, chain.IncomingTransfer) error) {
	sigBody, _ := json.Marshal(map[string]any{
		"jsonrpc": "2.0",
		"id":      1,
		"method":  "getSignaturesForAddress",
		"params":  []any{w.address, map[string]any{"limit": 10, "commitment": "finalized"}},
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, w.rpcURL, bytes.NewReader(sigBody))
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := w.client.Do(req)
	if err != nil {
		return
	}
	defer func() { _ = resp.Body.Close() }()

	var sigResp struct {
		Result []struct {
			Signature string `json:"signature"`
			Err       any    `json:"err"`
		} `json:"result"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&sigResp); err != nil {
		return
	}

	for _, item := range sigResp.Result {
		if item.Signature == "" || item.Err != nil {
			continue
		}
		if _, dup := w.seenSigs[item.Signature]; dup {
			continue
		}
		w.seenSigs[item.Signature] = struct{}{}
		w.inspectTx(ctx, item.Signature, onTransfer)
	}
}

func (w *Watcher) inspectTx(ctx context.Context, sig string, onTransfer func(context.Context, chain.IncomingTransfer) error) {
	txBody, _ := json.Marshal(map[string]any{
		"jsonrpc": "2.0",
		"id":      2,
		"method":  "getTransaction",
		"params": []any{
			sig,
			map[string]any{"encoding": "jsonParsed", "maxSupportedTransactionVersion": 0, "commitment": "finalized"},
		},
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, w.rpcURL, bytes.NewReader(txBody))
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := w.client.Do(req)
	if err != nil {
		return
	}
	defer func() { _ = resp.Body.Close() }()

	type tokenBal struct {
		AccountIndex int    `json:"accountIndex"`
		Mint         string `json:"mint"`
		Owner        string `json:"owner"`
		UITokenAmt   struct {
			Amount string `json:"amount"`
		} `json:"uiTokenAmount"`
	}
	var txResp struct {
		Result *struct {
			Meta *struct {
				PreTokenBalances  []tokenBal `json:"preTokenBalances"`
				PostTokenBalances []tokenBal `json:"postTokenBalances"`
			} `json:"meta"`
		} `json:"result"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&txResp); err != nil || txResp.Result == nil || txResp.Result.Meta == nil {
		return
	}

	preMap := make(map[string]*big.Int)
	for _, b := range txResp.Result.Meta.PreTokenBalances {
		if b.Owner != w.address {
			continue
		}
		if v, ok := new(big.Int).SetString(b.UITokenAmt.Amount, 10); ok {
			preMap[b.Mint] = v
		}
	}
	for _, b := range txResp.Result.Meta.PostTokenBalances {
		if b.Owner != w.address {
			continue
		}
		sym := ""
		if b.Mint == SPLUSDCMint {
			sym = "USDC"
		} else if b.Mint == SPLUSDTMint {
			sym = "USDT"
		} else {
			continue
		}
		postVal, ok := new(big.Int).SetString(b.UITokenAmt.Amount, 10)
		if !ok {
			continue
		}
		preVal := preMap[b.Mint]
		if preVal == nil {
			preVal = big.NewInt(0)
		}
		diff := new(big.Int).Sub(postVal, preVal)
		if diff.Sign() > 0 && onTransfer != nil {
			_ = onTransfer(ctx, chain.IncomingTransfer{
				ChainID:       "solana",
				TokenSymbol:   sym,
				TokenContract: b.Mint,
				ToAddress:     w.address,
				AmountUnits:   diff,
				TxHash:        sig,
				Confirmations: 1,
			})
		}
	}
}
