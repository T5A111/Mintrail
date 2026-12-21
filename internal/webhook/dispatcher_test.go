package webhook_test

import (
	"context"
	"io"
	"math/big"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"sync/atomic"
	"testing"
	"time"

	"github.com/mintrail/mintrail/internal/core/bus"
	"github.com/mintrail/mintrail/internal/storage"
	"github.com/mintrail/mintrail/internal/webhook"
)

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) {
	return f(r)
}

func TestDispatcherRetryAndHMACDelivery(t *testing.T) {
	ctx := context.Background()
	db, err := storage.Open(ctx, filepath.Join(t.TempDir(), "wh.db"))
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer func() { _ = db.Close() }()

	const secret = "whsec_unit_test_secret"
	var attempts atomic.Int32
	var sigValid atomic.Bool

	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		sig := r.Header.Get(webhook.SignatureHeader)
		if webhook.Verify(secret, sig, body, time.Now(), 5*time.Minute) == nil {
			sigValid.Store(true)
		}
		if attempts.Add(1) == 1 {
			// Fail first attempt to verify exponential backoff retry
			w.WriteHeader(http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusOK)
	})

	// Seed an order row to satisfy foreign key constraint
	_, err = db.CreateOrderAtomic(ctx, storage.Order{
		ID:          "ord_wh_1",
		Title:       "Webhook Test",
		AmountUnits: "25000000",
		ExpiresAt:   time.Now().UTC().Add(30 * time.Minute),
	}, func(_ uint32) (string, error) {
		return "0x1111111111111111111111111111111111111111", nil
	})
	if err != nil {
		t.Fatalf("seed order: %v", err)
	}

	_ = db.SetSettings(ctx, map[string]string{
		storage.SettingWebhookURL:    "https://merchant.test/webhooks/mintrail",
		storage.SettingWebhookSecret: secret,
	})

	disp := webhook.NewDispatcher(db, nil)
	disp.SetHTTPClient(&http.Client{
		Transport: roundTripFunc(func(req *http.Request) (*http.Response, error) {
			rec := httptest.NewRecorder()
			handler.ServeHTTP(rec, req)
			return rec.Result(), nil
		}),
	})
	disp.SetTestTunings(10*time.Millisecond, []time.Duration{20 * time.Millisecond, 50 * time.Millisecond})

	if err := disp.EnqueueEvent(ctx, bus.Event{
		Type: bus.EventOrderPaid,
		Payload: bus.OrderEventPayload{
			OrderID:       "ord_wh_1",
			Title:         "Webhook Test",
			Status:        storage.OrderStatusPaid,
			AmountUnits:   big.NewInt(25_000_000),
			ReceivedUnits: big.NewInt(25_000_000),
			PaidChainID:   "base",
			PaidToken:     "USDC",
			OccurredAt:    time.Now().UTC(),
		},
	}); err != nil {
		t.Fatalf("EnqueueEvent failed: %v", err)
	}

	// Attempt 1 -> 500 -> scheduled for retry
	disp.ProcessDue(ctx)
	if attempts.Load() != 1 {
		t.Fatalf("expected 1 attempt, got %d", attempts.Load())
	}

	time.Sleep(35 * time.Millisecond)

	// Attempt 2 -> 200 -> delivered
	disp.ProcessDue(ctx)
	if attempts.Load() != 2 {
		t.Fatalf("expected 2 attempts, got %d", attempts.Load())
	}
	if !sigValid.Load() {
		t.Fatalf("expected valid HMAC-SHA256 signature on receiver")
	}

	recent, err := db.ListRecentWebhookDeliveries(ctx, 10)
	if err != nil || len(recent) != 1 || recent[0].Status != storage.WebhookStatusDelivered {
		t.Fatalf("expected delivered webhook record, got %+v (err=%v)", recent, err)
	}
}
