package rpc_test

import (
	"context"
	"errors"
	"sync/atomic"
	"testing"
	"time"

	"github.com/ethereum/go-ethereum"
	"github.com/ethereum/go-ethereum/core/types"
	"github.com/mintrail/mintrail/internal/chain/rpc"
)

type mockEVMClient struct {
	blockFn func(ctx context.Context) (uint64, error)
	logsFn  func(ctx context.Context, q ethereum.FilterQuery) ([]types.Log, error)
	closed  atomic.Bool
}

func (m *mockEVMClient) BlockNumber(ctx context.Context) (uint64, error) {
	return m.blockFn(ctx)
}

func (m *mockEVMClient) FilterLogs(ctx context.Context, q ethereum.FilterQuery) ([]types.Log, error) {
	if m.logsFn == nil {
		return nil, nil
	}
	return m.logsFn(ctx, q)
}

func (m *mockEVMClient) Close() {
	m.closed.Store(true)
}

func TestFailoverOn429AndTimeout(t *testing.T) {
	var primaryCalls, backupCalls atomic.Int32

	dial := func(ctx context.Context, rawURL string) (rpc.EVMClient, error) {
		switch rawURL {
		case "https://primary.rpc":
			return &mockEVMClient{
				blockFn: func(ctx context.Context) (uint64, error) {
					primaryCalls.Add(1)
					return 0, errors.New("429 Too Many Requests")
				},
			}, nil
		case "https://slow.rpc":
			return &mockEVMClient{
				blockFn: func(ctx context.Context) (uint64, error) {
					select {
					case <-ctx.Done():
						return 0, ctx.Err()
					case <-time.After(500 * time.Millisecond):
						return 999, nil
					}
				},
			}, nil
		case "https://backup.rpc":
			return &mockEVMClient{
				blockFn: func(ctx context.Context) (uint64, error) {
					backupCalls.Add(1)
					return 123456, nil
				},
			}, nil
		default:
			return nil, errors.New("unknown url")
		}
	}

	pool, err := rpc.NewFailoverClient(
		"base",
		[]string{"https://primary.rpc", "https://slow.rpc", "https://backup.rpc"},
		dial,
		nil,
	)
	if err != nil {
		t.Fatalf("NewFailoverClient failed: %v", err)
	}
	defer pool.Close()
	pool.SetTimeouts(50*time.Millisecond, 5*time.Second)

	block, err := pool.BlockNumber(context.Background())
	if err != nil {
		t.Fatalf("expected failover success, got error: %v", err)
	}
	if block != 123456 {
		t.Fatalf("expected block 123456, got %d", block)
	}

	// Second call should stick directly to healthy backup while primary is in cooldown.
	block2, err := pool.BlockNumber(context.Background())
	if err != nil || block2 != 123456 {
		t.Fatalf("second BlockNumber failed: block=%d err=%v", block2, err)
	}
	if primaryCalls.Load() != 1 {
		t.Fatalf("expected primary called only once due to cooldown, got %d", primaryCalls.Load())
	}
	if backupCalls.Load() != 2 {
		t.Fatalf("expected backup called twice, got %d", backupCalls.Load())
	}
}
