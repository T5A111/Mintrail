package api_test

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"sync/atomic"
	"testing"

	"github.com/mintrail/mintrail/internal/api"
	"github.com/mintrail/mintrail/internal/core/bus"
	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/pro"
	"github.com/mintrail/mintrail/internal/provider"
	"github.com/mintrail/mintrail/internal/storage"
)

func TestX402MiddlewareAndProviderIdempotency(t *testing.T) {
	ctx := context.Background()
	db, err := storage.Open(ctx, filepath.Join(t.TempDir(), "x402.db"))
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer func() { _ = db.Close() }()

	// Configure Quick Mode static address for test (no private key stored).
	if err := db.SetSettings(ctx, map[string]string{
		storage.SettingReceiveMode:   storage.ReceiveModeAddress,
		storage.SettingStaticAddress: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
		storage.SettingSessionSecret: "test_session_secret_0123456789abcdef",
	}); err != nil {
		t.Fatalf("seed settings: %v", err)
	}

	evBus := bus.New(nil)
	var paidEvents atomic.Int32
	evBus.OnOrderPaid(func(_ context.Context, _ bus.Event) {
		paidEvents.Add(1)
	})
	orderSvc := order.NewService(db, evBus, nil)

	srv := &api.Server{
		DB:           db,
		Orders:       orderSvc,
		Pro:          pro.New(),
		Providers:    provider.NewDefaultRegistry(),
		BaseURL:      "https://mintrail.test",
		MasterKey:    "unit-test-master-key-32-bytes-ok",
		X402PriceUSD: "0.25",
	}
	router := srv.Router()

	// 1. Request without X-PAYMENT -> HTTP 402 Payment Required with X-PAYMENT-REQUIRED header.
	req1 := httptest.NewRequest(http.MethodGet, "/api/v1/x402/resource", nil)
	rec1 := httptest.NewRecorder()
	router.ServeHTTP(rec1, req1)
	if rec1.Code != http.StatusPaymentRequired {
		t.Fatalf("expected 402, got %d: %s", rec1.Code, rec1.Body.String())
	}
	if rec1.Header().Get(api.X402PaymentRequiredHeader) == "" {
		t.Fatalf("missing %s header", api.X402PaymentRequiredHeader)
	}

	var challenge api.X402PaymentRequiredResponse
	if err := json.Unmarshal(rec1.Body.Bytes(), &challenge); err != nil {
		t.Fatalf("decode 402 challenge: %v", err)
	}
	if len(challenge.Accepts) == 0 || challenge.Accepts[0].Extra["orderId"] == "" {
		t.Fatalf("expected orderId in 402 challenge: %+v", challenge)
	}
	orderID := challenge.Accepts[0].Extra["orderId"]

	// 2. Mark order paid via CompleteOrderByProvider twice -> verify strict idempotency (only 1 event).
	_, first, err := orderSvc.CompleteOrderByProvider(ctx, orderID, "usdc_base", "0xdeadbeef")
	if err != nil || !first {
		t.Fatalf("first CompleteOrderByProvider failed: first=%v err=%v", first, err)
	}
	_, second, err := orderSvc.CompleteOrderByProvider(ctx, orderID, "usdc_base", "0xdeadbeef")
	if err != nil || second {
		t.Fatalf("second CompleteOrderByProvider should be idempotent no-op: second=%v err=%v", second, err)
	}
	evBus.Wait()
	if paidEvents.Load() != 1 {
		t.Fatalf("expected exactly 1 EventOrderPaid, got %d", paidEvents.Load())
	}

	// 3. Retry with X-PAYMENT proof -> HTTP 200 OK with X-PAYMENT-RESPONSE.
	proofJSON, _ := json.Marshal(map[string]any{
		"x402Version": 1,
		"scheme":      "exact",
		"network":     "base",
		"payload": map[string]string{
			"orderId": orderID,
			"txHash":  "0xdeadbeef",
		},
	})
	req2 := httptest.NewRequest(http.MethodGet, "/api/v1/x402/resource", nil)
	req2.Header.Set(api.X402PaymentHeader, base64.StdEncoding.EncodeToString(proofJSON))
	rec2 := httptest.NewRecorder()
	router.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusOK {
		t.Fatalf("expected 200 with valid X-PAYMENT, got %d: %s", rec2.Code, rec2.Body.String())
	}
	if rec2.Header().Get(api.X402PaymentResponseHeader) == "" {
		t.Fatalf("missing %s header on 200 response", api.X402PaymentResponseHeader)
	}
}
