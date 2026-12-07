package order_test

import (
	"context"
	"math/big"
	"path/filepath"
	"sync/atomic"
	"testing"

	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/core/bus"
	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/storage"
)

const testXPub = "xpub661MyMwAqRbcFtXgS5sYJABqqG9YLmC4Q1Rdap9gSE8NqtwybGhePY2gZ29ESFjqJoCu1Rupje8YtGqsefD265TMg7usUDFdp6W1EGMcet8"

func TestOrderLifecyclePendingConfirmingPaid(t *testing.T) {
	ctx := context.Background()
	db, err := storage.Open(ctx, filepath.Join(t.TempDir(), "svc.db"))
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer func() { _ = db.Close() }()

	if err := db.SetSetting(ctx, storage.SettingXPub, testXPub); err != nil {
		t.Fatalf("set xpub: %v", err)
	}

	eventBus := bus.New(nil)
	var createdCount, confirmingCount, paidCount atomic.Int32
	eventBus.OnOrderCreated(func(_ context.Context, _ bus.Event) { createdCount.Add(1) })
	eventBus.OnOrderConfirming(func(_ context.Context, _ bus.Event) { confirmingCount.Add(1) })
	eventBus.OnOrderPaid(func(_ context.Context, _ bus.Event) { paidCount.Add(1) })

	svc := order.NewService(db, eventBus, nil)

	ord, err := svc.CreateOrder(ctx, order.CreateOrderInput{
		ExternalID: "inv_001",
		Title:      "Mintrail Pro License",
		AmountUSD:  "49.99",
	})
	if err != nil {
		t.Fatalf("CreateOrder failed: %v", err)
	}
	if ord.AmountUnits != "49990000" {
		t.Fatalf("expected amount_units 49990000, got %s", ord.AmountUnits)
	}

	// 1. Underpaid transfer must NOT mark order confirming or paid.
	if err := svc.HandleIncomingTransfer(ctx, chain.IncomingTransfer{
		ChainID:       "base",
		TokenSymbol:   "USDC",
		ToAddress:     ord.ReceiveAddress,
		AmountUnits:   big.NewInt(10_000_000),
		TxHash:        "0xunderpaid",
		BlockNumber:   500,
		Confirmations: 5,
	}); err != nil {
		t.Fatalf("HandleIncomingTransfer underpaid failed: %v", err)
	}
	check, _ := db.GetOrderByID(ctx, ord.ID)
	if check.Status != storage.OrderStatusPending {
		t.Fatalf("expected pending after underpayment, got %s", check.Status)
	}

	// 2. Exact transfer with 1 confirmation (base requires 2) -> confirming.
	if err := svc.HandleIncomingTransfer(ctx, chain.IncomingTransfer{
		ChainID:       "base",
		TokenSymbol:   "USDC",
		ToAddress:     ord.ReceiveAddress,
		AmountUnits:   big.NewInt(49_990_000),
		TxHash:        "0xexact",
		BlockNumber:   501,
		Confirmations: 1,
	}); err != nil {
		t.Fatalf("HandleIncomingTransfer confirming failed: %v", err)
	}
	check, _ = db.GetOrderByID(ctx, ord.ID)
	if check.Status != storage.OrderStatusConfirming {
		t.Fatalf("expected confirming, got %s", check.Status)
	}

	// 3. Reaches 2 confirmations -> paid (and duplicate callback is idempotent).
	for i := 0; i < 2; i++ {
		if err := svc.HandleIncomingTransfer(ctx, chain.IncomingTransfer{
			ChainID:       "base",
			TokenSymbol:   "USDC",
			ToAddress:     ord.ReceiveAddress,
			AmountUnits:   big.NewInt(49_990_000),
			TxHash:        "0xexact",
			BlockNumber:   501,
			Confirmations: 2,
		}); err != nil {
			t.Fatalf("HandleIncomingTransfer paid failed: %v", err)
		}
	}

	eventBus.Wait()

	check, _ = db.GetOrderByID(ctx, ord.ID)
	if check.Status != storage.OrderStatusPaid || check.PaidChainID != "base" || check.PaidToken != "USDC" {
		t.Fatalf("expected paid on base USDC, got %+v", check)
	}
	if createdCount.Load() != 1 || confirmingCount.Load() != 1 || paidCount.Load() != 1 {
		t.Fatalf("unexpected event counts: created=%d confirming=%d paid=%d",
			createdCount.Load(), confirmingCount.Load(), paidCount.Load())
	}
}

func TestQuickModeStaticAddressMicroAmountMatching(t *testing.T) {
	ctx := context.Background()
	db, err := storage.Open(ctx, filepath.Join(t.TempDir(), "quick.db"))
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer func() { _ = db.Close() }()

	const merchantAddr = "0x1111111111111111111111111111111111111111"
	if err := db.SetSettings(ctx, map[string]string{
		storage.SettingReceiveMode:   storage.ReceiveModeAddress,
		storage.SettingStaticAddress: merchantAddr,
	}); err != nil {
		t.Fatalf("set quick mode: %v", err)
	}

	svc := order.NewService(db, bus.New(nil), nil)
	ord1, err := svc.CreateOrder(ctx, order.CreateOrderInput{Title: "Buyer A", AmountUSD: "29.00"})
	if err != nil {
		t.Fatalf("create ord1: %v", err)
	}
	ord2, err := svc.CreateOrder(ctx, order.CreateOrderInput{Title: "Buyer B", AmountUSD: "29.00"})
	if err != nil {
		t.Fatalf("create ord2: %v", err)
	}

	if ord1.ReceiveAddress != merchantAddr || ord2.ReceiveAddress != merchantAddr {
		t.Fatalf("expected same static address, got %s and %s", ord1.ReceiveAddress, ord2.ReceiveAddress)
	}
	if ord1.AmountUnits == ord2.AmountUnits {
		t.Fatalf("expected distinct micro-amounts for concurrent orders, both got %s", ord1.AmountUnits)
	}
	if ord1.AmountUnits != "29000100" || ord2.AmountUnits != "29000200" {
		t.Fatalf("unexpected micro-amounts: ord1=%s ord2=%s", ord1.AmountUnits, ord2.AmountUnits)
	}

	// Paying ord2's exact micro-amount must mark ONLY ord2 paid, leaving ord1 pending!
	if err := svc.HandleIncomingTransfer(ctx, chain.IncomingTransfer{
		ChainID:       "base",
		TokenSymbol:   "USDC",
		ToAddress:     merchantAddr,
		AmountUnits:   big.NewInt(29_000_200),
		TxHash:        "0xtx_ord2",
		BlockNumber:   700,
		Confirmations: 2,
	}); err != nil {
		t.Fatalf("HandleIncomingTransfer failed: %v", err)
	}

	c1, _ := db.GetOrderByID(ctx, ord1.ID)
	c2, _ := db.GetOrderByID(ctx, ord2.ID)
	if c1.Status != storage.OrderStatusPending || c2.Status != storage.OrderStatusPaid {
		t.Fatalf("expected ord1=pending ord2=paid, got ord1=%s ord2=%s", c1.Status, c2.Status)
	}
}
