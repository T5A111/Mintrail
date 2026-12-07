package tron

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"math/big"
	"net/http"
	"strings"
	"time"

	"github.com/mintrail/mintrail/internal/chain"
)

const (
	// Official Tether TRC20 USDT contract on TRON Mainnet (6 decimals).
	TRC20USDTContract = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t"
)

// Watcher polls TronGrid public API for confirmed incoming TRC20 USDT transfers.
type Watcher struct {
	address      string
	pollInterval time.Duration
	client       *http.Client
	logger       *slog.Logger
	seenTx       map[string]struct{}
	startedAtMs  int64
}

func NewWatcher(address string, logger *slog.Logger) *Watcher {
	if logger == nil {
		logger = slog.Default()
	}
	return &Watcher{
		address:      strings.TrimSpace(address),
		pollInterval: 6 * time.Second,
		client:       &http.Client{Timeout: 8 * time.Second},
		logger:       logger,
		seenTx:       make(map[string]struct{}),
		startedAtMs:  time.Now().Add(-15 * time.Minute).UnixMilli(),
	}
}

func (w *Watcher) ChainID() string           { return "tron" }
func (w *Watcher) Family() chain.ChainFamily { return chain.FamilyTron }

func (w *Watcher) Run(ctx context.Context, onTransfer chain.TransferHandler) error {
	if w.address == "" {
		return nil
	}
	w.logger.Info("tron watcher started", "address", w.address)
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
	endpoint := fmt.Sprintf(
		"https://api.trongrid.io/v1/accounts/%s/transactions/trc20?only_confirmed=true&only_to=true&limit=25&contract_address=%s&min_timestamp=%d",
		w.address, TRC20USDTContract, w.startedAtMs,
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return
	}
	resp, err := w.client.Do(req)
	if err != nil {
		return
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return
	}

	var payload struct {
		Data []struct {
			TransactionID  string `json:"transaction_id"`
			From           string `json:"from"`
			To             string `json:"to"`
			Value          string `json:"value"`
			BlockTimestamp int64  `json:"block_timestamp"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return
	}

	for _, tx := range payload.Data {
		if tx.TransactionID == "" || !strings.EqualFold(tx.To, w.address) {
			continue
		}
		if _, dup := w.seenTx[tx.TransactionID]; dup {
			continue
		}
		amt, ok := new(big.Int).SetString(strings.TrimSpace(tx.Value), 10)
		if !ok || amt.Sign() <= 0 {
			continue
		}
		w.seenTx[tx.TransactionID] = struct{}{}
		if onTransfer != nil {
			_ = onTransfer(ctx, chain.IncomingTransfer{
				ChainID:       "tron",
				TokenSymbol:   "USDT",
				TokenContract: TRC20USDTContract,
				ToAddress:     w.address,
				FromAddress:   tx.From,
				AmountUnits:   amt,
				TxHash:        tx.TransactionID,
				Confirmations: 1,
			})
		}
	}
}
