package storage

import (
	"context"
	"fmt"
	"time"
)

const (
	WebhookStatusPending   = "pending"
	WebhookStatusDelivered = "delivered"
	WebhookStatusFailed    = "failed"
)

// WebhookDelivery tracks an outbound signed webhook event and its retry schedule.
type WebhookDelivery struct {
	ID           string    `json:"id"`
	OrderID      string    `json:"order_id"`
	EventType    string    `json:"event_type"`
	TargetURL    string    `json:"target_url"`
	PayloadJSON  string    `json:"payload_json"`
	Status       string    `json:"status"`
	AttemptCount int       `json:"attempt_count"`
	MaxAttempts  int       `json:"max_attempts"`
	NextRetryAt  time.Time `json:"next_retry_at"`
	LastHTTPCode int       `json:"last_http_code"`
	LastError    string    `json:"last_error"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

const sqliteTimeFormat = "2006-01-02T15:04:05.000000000Z"

func (db *DB) EnqueueWebhookDelivery(ctx context.Context, d WebhookDelivery) error {
	if d.Status == "" {
		d.Status = WebhookStatusPending
	}
	if d.MaxAttempts <= 0 {
		d.MaxAttempts = 6
	}
	if d.NextRetryAt.IsZero() {
		d.NextRetryAt = time.Now().UTC()
	}
	_, err := db.ExecContext(ctx, `
		INSERT INTO webhook_deliveries
			(id, order_id, event_type, target_url, payload_json, status, attempt_count, max_attempts, next_retry_at)
		VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
	`, d.ID, d.OrderID, d.EventType, d.TargetURL, d.PayloadJSON, d.Status, d.MaxAttempts, d.NextRetryAt.UTC().Format(sqliteTimeFormat))
	if err != nil {
		return fmt.Errorf("enqueue webhook delivery: %w", err)
	}
	return nil
}

func (db *DB) ListDueWebhookDeliveries(ctx context.Context, now time.Time, limit int) ([]WebhookDelivery, error) {
	if limit <= 0 {
		limit = 20
	}
	rows, err := db.QueryContext(ctx, `
		SELECT id, order_id, event_type, target_url, payload_json, status,
		       attempt_count, max_attempts, next_retry_at, last_http_code, last_error,
		       created_at, updated_at
		FROM webhook_deliveries
		WHERE status = ? AND next_retry_at <= ?
		ORDER BY next_retry_at ASC
		LIMIT ?
	`, WebhookStatusPending, now.UTC().Format(sqliteTimeFormat), limit)
	if err != nil {
		return nil, fmt.Errorf("list due webhooks: %w", err)
	}
	defer func() { _ = rows.Close() }()

	var out []WebhookDelivery
	for rows.Next() {
		var d WebhookDelivery
		if err := rows.Scan(
			&d.ID, &d.OrderID, &d.EventType, &d.TargetURL, &d.PayloadJSON, &d.Status,
			&d.AttemptCount, &d.MaxAttempts, &d.NextRetryAt, &d.LastHTTPCode, &d.LastError,
			&d.CreatedAt, &d.UpdatedAt,
		); err != nil {
			return nil, err
		}
		out = append(out, d)
	}
	return out, rows.Err()
}

func (db *DB) MarkWebhookDelivered(ctx context.Context, id string, attempts, httpCode int) error {
	_, err := db.ExecContext(ctx, `
		UPDATE webhook_deliveries
		SET status = ?, attempt_count = ?, last_http_code = ?, last_error = '', updated_at = CURRENT_TIMESTAMP
		WHERE id = ?
	`, WebhookStatusDelivered, attempts, httpCode, id)
	return err
}

func (db *DB) MarkWebhookRetry(ctx context.Context, id string, attempts, httpCode int, lastErr string, nextRetry time.Time, exhausted bool) error {
	status := WebhookStatusPending
	if exhausted {
		status = WebhookStatusFailed
	}
	_, err := db.ExecContext(ctx, `
		UPDATE webhook_deliveries
		SET status = ?, attempt_count = ?, last_http_code = ?, last_error = ?,
		    next_retry_at = ?, updated_at = CURRENT_TIMESTAMP
		WHERE id = ?
	`, status, attempts, httpCode, lastErr, nextRetry.UTC().Format(sqliteTimeFormat), id)
	return err
}

func (db *DB) ListRecentWebhookDeliveries(ctx context.Context, limit int) ([]WebhookDelivery, error) {
	if limit <= 0 || limit > 100 {
		limit = 30
	}
	rows, err := db.QueryContext(ctx, `
		SELECT id, order_id, event_type, target_url, payload_json, status,
		       attempt_count, max_attempts, next_retry_at, last_http_code, last_error,
		       created_at, updated_at
		FROM webhook_deliveries
		ORDER BY created_at DESC
		LIMIT ?
	`, limit)
	if err != nil {
		return nil, fmt.Errorf("list recent webhooks: %w", err)
	}
	defer func() { _ = rows.Close() }()

	var out []WebhookDelivery
	for rows.Next() {
		var d WebhookDelivery
		if err := rows.Scan(
			&d.ID, &d.OrderID, &d.EventType, &d.TargetURL, &d.PayloadJSON, &d.Status,
			&d.AttemptCount, &d.MaxAttempts, &d.NextRetryAt, &d.LastHTTPCode, &d.LastError,
			&d.CreatedAt, &d.UpdatedAt,
		); err != nil {
			return nil, err
		}
		out = append(out, d)
	}
	return out, rows.Err()
}

// ListWebhookDeliveriesByOrder returns all webhook delivery attempts for a specific order.
func (db *DB) ListWebhookDeliveriesByOrder(ctx context.Context, orderID string) ([]WebhookDelivery, error) {
	rows, err := db.QueryContext(ctx, `
		SELECT id, order_id, event_type, target_url, payload_json, status,
		       attempt_count, max_attempts, next_retry_at, last_http_code, last_error,
		       created_at, updated_at
		FROM webhook_deliveries
		WHERE order_id = ?
		ORDER BY created_at DESC
		LIMIT 30
	`, orderID)
	if err != nil {
		return nil, fmt.Errorf("list webhooks by order: %w", err)
	}
	defer func() { _ = rows.Close() }()

	var out []WebhookDelivery
	for rows.Next() {
		var d WebhookDelivery
		if err := rows.Scan(
			&d.ID, &d.OrderID, &d.EventType, &d.TargetURL, &d.PayloadJSON, &d.Status,
			&d.AttemptCount, &d.MaxAttempts, &d.NextRetryAt, &d.LastHTTPCode, &d.LastError,
			&d.CreatedAt, &d.UpdatedAt,
		); err != nil {
			return nil, err
		}
		out = append(out, d)
	}
	return out, rows.Err()
}

// ResetWebhookDeliveryForRetry resets a webhook delivery to pending so the dispatcher retries it immediately.
func (db *DB) ResetWebhookDeliveryForRetry(ctx context.Context, id string) error {
	res, err := db.ExecContext(ctx, `
		UPDATE webhook_deliveries
		SET status = ?, attempt_count = 0, next_retry_at = ?, last_error = '', updated_at = CURRENT_TIMESTAMP
		WHERE id = ?
	`, WebhookStatusPending, time.Now().UTC().Format(sqliteTimeFormat), id)
	if err != nil {
		return fmt.Errorf("reset webhook delivery: %w", err)
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return nil
}
