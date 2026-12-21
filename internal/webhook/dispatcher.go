package webhook

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/mintrail/mintrail/internal/core/amount"
	"github.com/mintrail/mintrail/internal/core/bus"
	"github.com/mintrail/mintrail/internal/netutil"
	"github.com/mintrail/mintrail/internal/storage"
)

// BackoffSchedule defines exponential retry intervals for failed webhook deliveries.
var BackoffSchedule = []time.Duration{
	10 * time.Second,
	30 * time.Second,
	2 * time.Minute,
	10 * time.Minute,
	30 * time.Minute,
	1 * time.Hour,
}

// TestResult reports the synchronous outcome of a merchant's "Send Test Webhook" click.
type TestResult struct {
	TargetURL  string `json:"target_url"`
	Success    bool   `json:"success"`
	HTTPCode   int    `json:"http_code"`
	DurationMs int64  `json:"duration_ms"`
	Signature  string `json:"signature"`
	Error      string `json:"error,omitempty"`
}

// Dispatcher persists domain events into SQLite webhook_deliveries and delivers them
// asynchronously with HMAC-SHA256 signatures and exponential-backoff retries.
type Dispatcher struct {
	db           *storage.DB
	httpClient   *http.Client
	pollInterval time.Duration
	backoff      []time.Duration
	logger       *slog.Logger
}

func NewDispatcher(db *storage.DB, logger *slog.Logger) *Dispatcher {
	if logger == nil {
		logger = slog.Default()
	}
	return &Dispatcher{
		db:           db,
		httpClient:   netutil.NewSafeHTTPClient(10 * time.Second),
		pollInterval: 3 * time.Second,
		backoff:      BackoffSchedule,
		logger:       logger,
	}
}

// SetTestTunings overrides polling interval and backoff delays for fast unit tests.
func (d *Dispatcher) SetTestTunings(pollInterval time.Duration, backoff []time.Duration) {
	if pollInterval > 0 {
		d.pollInterval = pollInterval
	}
	if len(backoff) > 0 {
		d.backoff = backoff
	}
}

// SetHTTPClient overrides the outbound HTTP client (useful for custom transports or unit tests).
func (d *Dispatcher) SetHTTPClient(c *http.Client) {
	if c != nil {
		d.httpClient = c
	}
}

// Attach subscribes to core Event Bus order lifecycle events.
func (d *Dispatcher) Attach(b *bus.Bus) {
	if b == nil {
		return
	}
	handler := func(ctx context.Context, ev bus.Event) {
		if err := d.EnqueueEvent(ctx, ev); err != nil {
			d.logger.Warn("failed to enqueue webhook event", "event", ev.Type, "order_id", ev.Payload.OrderID, "error", err)
		}
	}
	b.OnOrderCreated(handler)
	b.OnOrderPaid(handler)
	b.OnOrderExpired(handler)
}

// EnqueueEvent serializes an Event Bus event into a durable SQLite webhook delivery
// when a webhook_url is configured (preferring a store-specific webhook_url if the
// order's payment link is assigned to a Pro Store).
func (d *Dispatcher) EnqueueEvent(ctx context.Context, ev bus.Event) error {
	targetURL := ""
	if ev.Payload.PaymentLinkID != "" {
		if link, err := d.db.GetPaymentLinkByID(ctx, ev.Payload.PaymentLinkID); err == nil && link.StoreID != "" {
			var storeWebhook string
			if err := d.db.QueryRowContext(ctx, `SELECT webhook_url FROM pro_stores WHERE id = ?`, link.StoreID).Scan(&storeWebhook); err == nil {
				targetURL = strings.TrimSpace(storeWebhook)
			}
		}
	}
	if targetURL == "" {
		var err error
		targetURL, err = d.db.GetSettingOrDefault(ctx, storage.SettingWebhookURL, "")
		if err != nil {
			return nil
		}
	}
	if strings.TrimSpace(targetURL) == "" {
		return nil
	}

	eventName := string(ev.Type)
	if ev.Type == bus.EventOrderPaid {
		eventName = "checkout.completed"
	}
	pm := strings.TrimSpace(ev.Payload.PaymentMethod)
	if pm == "" && ev.Payload.PaidChainID != "" {
		if ev.Payload.PaidToken != "" {
			pm = strings.ToLower(ev.Payload.PaidToken) + "_" + strings.ToLower(ev.Payload.PaidChainID)
		} else {
			pm = strings.ToLower(ev.Payload.PaidChainID)
		}
	}

	body := map[string]any{
		"event":        eventName,
		"legacy_event": string(ev.Type),
		"occurred_at":  ev.Payload.OccurredAt.UTC().Format(time.RFC3339),
		"data": map[string]any{
			"order_id":              ev.Payload.OrderID,
			"external_id":           ev.Payload.ExternalID,
			"payment_link_id":       ev.Payload.PaymentLinkID,
			"title":                 ev.Payload.Title,
			"status":                ev.Payload.Status,
			"payment_method":        pm,
			"fiat_amount":           ev.Payload.FiatAmount,
			"fiat_currency":         ev.Payload.FiatCurrency,
			"usdc_discount_percent": ev.Payload.USDCDiscountPercent,
			"amount_usd":            amount.FormatUnits(ev.Payload.AmountUnits, amount.StablecoinDecimals),
			"amount_units":          ev.Payload.AmountUnits.String(),
			"received_usd":          amount.FormatUnits(ev.Payload.ReceivedUnits, amount.StablecoinDecimals),
			"receive_address":       ev.Payload.ReceiveAddress,
			"paid_chain_id":         ev.Payload.PaidChainID,
			"paid_token":            ev.Payload.PaidToken,
			"paid_tx_hash":          ev.Payload.PaidTxHash,
			"metadata_json":         ev.Payload.MetadataJSON,
		},
	}
	raw, err := json.Marshal(body)
	if err != nil {
		return err
	}

	idBytes := make([]byte, 8)
	_, _ = rand.Read(idBytes)

	return d.db.EnqueueWebhookDelivery(ctx, storage.WebhookDelivery{
		ID:          "whd_" + hex.EncodeToString(idBytes),
		OrderID:     ev.Payload.OrderID,
		EventType:   eventName,
		TargetURL:   strings.TrimSpace(targetURL),
		PayloadJSON: string(raw),
		MaxAttempts: len(d.backoff),
		NextRetryAt: time.Now().UTC(),
	})
}

// Run polls and dispatches due webhooks until ctx is cancelled (Graceful Shutdown).
func (d *Dispatcher) Run(ctx context.Context) {
	ticker := time.NewTicker(d.pollInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			d.ProcessDue(ctx)
		}
	}
}

// ProcessDue executes one batch of due pending webhook deliveries.
func (d *Dispatcher) ProcessDue(ctx context.Context) {
	due, err := d.db.ListDueWebhookDeliveries(ctx, time.Now().UTC(), 20)
	if err != nil {
		if ctx.Err() == nil {
			d.logger.Warn("failed to list due webhooks", "error", err)
		}
		return
	}
	if len(due) == 0 {
		return
	}

	secret, _ := d.db.GetSettingOrDefault(ctx, storage.SettingWebhookSecret, "")

	for _, item := range due {
		if ctx.Err() != nil {
			return
		}
		code, sendErr := d.postSigned(ctx, item.TargetURL, secret, []byte(item.PayloadJSON), item.EventType)
		attempt := item.AttemptCount + 1

		if sendErr == nil && code >= 200 && code < 300 {
			_ = d.db.MarkWebhookDelivered(ctx, item.ID, attempt, code)
			continue
		}

		errMsg := ""
		if sendErr != nil {
			errMsg = sendErr.Error()
		} else {
			errMsg = fmt.Sprintf("non-2xx HTTP status %d", code)
		}

		exhausted := attempt >= item.MaxAttempts
		delay := d.nextDelay(attempt)
		_ = d.db.MarkWebhookRetry(ctx, item.ID, attempt, code, errMsg, time.Now().UTC().Add(delay), exhausted)
	}
}

// SendTestWebhook immediately sends a signed `webhook.test` payload to targetURL
// (or the configured webhook_url if empty) for interactive testing in the Admin Dashboard.
func (d *Dispatcher) SendTestWebhook(ctx context.Context, overrideURL string) (TestResult, error) {
	targetURL := strings.TrimSpace(overrideURL)
	if targetURL == "" {
		var err error
		targetURL, err = d.db.GetSettingOrDefault(ctx, storage.SettingWebhookURL, "")
		if err != nil || strings.TrimSpace(targetURL) == "" {
			return TestResult{}, fmt.Errorf("webhook URL is not configured")
		}
	}

	secret, _ := d.db.GetSettingOrDefault(ctx, storage.SettingWebhookSecret, "")
	payload, _ := json.Marshal(map[string]any{
		"event":       "webhook.test",
		"occurred_at": time.Now().UTC().Format(time.RFC3339),
		"data": map[string]any{
			"order_id":   "ord_test_mintrail",
			"title":      "Mintrail Test Webhook",
			"status":     "paid",
			"amount_usd": "10.00",
			"paid_chain": "base",
			"paid_token": "USDC",
		},
	})

	now := time.Now().UTC()
	sig := Sign(secret, payload, now)
	start := time.Now()
	code, err := d.postSignedWithSig(ctx, targetURL, sig, payload, "webhook.test")
	elapsed := time.Since(start).Milliseconds()

	res := TestResult{
		TargetURL:  targetURL,
		Success:    err == nil && code >= 200 && code < 300,
		HTTPCode:   code,
		DurationMs: elapsed,
		Signature:  sig,
	}
	if err != nil {
		res.Error = err.Error()
	} else if !res.Success {
		res.Error = fmt.Sprintf("endpoint returned HTTP %d", code)
	}
	return res, nil
}

func (d *Dispatcher) postSigned(ctx context.Context, targetURL, secret string, payload []byte, eventType string) (int, error) {
	sig := Sign(secret, payload, time.Now().UTC())
	return d.postSignedWithSig(ctx, targetURL, sig, payload, eventType)
}

func (d *Dispatcher) postSignedWithSig(ctx context.Context, targetURL, sig string, payload []byte, eventType string) (int, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, targetURL, bytes.NewReader(payload))
	if err != nil {
		return 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "Mintrail-Webhook/1.0")
	req.Header.Set("X-Mintrail-Event", eventType)
	req.Header.Set(SignatureHeader, sig)

	resp, err := d.httpClient.Do(req)
	if err != nil {
		return 0, err
	}
	defer func() {
		_, _ = io.Copy(io.Discard, resp.Body)
		_ = resp.Body.Close()
	}()
	return resp.StatusCode, nil
}

func (d *Dispatcher) nextDelay(attempt int) time.Duration {
	if len(d.backoff) == 0 {
		return 30 * time.Second
	}
	idx := attempt - 1
	if idx < 0 {
		idx = 0
	}
	if idx >= len(d.backoff) {
		idx = len(d.backoff) - 1
	}
	return d.backoff[idx]
}
