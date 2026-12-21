package evm

import (
	"context"
	"fmt"
	"log/slog"
	"math/big"
	"strings"
	"time"

	"github.com/ethereum/go-ethereum"
	"github.com/ethereum/go-ethereum/common"
	"github.com/ethereum/go-ethereum/core/types"
	"github.com/ethereum/go-ethereum/crypto"
	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/chain/rpc"
)

// TransferEventTopic is keccak256("Transfer(address,address,uint256)").
var TransferEventTopic = crypto.Keccak256Hash([]byte("Transfer(address,address,uint256)"))

// WatcherConfig tunes polling behavior for a single EVM chain watcher.
type WatcherConfig struct {
	Spec                  chain.ChainSpec
	RPCURLs               []string
	RequiredConfirmations uint64
	PollInterval          time.Duration
	MaxBlockSpan          uint64
	Dial                  rpc.DialFunc // Optional override for testing
}

// Watcher monitors ERC-20 Transfer events on one EVM chain with checkpoint recovery
// and multi-RPC failover.
type Watcher struct {
	cfg         WatcherConfig
	rpcClient   *rpc.FailoverClient
	checkpoints chain.CheckpointStore
	addresses   chain.AddressProvider
	tokensByHex map[string]chain.TokenSpec
	contracts   []common.Address
	logger      *slog.Logger
}

// NewWatcher creates a ChainWatcher for a single EVM network.
func NewWatcher(
	cfg WatcherConfig,
	checkpoints chain.CheckpointStore,
	addresses chain.AddressProvider,
	logger *slog.Logger,
) (*Watcher, error) {
	if logger == nil {
		logger = slog.Default()
	}
	if cfg.PollInterval <= 0 {
		cfg.PollInterval = 4 * time.Second
	}
	if cfg.MaxBlockSpan == 0 {
		cfg.MaxBlockSpan = 500
	}
	if cfg.RequiredConfirmations == 0 {
		cfg.RequiredConfirmations = 1
	}

	urls := cfg.RPCURLs
	if len(urls) == 0 {
		urls = cfg.Spec.DefaultRPCURLs
	}

	pool, err := rpc.NewFailoverClient(cfg.Spec.ChainID, urls, cfg.Dial, logger)
	if err != nil {
		return nil, err
	}

	tokensByHex := make(map[string]chain.TokenSpec, len(cfg.Spec.Tokens))
	contracts := make([]common.Address, 0, len(cfg.Spec.Tokens))
	for _, tok := range cfg.Spec.Tokens {
		norm := strings.ToLower(strings.TrimSpace(tok.Contract))
		tokensByHex[norm] = tok
		contracts = append(contracts, common.HexToAddress(norm))
	}

	return &Watcher{
		cfg:         cfg,
		rpcClient:   pool,
		checkpoints: checkpoints,
		addresses:   addresses,
		tokensByHex: tokensByHex,
		contracts:   contracts,
		logger:      logger,
	}, nil
}

func (w *Watcher) ChainID() string           { return w.cfg.Spec.ChainID }
func (w *Watcher) Family() chain.ChainFamily { return chain.FamilyEVM }

// Run polls the EVM chain until ctx is cancelled, persisting checkpoints for
// zero-missed-order recovery and flushing cleanly on graceful shutdown.
func (w *Watcher) Run(ctx context.Context, onTransfer chain.TransferHandler) error {
	defer w.rpcClient.Close()

	w.logger.Info("starting EVM chain watcher",
		"chain", w.cfg.Spec.ChainID,
		"confirmations", w.cfg.RequiredConfirmations,
		"tokens", len(w.contracts),
	)

	// Perform an immediate initial scan, then poll on ticker.
	if err := w.ScanOnce(ctx, onTransfer); err != nil && ctx.Err() == nil {
		w.logger.Warn("initial EVM scan failed", "chain", w.cfg.Spec.ChainID, "error", err)
	}

	ticker := time.NewTicker(w.cfg.PollInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			w.logger.Info("stopping EVM chain watcher cleanly", "chain", w.cfg.Spec.ChainID)
			return nil
		case <-ticker.C:
			if err := w.ScanOnce(ctx, onTransfer); err != nil && ctx.Err() == nil {
				w.logger.Warn("EVM scan cycle failed", "chain", w.cfg.Spec.ChainID, "error", err)
			}
		}
	}
}

// ScanOnce executes one catch-up & live-head scan cycle.
// It scans from (last_scanned_block + 1) up to head in bounded chunks so free RPCs
// never reject oversized ranges, and advances the persisted checkpoint up to the
// confirmed frontier (head - (requiredConfirmations - 1)) so confirming orders are
// re-checked and finalized automatically even across restarts.
func (w *Watcher) ScanOnce(ctx context.Context, onTransfer chain.TransferHandler) error {
	if len(w.contracts) == 0 {
		return nil
	}

	head, err := w.rpcClient.BlockNumber(ctx)
	if err != nil {
		return fmt.Errorf("fetch head block: %w", err)
	}

	lastScanned, err := w.checkpoints.GetLastScannedBlock(ctx, w.cfg.Spec.ChainID)
	if err != nil {
		return fmt.Errorf("load checkpoint: %w", err)
	}

	// First run on a brand new chain: initialize checkpoint slightly behind head
	// rather than scanning from genesis block 0.
	if lastScanned == 0 {
		startCheckpoint := uint64(0)
		if head > 5 {
			startCheckpoint = head - 5
		}
		if err := w.saveCheckpointSafe(startCheckpoint); err != nil {
			return err
		}
		lastScanned = startCheckpoint
	}

	if head <= lastScanned {
		return nil
	}

	activeAddrs, err := w.addresses.ActiveAddresses(ctx, chain.FamilyEVM)
	if err != nil {
		return fmt.Errorf("load active addresses: %w", err)
	}

	// Finalized frontier: blocks <= finalizedFrontier have reached RequiredConfirmations.
	var finalizedFrontier uint64
	if head+1 >= w.cfg.RequiredConfirmations {
		finalizedFrontier = head - (w.cfg.RequiredConfirmations - 1)
	}

	// If there are no active orders to watch, fast-forward checkpoint to finalized frontier
	// without burning RPC FilterLogs quota.
	if len(activeAddrs) == 0 {
		if finalizedFrontier > lastScanned {
			return w.saveCheckpointSafe(finalizedFrontier)
		}
		return nil
	}

	for from := lastScanned + 1; from <= head; {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		to := from + w.cfg.MaxBlockSpan - 1
		if to > head {
			to = head
		}

		logs, err := w.rpcClient.FilterLogs(ctx, ethereum.FilterQuery{
			FromBlock: new(big.Int).SetUint64(from),
			ToBlock:   new(big.Int).SetUint64(to),
			Addresses: w.contracts,
			Topics:    [][]common.Hash{{TransferEventTopic}},
		})
		if err != nil {
			return fmt.Errorf("filter logs [%d..%d]: %w", from, to, err)
		}

		for _, lg := range logs {
			if lg.Removed {
				continue
			}
			transfer, ok := w.parseTransferLog(lg, head, activeAddrs)
			if !ok {
				continue
			}
			if onTransfer != nil {
				if err := onTransfer(ctx, transfer); err != nil {
					return fmt.Errorf("handle transfer %s: %w", transfer.TxHash, err)
				}
			}
		}

		// Persist checkpoint up to min(to, finalizedFrontier) so every finalized chunk
		// is durably recorded immediately, while unconfirmed tip blocks remain in the
		// rescan window until they reach RequiredConfirmations.
		checkpointTarget := to
		if checkpointTarget > finalizedFrontier {
			checkpointTarget = finalizedFrontier
		}
		if checkpointTarget > lastScanned {
			if err := w.saveCheckpointSafe(checkpointTarget); err != nil {
				return err
			}
			lastScanned = checkpointTarget
		}

		from = to + 1
	}

	return nil
}

func (w *Watcher) parseTransferLog(lg types.Log, head uint64, activeAddrs map[string]string) (chain.IncomingTransfer, bool) {
	// Standard ERC-20 Transfer has 3 topics: [sig, from, to] and 32-byte uint256 value in Data.
	if len(lg.Topics) < 3 || len(lg.Data) == 0 {
		return chain.IncomingTransfer{}, false
	}

	contractHex := strings.ToLower(lg.Address.Hex())
	tok, ok := w.tokensByHex[contractHex]
	if !ok {
		return chain.IncomingTransfer{}, false
	}

	toAddr := strings.ToLower(common.BytesToAddress(lg.Topics[2].Bytes()).Hex())
	if _, watched := activeAddrs[toAddr]; !watched {
		return chain.IncomingTransfer{}, false
	}

	fromAddr := strings.ToLower(common.BytesToAddress(lg.Topics[1].Bytes()).Hex())
	rawUnits := new(big.Int).SetBytes(lg.Data)
	if rawUnits.Sign() <= 0 {
		return chain.IncomingTransfer{}, false
	}
	// Normalize token decimals (e.g. 18 on BSC BEP-20) into canonical 6-decimal stablecoin units.
	amountUnits := normalizeTokenDecimals(rawUnits, tok.Decimals, 6)
	if amountUnits.Sign() <= 0 {
		return chain.IncomingTransfer{}, false
	}

	var confirmations uint64 = 1
	if head >= lg.BlockNumber {
		confirmations = head - lg.BlockNumber + 1
	}

	return chain.IncomingTransfer{
		ChainID:       w.cfg.Spec.ChainID,
		TokenSymbol:   tok.Symbol,
		TokenContract: contractHex,
		ToAddress:     toAddr,
		FromAddress:   fromAddr,
		AmountUnits:   amountUnits,
		TxHash:        lg.TxHash.Hex(),
		BlockNumber:   lg.BlockNumber,
		Confirmations: confirmations,
	}, true
}

func normalizeTokenDecimals(raw *big.Int, fromDecimals, toDecimals uint8) *big.Int {
	if fromDecimals == 0 || fromDecimals == toDecimals {
		return new(big.Int).Set(raw)
	}
	ten := big.NewInt(10)
	if fromDecimals > toDecimals {
		scale := new(big.Int).Exp(ten, big.NewInt(int64(fromDecimals-toDecimals)), nil)
		return new(big.Int).Quo(raw, scale)
	}
	scale := new(big.Int).Exp(ten, big.NewInt(int64(toDecimals-fromDecimals)), nil)
	return new(big.Int).Mul(raw, scale)
}

// saveCheckpointSafe uses a short detached context so checkpoint persistence succeeds
// even when the parent context is shutting down cleanly.
func (w *Watcher) saveCheckpointSafe(block uint64) error {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	return w.checkpoints.SetLastScannedBlock(ctx, w.cfg.Spec.ChainID, block)
}
