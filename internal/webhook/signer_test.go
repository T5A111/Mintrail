package webhook_test

import (
	"errors"
	"testing"
	"time"

	"github.com/mintrail/mintrail/internal/webhook"
)

func TestSignAndVerifyWebhookSignature(t *testing.T) {
	secret := "whsec_test_123456"
	payload := []byte(`{"event":"order.paid","order_id":"ord_1"}`)
	now := time.Unix(1733300000, 0).UTC()

	header := webhook.Sign(secret, payload, now)

	// Valid within tolerance
	if err := webhook.Verify(secret, header, payload, now.Add(2*time.Minute), 5*time.Minute); err != nil {
		t.Fatalf("expected valid signature, got error: %v", err)
	}

	// Tampered payload rejected
	if err := webhook.Verify(secret, header, []byte(`{"event":"order.paid","order_id":"ord_2"}`), now, 5*time.Minute); !errors.Is(err, webhook.ErrSignatureMismatch) {
		t.Fatalf("expected ErrSignatureMismatch, got %v", err)
	}

	// Replay outside tolerance rejected
	if err := webhook.Verify(secret, header, payload, now.Add(10*time.Minute), 5*time.Minute); !errors.Is(err, webhook.ErrTimestampExpired) {
		t.Fatalf("expected ErrTimestampExpired, got %v", err)
	}
}
