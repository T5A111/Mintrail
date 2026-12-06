package chain

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"math/big"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/mintrail/mintrail/internal/netutil"
)

const erc20TransferTopic = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"

// RPCHealthResult reports latency and status for a single chain's RPC endpoint.
type RPCHealthResult struct {
	ChainID     string `json:"chain_id"`
	Name        string `json:"name"`
	RPCURL      string `json:"rpc_url"`
	OK          bool   `json:"ok"`
	LatencyMs   int64  `json:"latency_ms"`
	BlockHeight uint64 `json:"block_height,omitempty"`
	Error       string `json:"error,omitempty"`
}

// VerifyTransaction queries the chain RPC on-demand for a specific txHash and returns
// all verified official stablecoin transfers found in that transaction.
// For non-EVM chains (TRON/Solana), expectedAddr should be the merchant's configured address.
func VerifyTransaction(ctx context.Context, spec ChainSpec, rpcURLs []string, txHash, expectedAddr string) ([]IncomingTransfer, error) {
	txHash = strings.TrimSpace(txHash)
	if txHash == "" {
		return nil, fmt.Errorf("tx_hash is required")
	}
	if len(rpcURLs) == 0 {
		rpcURLs = spec.DefaultRPCURLs
	}
	client := netutil.NewSafeHTTPClient(10 * time.Second)

	switch spec.Family {
	case FamilyEVM:
		return verifyEVMTransaction(ctx, client, spec, rpcURLs, txHash)
	case FamilyTron:
		return verifyTronTransaction(ctx, client, spec, rpcURLs, txHash, expectedAddr)
	case FamilySolana:
		return verifySolanaTransaction(ctx, client, spec, rpcURLs, txHash, expectedAddr)
	default:
		return nil, fmt.Errorf("unsupported chain family %q", spec.Family)
	}
}

func verifyEVMTransaction(ctx context.Context, client *http.Client, spec ChainSpec, rpcURLs []string, txHash string) ([]IncomingTransfer, error) {
	if !strings.HasPrefix(txHash, "0x") && !strings.HasPrefix(txHash, "0X") {
		txHash = "0x" + txHash
	}

	var lastErr error
	for _, rpcURL := range rpcURLs {
		rpcURL = strings.TrimSpace(rpcURL)
		if rpcURL == "" {
			continue
		}
		transfers, err := verifyEVMTransactionSingleRPC(ctx, client, spec, rpcURL, txHash)
		if err == nil {
			return transfers, nil
		}
		lastErr = err
	}
	if lastErr != nil {
		return nil, lastErr
	}
	return nil, fmt.Errorf("no RPC URL available for %s", spec.ChainID)
}

func verifyEVMTransactionSingleRPC(ctx context.Context, client *http.Client, spec ChainSpec, rpcURL, txHash string) ([]IncomingTransfer, error) {
	var receipt struct {
		Status      string `json:"status"`
		BlockNumber string `json:"blockNumber"`
		Logs        []struct {
			Address string   `json:"address"`
			Topics  []string `json:"topics"`
			Data    string   `json:"data"`
		} `json:"logs"`
	}
	if err := jsonRPCCall(ctx, client, rpcURL, "eth_getTransactionReceipt", []any{txHash}, &receipt); err != nil {
		return nil, err
	}
	if receipt.BlockNumber == "" {
		return nil, fmt.Errorf("交易尚未上鏈或查無此交易雜湊")
	}
	if strings.ToLower(receipt.Status) != "0x1" {
		return nil, fmt.Errorf("該筆鏈上交易執行失敗 (status=%s)", receipt.Status)
	}

	txBlock, err := parseHexUint64(receipt.BlockNumber)
	if err != nil {
		return nil, err
	}

	var latestHex string
	confirmations := uint64(1)
	if err := jsonRPCCall(ctx, client, rpcURL, "eth_blockNumber", []any{}, &latestHex); err == nil {
		if latest, bErr := parseHexUint64(latestHex); bErr == nil && latest >= txBlock {
			confirmations = latest - txBlock + 1
		}
	}

	tokenByAddr := make(map[string]TokenSpec, len(spec.Tokens))
	for _, t := range spec.Tokens {
		tokenByAddr[strings.ToLower(t.Contract)] = t
	}

	var out []IncomingTransfer
	for _, lg := range receipt.Logs {
		tok, ok := tokenByAddr[strings.ToLower(lg.Address)]
		if !ok {
			continue
		}
		if len(lg.Topics) < 3 || strings.ToLower(lg.Topics[0]) != erc20TransferTopic {
			continue
		}
		toHex := strings.TrimPrefix(strings.ToLower(lg.Topics[2]), "0x")
		if len(toHex) < 40 {
			continue
		}
		toAddr := "0x" + toHex[len(toHex)-40:]

		rawHex := strings.TrimPrefix(strings.ToLower(lg.Data), "0x")
		if rawHex == "" {
			continue
		}
		rawVal, ok := new(big.Int).SetString(rawHex, 16)
		if !ok || rawVal.Sign() <= 0 {
			continue
		}
		units := normalizeTo6Decimals(rawVal, tok.Decimals)
		if units.Sign() <= 0 {
			continue
		}
		out = append(out, IncomingTransfer{
			ChainID:       spec.ChainID,
			TokenSymbol:   tok.Symbol,
			ToAddress:     toAddr,
			AmountUnits:   units,
			TxHash:        strings.ToLower(txHash),
			BlockNumber:   txBlock,
			Confirmations: confirmations,
		})
	}
	return out, nil
}

func verifyTronTransaction(ctx context.Context, client *http.Client, spec ChainSpec, rpcURLs []string, txHash, expectedAddr string) ([]IncomingTransfer, error) {
	base := "https://api.trongrid.io"
	if len(rpcURLs) > 0 && strings.TrimSpace(rpcURLs[0]) != "" {
		base = strings.TrimRight(strings.TrimSpace(rpcURLs[0]), "/")
	}
	endpoint := fmt.Sprintf("%s/v1/transactions/%s/events", base, txHash)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, err
	}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode >= 300 {
		return nil, fmt.Errorf("TronGrid HTTP %d", resp.StatusCode)
	}

	var payload struct {
		Data []struct {
			BlockNumber     uint64 `json:"block_number"`
			ContractAddress string `json:"contract_address"`
			EventName       string `json:"event_name"`
			Result          struct {
				To    string `json:"to"`
				Value string `json:"value"`
			} `json:"result"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return nil, err
	}

	expectedHex, err := tronBase58ToHex20(expectedAddr)
	if err != nil {
		return nil, fmt.Errorf("商家 TRON 收款地址無效：%w", err)
	}

	tokenByContract := make(map[string]TokenSpec, len(spec.Tokens))
	for _, t := range spec.Tokens {
		tokenByContract[strings.TrimSpace(t.Contract)] = t
	}

	var out []IncomingTransfer
	for _, ev := range payload.Data {
		if ev.EventName != "Transfer" {
			continue
		}
		tok, ok := tokenByContract[strings.TrimSpace(ev.ContractAddress)]
		if !ok {
			continue
		}
		evToHex := normalizeTronResultAddress(ev.Result.To)
		if evToHex == "" || !strings.EqualFold(evToHex, expectedHex) {
			continue
		}
		val, ok := new(big.Int).SetString(strings.TrimSpace(ev.Result.Value), 10)
		if !ok || val.Sign() <= 0 {
			continue
		}
		out = append(out, IncomingTransfer{
			ChainID:       spec.ChainID,
			TokenSymbol:   tok.Symbol,
			ToAddress:     strings.TrimSpace(expectedAddr),
			AmountUnits:   normalizeTo6Decimals(val, tok.Decimals),
			TxHash:        txHash,
			BlockNumber:   ev.BlockNumber,
			Confirmations: spec.RequiredConfirmations,
		})
	}
	return out, nil
}

const base58Alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

// tronBase58ToHex20 decodes a TRON Base58Check address (T...) to its lowercase 40-char hex address (without 0x/41 prefix).
func tronBase58ToHex20(addr string) (string, error) {
	addr = strings.TrimSpace(addr)
	if addr == "" {
		return "", fmt.Errorf("empty tron address")
	}
	num := new(big.Int)
	base := big.NewInt(58)
	for i := 0; i < len(addr); i++ {
		idx := strings.IndexByte(base58Alphabet, addr[i])
		if idx < 0 {
			return "", fmt.Errorf("invalid base58 char")
		}
		num.Mul(num, base)
		num.Add(num, big.NewInt(int64(idx)))
	}
	raw := num.Bytes()
	// TRON Base58Check payload is 21 bytes (0x41 + 20-byte addr) + 4-byte checksum = 25 bytes.
	if len(raw) < 25 || raw[0] != 0x41 {
		return "", fmt.Errorf("unexpected tron address length/prefix")
	}
	return fmt.Sprintf("%x", raw[1:21]), nil
}

// normalizeTronResultAddress extracts the lowercase 40-char hex address from TronGrid event result.to
// (which may be "0x...", "41...", or a Base58 "T..." string).
func normalizeTronResultAddress(to string) string {
	to = strings.TrimSpace(to)
	if to == "" {
		return ""
	}
	if strings.HasPrefix(to, "T") {
		if h, err := tronBase58ToHex20(to); err == nil {
			return h
		}
		return ""
	}
	clean := strings.TrimPrefix(strings.ToLower(to), "0x")
	if len(clean) == 42 && strings.HasPrefix(clean, "41") {
		return clean[2:]
	}
	if len(clean) >= 40 {
		return clean[len(clean)-40:]
	}
	return ""
}

func verifySolanaTransaction(ctx context.Context, client *http.Client, spec ChainSpec, rpcURLs []string, txHash, expectedAddr string) ([]IncomingTransfer, error) {
	rpcURL := "https://api.mainnet-beta.solana.com"
	if len(rpcURLs) > 0 && strings.TrimSpace(rpcURLs[0]) != "" {
		rpcURL = strings.TrimSpace(rpcURLs[0])
	}
	var result struct {
		Slot uint64 `json:"slot"`
		Meta struct {
			Err              any `json:"err"`
			PreTokenBalances []struct {
				Mint          string `json:"mint"`
				Owner         string `json:"owner"`
				UITokenAmount struct {
					Amount string `json:"amount"`
				} `json:"uiTokenAmount"`
			} `json:"preTokenBalances"`
			PostTokenBalances []struct {
				Mint          string `json:"mint"`
				Owner         string `json:"owner"`
				UITokenAmount struct {
					Amount string `json:"amount"`
				} `json:"uiTokenAmount"`
			} `json:"postTokenBalances"`
		} `json:"meta"`
	}
	params := []any{txHash, map[string]any{"encoding": "jsonParsed", "maxSupportedTransactionVersion": 0}}
	if err := jsonRPCCall(ctx, client, rpcURL, "getTransaction", params, &result); err != nil {
		return nil, err
	}
	if result.Slot == 0 {
		return nil, fmt.Errorf("Solana 查無此交易簽名")
	}
	if result.Meta.Err != nil {
		return nil, fmt.Errorf("Solana 交易執行失敗")
	}

	tokenByMint := make(map[string]TokenSpec, len(spec.Tokens))
	for _, t := range spec.Tokens {
		tokenByMint[strings.TrimSpace(t.Contract)] = t
	}

	preByMint := make(map[string]*big.Int)
	for _, b := range result.Meta.PreTokenBalances {
		if b.Owner != expectedAddr {
			continue
		}
		if v, ok := new(big.Int).SetString(b.UITokenAmount.Amount, 10); ok {
			if preByMint[b.Mint] == nil {
				preByMint[b.Mint] = new(big.Int)
			}
			preByMint[b.Mint].Add(preByMint[b.Mint], v)
		}
	}
	postByMint := make(map[string]*big.Int)
	for _, b := range result.Meta.PostTokenBalances {
		if b.Owner != expectedAddr {
			continue
		}
		if v, ok := new(big.Int).SetString(b.UITokenAmount.Amount, 10); ok {
			if postByMint[b.Mint] == nil {
				postByMint[b.Mint] = new(big.Int)
			}
			postByMint[b.Mint].Add(postByMint[b.Mint], v)
		}
	}

	var out []IncomingTransfer
	for mint, postVal := range postByMint {
		tok, ok := tokenByMint[mint]
		if !ok {
			continue
		}
		preVal := preByMint[mint]
		if preVal == nil {
			preVal = new(big.Int)
		}
		delta := new(big.Int).Sub(postVal, preVal)
		if delta.Sign() <= 0 {
			continue
		}
		out = append(out, IncomingTransfer{
			ChainID:       spec.ChainID,
			TokenSymbol:   tok.Symbol,
			ToAddress:     expectedAddr,
			AmountUnits:   normalizeTo6Decimals(delta, tok.Decimals),
			TxHash:        txHash,
			BlockNumber:   result.Slot,
			Confirmations: spec.RequiredConfirmations,
		})
	}
	return out, nil
}

// ProbeRPCHealth measures latency and block height for a chain's primary RPC endpoint.
func ProbeRPCHealth(ctx context.Context, spec ChainSpec, rpcURL string) RPCHealthResult {
	rpcURL = strings.TrimSpace(rpcURL)
	if rpcURL == "" && len(spec.DefaultRPCURLs) > 0 {
		rpcURL = spec.DefaultRPCURLs[0]
	}
	res := RPCHealthResult{
		ChainID: spec.ChainID,
		Name:    spec.Name,
		RPCURL:  rpcURL,
	}
	if rpcURL == "" {
		res.Error = "no RPC URL configured"
		return res
	}

	client := netutil.NewSafeHTTPClient(6 * time.Second)
	start := time.Now()
	switch spec.Family {
	case FamilyEVM:
		var blockHex string
		err := jsonRPCCall(ctx, client, rpcURL, "eth_blockNumber", []any{}, &blockHex)
		res.LatencyMs = time.Since(start).Milliseconds()
		if err != nil {
			res.Error = err.Error()
			return res
		}
		if h, pErr := parseHexUint64(blockHex); pErr == nil {
			res.BlockHeight = h
		}
		res.OK = true
	case FamilySolana:
		var slot uint64
		err := jsonRPCCall(ctx, client, rpcURL, "getSlot", []any{}, &slot)
		res.LatencyMs = time.Since(start).Milliseconds()
		if err != nil {
			res.Error = err.Error()
			return res
		}
		res.BlockHeight = slot
		res.OK = true
	case FamilyTron:
		endpoint := strings.TrimRight(rpcURL, "/") + "/wallet/getnowblock"
		req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader([]byte("{}")))
		if err != nil {
			res.Error = err.Error()
			return res
		}
		resp, err := client.Do(req)
		res.LatencyMs = time.Since(start).Milliseconds()
		if err != nil {
			res.Error = err.Error()
			return res
		}
		defer func() { _ = resp.Body.Close() }()
		if resp.StatusCode >= 300 {
			res.Error = fmt.Sprintf("HTTP %d", resp.StatusCode)
			return res
		}
		var blk struct {
			BlockHeader struct {
				RawData struct {
					Number uint64 `json:"number"`
				} `json:"raw_data"`
			} `json:"block_header"`
		}
		_ = json.NewDecoder(resp.Body).Decode(&blk)
		res.BlockHeight = blk.BlockHeader.RawData.Number
		res.OK = true
	default:
		res.Error = "unsupported family"
	}
	return res
}

func jsonRPCCall(ctx context.Context, client *http.Client, rpcURL, method string, params any, out any) error {
	body, err := json.Marshal(map[string]any{
		"jsonrpc": "2.0",
		"id":      1,
		"method":  method,
		"params":  params,
	})
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, rpcURL, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode >= 300 {
		return fmt.Errorf("RPC HTTP %d", resp.StatusCode)
	}
	var rpcResp struct {
		Result json.RawMessage `json:"result"`
		Error  *struct {
			Code    int    `json:"code"`
			Message string `json:"message"`
		} `json:"error"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&rpcResp); err != nil {
		return err
	}
	if rpcResp.Error != nil {
		return fmt.Errorf("RPC error %d: %s", rpcResp.Error.Code, rpcResp.Error.Message)
	}
	if len(rpcResp.Result) == 0 || string(rpcResp.Result) == "null" {
		return nil
	}
	return json.Unmarshal(rpcResp.Result, out)
}

func parseHexUint64(s string) (uint64, error) {
	clean := strings.TrimPrefix(strings.ToLower(strings.TrimSpace(s)), "0x")
	if clean == "" {
		return 0, nil
	}
	return strconv.ParseUint(clean, 16, 64)
}

func normalizeTo6Decimals(raw *big.Int, decimals uint8) *big.Int {
	if raw == nil {
		return new(big.Int)
	}
	if decimals == 6 || decimals == 0 {
		return new(big.Int).Set(raw)
	}
	if decimals > 6 {
		diff := int64(decimals - 6)
		divisor := new(big.Int).Exp(big.NewInt(10), big.NewInt(diff), nil)
		return new(big.Int).Quo(raw, divisor)
	}
	diff := int64(6 - decimals)
	mult := new(big.Int).Exp(big.NewInt(10), big.NewInt(diff), nil)
	return new(big.Int).Mul(raw, mult)
}
