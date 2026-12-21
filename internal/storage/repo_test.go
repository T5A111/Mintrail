package storage_test

import (
	"context"
	"fmt"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/core/hdwallet"
	"github.com/mintrail/mintrail/internal/storage"
)

const testXPub = "xpub661MyMwAqRbcFtXgS5sYJABqqG9YLmC4Q1Rdap9gSE8NqtwybGhePY2gZ29ESFjqJoCu1Rupje8YtGqsefD265TMg7usUDFdp6W1EGMcet8"

func TestCheckpointMonotonicPersistence(t *testing.T) {
	ctx := context.Background()
	db, err := storage.Open(ctx, filepath.Join(t.TempDir(), "cp.db"))
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer func() { _ = db.Close() }()

	if err := db.SetLastScannedBlock(ctx, "base", 1000); err != nil {
		t.Fatalf("set checkpoint: %v", err)
	}
	// Attempting to regress checkpoint must be ignored (monotonic protection).
	if err := db.SetLastScannedBlock(ctx, "base", 900); err != nil {
		t.Fatalf("set lower checkpoint: %v", err)
	}
	got, err := db.GetLastScannedBlock(ctx, "base")
	if err != nil {
		t.Fatalf("get checkpoint: %v", err)
	}
	if got != 1000 {
		t.Fatalf("expected checkpoint 1000, got %d", got)
	}
}

func TestConcurrentOrderAtomicIndexDerivation(t *testing.T) {
	ctx := context.Background()
	db, err := storage.Open(ctx, filepath.Join(t.TempDir(), "orders.db"))
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer func() { _ = db.Close() }()

	const workers = 12
	var wg sync.WaitGroup
	errs := make(chan error, workers)
	indices := make(chan uint32, workers)

	for i := 0; i < workers; i++ {
		i := i
		wg.Add(1)
		go func() {
			defer wg.Done()
			ord, err := db.CreateOrderAtomic(ctx, storage.Order{
				ID:          fmt.Sprintf("ord_%02d", i),
				Title:       "Pro Plan",
				AmountUnits: "29000000",
				ExpiresAt:   time.Now().UTC().Add(30 * time.Minute),
			}, func(idx uint32) (string, error) {
				return hdwallet.DeriveEVMAddress(testXPub, idx)
			})
			if err != nil {
				errs <- err
				return
			}
			indices <- ord.DerivationIndex
		}()
	}

	wg.Wait()
	close(errs)
	close(indices)

	for err := range errs {
		t.Fatalf("concurrent CreateOrderAtomic failed: %v", err)
	}

	seen := make(map[uint32]bool)
	for idx := range indices {
		if seen[idx] {
			t.Fatalf("duplicate derivation index %d allocated", idx)
		}
		seen[idx] = true
	}
	if len(seen) != workers {
		t.Fatalf("expected %d unique indices, got %d", workers, len(seen))
	}

	active, err := db.ActiveAddresses(ctx, chain.FamilyEVM)
	if err != nil {
		t.Fatalf("ActiveAddresses failed: %v", err)
	}
	if len(active) != workers {
		t.Fatalf("expected %d active addresses, got %d", workers, len(active))
	}
}

func TestXPubRotationPreservesOldOrders(t *testing.T) {
	ctx := context.Background()
	db, err := storage.Open(ctx, filepath.Join(t.TempDir(), "rotate.db"))
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer func() { _ = db.Close() }()

	// Order 1 under generation 1 (index 0)
	ord1, err := db.CreateOrderAtomic(ctx, storage.Order{
		ID:          "ord_old_1",
		Title:       "Old Wallet Order",
		AmountUnits: "10000000",
		ExpiresAt:   time.Now().UTC().Add(30 * time.Minute),
	}, func(idx uint32) (string, error) {
		return hdwallet.DeriveEVMAddress(testXPub, idx)
	})
	if err != nil {
		t.Fatalf("create old order: %v", err)
	}

	// Rotate to a different xPub (BIP-32 Test Vector 2 master xpub)
	const newXPub = "xpub661MyMwAqRbcFW31YEwpkMuc5THy2PSt5bDMsktWQcFF8syAmRUapSCGu8ED9W6oDMSgv6Zz8idoc4a6mr8BDzTJY47LJhkJ8UB7WEGuduB"
	gen, err := db.RotateXPub(ctx, newXPub)
	if err != nil || gen != 2 {
		t.Fatalf("RotateXPub failed: gen=%d err=%v", gen, err)
	}

	// Order 2 under generation 2 starts cleanly at index 0 without UNIQUE collision!
	ord2, err := db.CreateOrderAtomic(ctx, storage.Order{
		ID:          "ord_new_1",
		Title:       "New Wallet Order",
		AmountUnits: "20000000",
		ExpiresAt:   time.Now().UTC().Add(30 * time.Minute),
	}, func(idx uint32) (string, error) {
		return hdwallet.DeriveEVMAddress(newXPub, idx)
	})
	if err != nil {
		t.Fatalf("create new order after rotation failed: %v", err)
	}
	if ord2.DerivationIndex != 0 {
		t.Fatalf("expected new order index 0 after rotation, got %d", ord2.DerivationIndex)
	}
	if ord2.ReceiveAddress == ord1.ReceiveAddress {
		t.Fatalf("expected different receive address after xPub rotation")
	}

	// Both old and new pending orders MUST remain actively watched!
	active, err := db.ActiveAddresses(ctx, chain.FamilyEVM)
	if err != nil {
		t.Fatalf("ActiveAddresses failed: %v", err)
	}
	if active[ord1.ReceiveAddress] != ord1.ID || active[ord2.ReceiveAddress] != ord2.ID {
		t.Fatalf("expected both old and new orders in ActiveAddresses, got %+v", active)
	}
}
