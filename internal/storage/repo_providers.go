package storage

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"
)

// PaymentProviderConfig persists an enabled/disabled fiat payment provider with AES-256-GCM encrypted JSON credentials.
type PaymentProviderConfig struct {
	ProviderID string    `json:"provider_id"`
	Enabled    bool      `json:"enabled"`
	Sandbox    bool      `json:"sandbox"`
	ConfigEnc  string    `json:"-"` // AES-256-GCM encrypted JSON blob
	UpdatedAt  time.Time `json:"updated_at"`
}

func (db *DB) migrateMultiChannelTables(ctx context.Context) error {
	const ddl = `
		CREATE TABLE IF NOT EXISTS payment_providers (
			provider_id TEXT PRIMARY KEY,
			enabled     INTEGER NOT NULL DEFAULT 0,
			sandbox     INTEGER NOT NULL DEFAULT 0,
			config_enc  TEXT NOT NULL DEFAULT '',
			updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
		);
	`
	if _, err := db.ExecContext(ctx, ddl); err != nil {
		return fmt.Errorf("create payment_providers: %w", err)
	}

	// Safely add fiat/discount/payment_method columns to orders if missing.
	var tableSQL string
	if err := db.QueryRowContext(ctx, `SELECT sql FROM sqlite_master WHERE type='table' AND name='orders';`).Scan(&tableSQL); err != nil {
		return err
	}
	alterCols := []struct {
		name string
		sql  string
	}{
		{"fiat_amount", `ALTER TABLE orders ADD COLUMN fiat_amount TEXT NOT NULL DEFAULT '';`},
		{"fiat_currency", `ALTER TABLE orders ADD COLUMN fiat_currency TEXT NOT NULL DEFAULT 'USD';`},
		{"usdc_discount_percent", `ALTER TABLE orders ADD COLUMN usdc_discount_percent REAL NOT NULL DEFAULT 0;`},
		{"payment_method", `ALTER TABLE orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT '';`},
	}
	for _, c := range alterCols {
		if !strings.Contains(tableSQL, c.name) {
			if _, err := db.ExecContext(ctx, c.sql); err != nil {
				return fmt.Errorf("add orders.%s: %w", c.name, err)
			}
		}
	}
	return nil
}

func (db *DB) UpsertPaymentProvider(ctx context.Context, cfg PaymentProviderConfig) error {
	en := 0
	if cfg.Enabled {
		en = 1
	}
	sb := 0
	if cfg.Sandbox {
		sb = 1
	}
	_, err := db.ExecContext(ctx, `
		INSERT INTO payment_providers (provider_id, enabled, sandbox, config_enc, updated_at)
		VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
		ON CONFLICT(provider_id) DO UPDATE SET
			enabled = excluded.enabled,
			sandbox = excluded.sandbox,
			config_enc = excluded.config_enc,
			updated_at = CURRENT_TIMESTAMP
	`, strings.ToLower(strings.TrimSpace(cfg.ProviderID)), en, sb, cfg.ConfigEnc)
	return err
}

func (db *DB) GetPaymentProvider(ctx context.Context, providerID string) (PaymentProviderConfig, error) {
	var cfg PaymentProviderConfig
	var en, sb int
	err := db.QueryRowContext(ctx, `
		SELECT provider_id, enabled, sandbox, config_enc, updated_at
		FROM payment_providers WHERE provider_id = ?
	`, strings.ToLower(strings.TrimSpace(providerID))).Scan(
		&cfg.ProviderID, &en, &sb, &cfg.ConfigEnc, &cfg.UpdatedAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return PaymentProviderConfig{}, ErrNotFound
	}
	if err != nil {
		return PaymentProviderConfig{}, err
	}
	cfg.Enabled = en != 0
	cfg.Sandbox = sb != 0
	return cfg, nil
}

func (db *DB) ListPaymentProviders(ctx context.Context, onlyEnabled bool) ([]PaymentProviderConfig, error) {
	q := `SELECT provider_id, enabled, sandbox, config_enc, updated_at FROM payment_providers`
	if onlyEnabled {
		q += ` WHERE enabled = 1`
	}
	q += ` ORDER BY provider_id ASC`
	rows, err := db.QueryContext(ctx, q)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	var out []PaymentProviderConfig
	for rows.Next() {
		var cfg PaymentProviderConfig
		var en, sb int
		if err := rows.Scan(&cfg.ProviderID, &en, &sb, &cfg.ConfigEnc, &cfg.UpdatedAt); err != nil {
			return nil, err
		}
		cfg.Enabled = en != 0
		cfg.Sandbox = sb != 0
		out = append(out, cfg)
	}
	return out, rows.Err()
}

// MarkOrderPaidByProviderAtomic atomically transitions an unpaid order to "paid" inside a SQLite
// transaction. Returns (order, transitioned=true, nil) on the first call, and (order, false, nil)
// on duplicate webhook deliveries to guarantee strict idempotency.
func (db *DB) MarkOrderPaidByProviderAtomic(
	ctx context.Context,
	orderID string,
	paymentMethod string,
	providerTxRef string,
) (Order, bool, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return Order{}, false, fmt.Errorf("begin mark paid provider tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	var status, amountUnits string
	err = tx.QueryRowContext(ctx, `SELECT status, amount_units FROM orders WHERE id = ?`, orderID).Scan(&status, &amountUnits)
	if errors.Is(err, sql.ErrNoRows) {
		return Order{}, false, ErrNotFound
	}
	if err != nil {
		return Order{}, false, err
	}
	if status == OrderStatusPaid {
		_ = tx.Rollback()
		ord, gErr := db.GetOrderByID(ctx, orderID)
		return ord, false, gErr
	}

	res, err := tx.ExecContext(ctx, `
		UPDATE orders
		SET status = ?,
		    received_units = ?,
		    paid_chain_id = ?,
		    paid_token = ?,
		    paid_tx_hash = ?,
		    payment_method = ?,
		    paid_at = CURRENT_TIMESTAMP,
		    updated_at = CURRENT_TIMESTAMP
		WHERE id = ? AND status != ?
	`, OrderStatusPaid, amountUnits, "fiat", strings.ToUpper(strings.TrimSpace(paymentMethod)), strings.TrimSpace(providerTxRef), strings.TrimSpace(paymentMethod), orderID, OrderStatusPaid)
	if err != nil {
		return Order{}, false, err
	}
	affected, _ := res.RowsAffected()
	if err := tx.Commit(); err != nil {
		return Order{}, false, err
	}
	ord, gErr := db.GetOrderByID(ctx, orderID)
	return ord, affected > 0, gErr
}

// UpdateOrderPricingMetadata persists fiat_amount, fiat_currency, and usdc_discount_percent on an order.
func (db *DB) UpdateOrderPricingMetadata(ctx context.Context, orderID, fiatAmount, fiatCurrency string, discountPct float64) error {
	cur := strings.ToUpper(strings.TrimSpace(fiatCurrency))
	if cur == "" {
		cur = "USD"
	}
	_, err := db.ExecContext(ctx, `
		UPDATE orders
		SET fiat_amount = ?, fiat_currency = ?, usdc_discount_percent = ?, updated_at = CURRENT_TIMESTAMP
		WHERE id = ?
	`, strings.TrimSpace(fiatAmount), cur, discountPct, orderID)
	return err
}

// GetOrderPricingMetadata retrieves fiat_amount, fiat_currency, usdc_discount_percent, and payment_method for an order.
func (db *DB) GetOrderPricingMetadata(ctx context.Context, orderID string) (fiatAmount, fiatCurrency string, discountPct float64, paymentMethod string) {
	_ = db.QueryRowContext(ctx, `
		SELECT fiat_amount, fiat_currency, usdc_discount_percent, payment_method
		FROM orders WHERE id = ?
	`, orderID).Scan(&fiatAmount, &fiatCurrency, &discountPct, &paymentMethod)
	if fiatCurrency == "" {
		fiatCurrency = "USD"
	}
	return fiatAmount, fiatCurrency, discountPct, paymentMethod
}
