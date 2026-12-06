package rpc

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"sync"
	"time"

	"github.com/ethereum/go-ethereum"
	"github.com/ethereum/go-ethereum/core/types"
	"github.com/ethereum/go-ethereum/ethclient"
)

// EVMClient abstracts the subset of go-ethereum's ethclient used by Mintrail's watcher,
// enabling deterministic unit tests for 429/timeout failover without live RPCs.
type EVMClient interface {
	BlockNumber(ctx context.Context) (uint64, error)
	FilterLogs(ctx context.Context, q ethereum.FilterQuery) ([]types.Log, error)
	Close()
}

// DialFunc establishes an EVMClient connection to an RPC endpoint URL.
type DialFunc func(ctx context.Context, rawURL string) (EVMClient, error)

// DialEthClient is the default production DialFunc backed by go-ethereum's ethclient.
func DialEthClient(ctx context.Context, rawURL string) (EVMClient, error) {
	return ethclient.DialContext(ctx, rawURL)
}

type endpointState struct {
	url          string
	client       EVMClient
	failCount    int
	cooldownTill time.Time
}

// FailoverClient wraps multiple RPC URLs for a single EVM chain and automatically
// fails over on HTTP 429 rate limits, timeouts, or transport errors.
type FailoverClient struct {
	chainID     string
	dial        DialFunc
	callTimeout time.Duration
	baseBackoff time.Duration
	logger      *slog.Logger

	mu        sync.Mutex
	endpoints []*endpointState
	activeIdx int
}

// NewFailoverClient constructs a failover pool from one or more RPC URLs.
func NewFailoverClient(chainID string, urls []string, dial DialFunc, logger *slog.Logger) (*FailoverClient, error) {
	var clean []string
	for _, u := range urls {
		if trimmed := strings.TrimSpace(u); trimmed != "" {
			clean = append(clean, trimmed)
		}
	}
	if len(clean) == 0 {
		return nil, fmt.Errorf("chain %s: at least one RPC URL is required", chainID)
	}
	if dial == nil {
		dial = DialEthClient
	}
	if logger == nil {
		logger = slog.Default()
	}

	eps := make([]*endpointState, len(clean))
	for i, u := range clean {
		eps[i] = &endpointState{url: u}
	}

	return &FailoverClient{
		chainID:     chainID,
		dial:        dial,
		callTimeout: 8 * time.Second,
		baseBackoff: 5 * time.Second,
		logger:      logger,
		endpoints:   eps,
	}, nil
}

// SetTimeouts allows tuning per-call timeout and cooldown backoff (useful in tests).
func (f *FailoverClient) SetTimeouts(callTimeout, baseBackoff time.Duration) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if callTimeout > 0 {
		f.callTimeout = callTimeout
	}
	if baseBackoff >= 0 {
		f.baseBackoff = baseBackoff
	}
}

// BlockNumber queries the latest block number with automatic RPC failover.
func (f *FailoverClient) BlockNumber(ctx context.Context) (uint64, error) {
	var block uint64
	err := f.execute(ctx, "BlockNumber", func(callCtx context.Context, c EVMClient) error {
		n, callErr := c.BlockNumber(callCtx)
		if callErr != nil {
			return callErr
		}
		block = n
		return nil
	})
	return block, err
}

// FilterLogs queries ERC-20 logs with automatic RPC failover.
func (f *FailoverClient) FilterLogs(ctx context.Context, q ethereum.FilterQuery) ([]types.Log, error) {
	var logs []types.Log
	err := f.execute(ctx, "FilterLogs", func(callCtx context.Context, c EVMClient) error {
		res, callErr := c.FilterLogs(callCtx, q)
		if callErr != nil {
			return callErr
		}
		logs = res
		return nil
	})
	return logs, err
}

// Close closes all active underlying RPC client connections.
func (f *FailoverClient) Close() {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, ep := range f.endpoints {
		if ep.client != nil {
			ep.client.Close()
			ep.client = nil
		}
	}
}

func (f *FailoverClient) execute(ctx context.Context, op string, fn func(context.Context, EVMClient) error) error {
	f.mu.Lock()
	total := len(f.endpoints)
	startIdx := f.activeIdx
	timeout := f.callTimeout
	f.mu.Unlock()

	var lastErr error
	now := time.Now()

	// Pass 1: try endpoints not currently in cooldown.
	// Pass 2: if all endpoints are in cooldown, try all of them anyway to avoid total stall.
	for pass := 0; pass < 2; pass++ {
		triedAny := false
		for offset := 0; offset < total; offset++ {
			if ctx.Err() != nil {
				return ctx.Err()
			}
			idx := (startIdx + offset) % total

			f.mu.Lock()
			ep := f.endpoints[idx]
			inCooldown := pass == 0 && now.Before(ep.cooldownTill)
			f.mu.Unlock()
			if inCooldown {
				continue
			}
			triedAny = true

			client, err := f.getOrDial(ctx, idx, timeout)
			if err != nil {
				lastErr = err
				f.recordFailure(idx, op, err)
				continue
			}

			callCtx, cancel := context.WithTimeout(ctx, timeout)
			callErr := fn(callCtx, client)
			cancel()

			if callErr == nil {
				f.recordSuccess(idx)
				return nil
			}

			// If parent context was cancelled, exit immediately without failover.
			if ctx.Err() != nil {
				return ctx.Err()
			}

			lastErr = callErr
			f.recordFailure(idx, op, callErr)
		}
		if pass == 0 && triedAny && lastErr != nil {
			// Already attempted all non-cooldown endpoints and failed; if there were
			// endpoints in cooldown, pass 1 will give them a chance.
			continue
		}
		if !triedAny {
			continue
		}
		break
	}

	if lastErr == nil {
		lastErr = errors.New("no RPC endpoints available")
	}
	return fmt.Errorf("chain %s %s failed across %d RPC(s): %w", f.chainID, op, total, lastErr)
}

func (f *FailoverClient) getOrDial(ctx context.Context, idx int, timeout time.Duration) (EVMClient, error) {
	f.mu.Lock()
	ep := f.endpoints[idx]
	if ep.client != nil {
		c := ep.client
		f.mu.Unlock()
		return c, nil
	}
	url := ep.url
	f.mu.Unlock()

	dialCtx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	c, err := f.dial(dialCtx, url)
	if err != nil {
		return nil, err
	}

	f.mu.Lock()
	if ep.client == nil {
		ep.client = c
	} else {
		// Another goroutine won the dial race; close duplicate.
		c.Close()
		c = ep.client
	}
	f.mu.Unlock()
	return c, nil
}

func (f *FailoverClient) recordSuccess(idx int) {
	f.mu.Lock()
	defer f.mu.Unlock()
	ep := f.endpoints[idx]
	ep.failCount = 0
	ep.cooldownTill = time.Time{}
	f.activeIdx = idx
}

func (f *FailoverClient) recordFailure(idx int, op string, err error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	ep := f.endpoints[idx]
	ep.failCount++

	// Close stale client so next attempt re-dials cleanly.
	if ep.client != nil {
		ep.client.Close()
		ep.client = nil
	}

	shift := ep.failCount - 1
	if shift > 4 {
		shift = 4
	}
	backoff := f.baseBackoff << shift
	if backoff > 60*time.Second {
		backoff = 60 * time.Second
	}
	ep.cooldownTill = time.Now().Add(backoff)
	f.activeIdx = (idx + 1) % len(f.endpoints)

	f.logger.Warn("RPC endpoint failed, failing over",
		"chain", f.chainID,
		"op", op,
		"url", ep.url,
		"rate_limited", isRateLimited(err),
		"cooldown", backoff.String(),
		"error", err,
	)
}

func isRateLimited(err error) bool {
	if err == nil {
		return false
	}
	msg := strings.ToLower(err.Error())
	return strings.Contains(msg, "429") || strings.Contains(msg, "rate limit") || strings.Contains(msg, "too many requests")
}
