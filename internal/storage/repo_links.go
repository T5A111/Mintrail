package storage

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"
)

// PaymentLink represents a no-code hosted checkout link (/p/{slug}).
type PaymentLink struct {
	ID                  string    `json:"id"`
	Slug                string    `json:"slug"`
	Title               string    `json:"title"`
	Description         string    `json:"description"`
	AmountUnits         string    `json:"amount_units"` // Base-10 integer string (6 decimals)
	RedirectURL         string    `json:"redirect_url"`
	StoreID             string    `json:"store_id"`
	BillingIntervalDays int       `json:"billing_interval_days"`
	Currency            string    `json:"currency"`    // "USD" | "TWD" | "JPY" | "KRW" | "CNY" | "EUR" ...
	FiatAmount          string    `json:"fiat_amount"` // Original fiat price string (e.g. "1000")
	Active              bool      `json:"active"`
	CreatedAt           time.Time `json:"created_at"`
	UpdatedAt           time.Time `json:"updated_at"`
}

func (db *DB) CreatePaymentLink(ctx context.Context, link PaymentLink) error {
	act := 0
	if link.Active {
		act = 1
	}
	cur := strings.ToUpper(strings.TrimSpace(link.Currency))
	if cur == "" {
		cur = "USD"
	}
	_, err := db.ExecContext(ctx, `
		INSERT INTO payment_links (id, slug, title, description, amount_units, redirect_url, store_id, billing_interval_days, currency, fiat_amount, active)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, link.ID, strings.ToLower(strings.TrimSpace(link.Slug)), link.Title, link.Description, link.AmountUnits, link.RedirectURL, strings.TrimSpace(link.StoreID), link.BillingIntervalDays, cur, strings.TrimSpace(link.FiatAmount), act)
	if err != nil {
		return fmt.Errorf("create payment_link: %w", err)
	}
	return nil
}

func (db *DB) GetPaymentLinkBySlug(ctx context.Context, slug string) (PaymentLink, error) {
	return db.getPaymentLink(ctx, `WHERE slug = ?`, strings.ToLower(strings.TrimSpace(slug)))
}

func (db *DB) GetPaymentLinkByID(ctx context.Context, id string) (PaymentLink, error) {
	return db.getPaymentLink(ctx, `WHERE id = ?`, id)
}

func (db *DB) getPaymentLink(ctx context.Context, where string, arg any) (PaymentLink, error) {
	row := db.QueryRowContext(ctx, `
		SELECT id, slug, title, description, amount_units, redirect_url, store_id, billing_interval_days, currency, fiat_amount, active, created_at, updated_at
		FROM payment_links `+where, arg)

	var l PaymentLink
	var active int
	if err := row.Scan(
		&l.ID, &l.Slug, &l.Title, &l.Description, &l.AmountUnits, &l.RedirectURL,
		&l.StoreID, &l.BillingIntervalDays, &l.Currency, &l.FiatAmount, &active, &l.CreatedAt, &l.UpdatedAt,
	); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return PaymentLink{}, ErrNotFound
		}
		return PaymentLink{}, fmt.Errorf("get payment_link: %w", err)
	}
	l.Active = active != 0
	return l, nil
}

func (db *DB) ListPaymentLinks(ctx context.Context) ([]PaymentLink, error) {
	rows, err := db.QueryContext(ctx, `
		SELECT id, slug, title, description, amount_units, redirect_url, store_id, billing_interval_days, currency, fiat_amount, active, created_at, updated_at
		FROM payment_links
		ORDER BY created_at DESC
	`)
	if err != nil {
		return nil, fmt.Errorf("list payment_links: %w", err)
	}
	defer func() { _ = rows.Close() }()

	var out []PaymentLink
	for rows.Next() {
		var l PaymentLink
		var active int
		if err := rows.Scan(
			&l.ID, &l.Slug, &l.Title, &l.Description, &l.AmountUnits, &l.RedirectURL,
			&l.StoreID, &l.BillingIntervalDays, &l.Currency, &l.FiatAmount, &active, &l.CreatedAt, &l.UpdatedAt,
		); err != nil {
			return nil, err
		}
		l.Active = active != 0
		out = append(out, l)
	}
	return out, rows.Err()
}

func (db *DB) UpdatePaymentLink(ctx context.Context, link PaymentLink) error {
	act := 0
	if link.Active {
		act = 1
	}
	cur := strings.ToUpper(strings.TrimSpace(link.Currency))
	if cur == "" {
		cur = "USD"
	}
	res, err := db.ExecContext(ctx, `
		UPDATE payment_links
		SET title = ?, description = ?, amount_units = ?, redirect_url = ?, store_id = ?, billing_interval_days = ?, currency = ?, fiat_amount = ?, active = ?, updated_at = CURRENT_TIMESTAMP
		WHERE id = ?
	`, link.Title, link.Description, link.AmountUnits, link.RedirectURL, strings.TrimSpace(link.StoreID), link.BillingIntervalDays, cur, strings.TrimSpace(link.FiatAmount), act, link.ID)
	if err != nil {
		return fmt.Errorf("update payment_link: %w", err)
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return nil
}

func (db *DB) DeletePaymentLink(ctx context.Context, id string) error {
	res, err := db.ExecContext(ctx, `DELETE FROM payment_links WHERE id = ?`, id)
	if err != nil {
		return fmt.Errorf("delete payment_link: %w", err)
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return nil
}
