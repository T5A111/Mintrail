package evm_test

import (
	"context"
	"math/big"
	"strings"
	"sync"
	"testing"

	"github.com/ethereum/go-ethereum"
	"github.com/ethereum/go-ethereum/common"
	"github.com/ethereum/go-ethereum/core/types"
	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/chain/evm"
	"github.com/mintrail/mintrail/internal/chain/rpc"
)

type memCheckpoint struct {
	mu     sync.Mutex
	blocks map[string]uint64
}

func (m *memCheckpoint) GetLastScannedBlock(_ context.Context, chainID string) (uint64, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.blocks[chainID], nil
}

func (m *memCheckpoint) SetLastScannedBlock(_ context.Context, chainID string, block uint64) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if block > m.blocks[chainID] {
		m.blocks[chainID] = block
	}
	return nil
}

type staticAddresses struct {
	addrs map[string]string
}

func (s *staticAddresses) ActiveAddresses(_ context.Context, _ chain.ChainFamily) (map[string]string, error) {
	return s.addrs, nil
}

type stubRPC struct {
	head uint64
	logs []types.Log
}

func (s *stubRPC) BlockNumber(_ context.Context) (uint64, error) { return s.head, nil }
func (s *stubRPC) FilterLogs(_ context.Context, q ethereum.FilterQuery) ([]types.Log, error) {
	from := q.FromBlock.Uint64()
	to := q.ToBlock.Uint64()
	var matched []types.Log
	for _, lg := range s.logs {
		if lg.BlockNumber >= from && lg.BlockNumber <= to {
			matched = append(matched, lg)
		}
	}
	return matched, nil
}
func (s *stubRPC) Close() {}

func TestEVMWatcherCatchUpAndConfirmationsCheckpoint(t *testing.T) {
	spec, _ := chain.FindSpec("base")
	usdcContract := common.HexToAddress(spec.Tokens[0].Contract)
	orderAddr := common.HexToAddress("0x1111111111111111111111111111111111111111")
	senderAddr := common.HexToAddress("0x2222222222222222222222222222222222222222")

	// Encode 25.00 USDC = 25_000_000 as 32-byte big-endian uint256.
	valBytes := common.LeftPadBytes(big.NewInt(25_000_000).Bytes(), 32)
	txHash := common.HexToHash("0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890")

	stub := &stubRPC{
		head: 105,
		logs: []types.Log{
			{
				Address:     usdcContract,
				Topics:      []common.Hash{evm.TransferEventTopic, common.BytesToHash(senderAddr.Bytes()), common.BytesToHash(orderAddr.Bytes())},
				Data:        valBytes,
				BlockNumber: 105, // 1 confirmation when head=105
				TxHash:      txHash,
			},
		},
	}

	cp := &memCheckpoint{blocks: map[string]uint64{"base": 100}}
	addrs := &staticAddresses{addrs: map[string]string{strings.ToLower(orderAddr.Hex()): "ord_1"}}

	w, err := evm.NewWatcher(evm.WatcherConfig{
		Spec:                  spec,
		RPCURLs:               []string{"https://mock.rpc"},
		RequiredConfirmations: 2,
		MaxBlockSpan:          10,
		Dial: func(_ context.Context, _ string) (rpc.EVMClient, error) {
			return stub, nil
		},
	}, cp, addrs, nil)
	if err != nil {
		t.Fatalf("NewWatcher failed: %v", err)
	}

	var events []chain.IncomingTransfer
	handler := func(_ context.Context, tr chain.IncomingTransfer) error {
		events = append(events, tr)
		return nil
	}

	// Scan 1: head=105, transfer at 105 -> detected immediately with 1 confirmation;
	// checkpoint must stop at 104 (head - (2-1)) so block 105 is re-scanned for confirmation 2.
	if err := w.ScanOnce(context.Background(), handler); err != nil {
		t.Fatalf("ScanOnce 1 failed: %v", err)
	}
	if len(events) != 1 || events[0].Confirmations != 1 || events[0].AmountUnits.Cmp(big.NewInt(25_000_000)) != 0 {
		t.Fatalf("unexpected scan 1 events: %+v", events)
	}
	if gotCP, _ := cp.GetLastScannedBlock(context.Background(), "base"); gotCP != 104 {
		t.Fatalf("expected checkpoint 104 before confirmation, got %d", gotCP)
	}

	// Scan 2: head advances to 106 -> transfer at 105 now has 2 confirmations,
	// and checkpoint advances to 105.
	stub.head = 106
	if err := w.ScanOnce(context.Background(), handler); err != nil {
		t.Fatalf("ScanOnce 2 failed: %v", err)
	}
	if len(events) != 2 || events[1].Confirmations != 2 {
		t.Fatalf("expected 2nd event with 2 confirmations, got %+v", events)
	}
	if gotCP, _ := cp.GetLastScannedBlock(context.Background(), "base"); gotCP != 105 {
		t.Fatalf("expected checkpoint 105 after confirmation, got %d", gotCP)
	}
}
