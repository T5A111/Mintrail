package storage

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
)

const (
	SettingSetupCompleted    = "setup_completed"
	SettingAdminPasswordHash = "admin_password_hash"
	SettingReceiveMode       = "receive_mode" // "xpub" | "address"
	SettingStaticAddress     = "static_address"
	SettingXPub              = "xpub"
	SettingXPubNextIndex     = "xpub_next_index"
	SettingXPubGeneration    = "xpub_generation"
	SettingStaticNextSeq     = "static_next_seq"
	SettingSessionSecret     = "session_secret"
	SettingAPIKeyHash        = "api_key_hash"
	SettingAPIKeyPrefix      = "api_key_prefix"
	SettingBrandName         = "brand_name"
	SettingBrandLogoURL      = "brand_logo_url"
	SettingBrandPrimaryColor = "brand_primary_color"
	SettingSupportURL        = "support_url"
	SettingWebhookURL        = "webhook_url"
	SettingWebhookSecret     = "webhook_secret"
	SettingSMTPHost          = "smtp_host"
	SettingSMTPPort          = "smtp_port"
	SettingSMTPUser          = "smtp_user"
	SettingSMTPPass          = "smtp_pass"
	SettingSMTPFrom          = "smtp_from"
	SettingOnRampProvider    = "onramp_provider"     // "" | "coinbase" | "transak" | "moonpay" | "custom"
	SettingOnRampAPIKey      = "onramp_api_key"      // App ID / Public API Key / Custom URL template
	SettingOnRampSecretKey   = "onramp_secret_key"   // Optional secret (e.g. MoonPay URL signing)
	SettingTelegramBotToken  = "telegram_bot_token"  // Telegram Bot API token for instant paid push
	SettingTelegramChatID    = "telegram_chat_id"    // Telegram chat/group ID
	SettingDiscordWebhookURL = "discord_webhook_url" // Discord channel webhook URL
	SettingTronAddress       = "tron_address"        // Optional TRON (TRC20 USDT) receiving address (T...)
	SettingSolanaAddress     = "solana_address"      // Optional Solana (SPL USDC/USDT) receiving address
	SettingTOTPSecret          = "totp_secret"           // Base32 TOTP secret for Admin 2FA
	SettingTOTPEnabled         = "totp_enabled"          // "true" when Admin 2FA is active
	SettingUSDCDiscountPercent = "usdc_discount_percent" // Optional USDC discount percent e.g. "5.0"

	ReceiveModeXPub    = "xpub"
	ReceiveModeAddress = "address"
)

var ErrNotFound = errors.New("record not found")

// GetSetting retrieves a single setting value by key. Returns ("", ErrNotFound) if absent.
func (db *DB) GetSetting(ctx context.Context, key string) (string, error) {
	var val string
	err := db.QueryRowContext(ctx, `SELECT value FROM settings WHERE key = ?`, key).Scan(&val)
	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrNotFound
	}
	if err != nil {
		return "", fmt.Errorf("get setting %q: %w", key, err)
	}
	return val, nil
}

// GetSettingOrDefault retrieves a setting value or returns fallback when not set.
func (db *DB) GetSettingOrDefault(ctx context.Context, key, fallback string) (string, error) {
	val, err := db.GetSetting(ctx, key)
	if errors.Is(err, ErrNotFound) {
		return fallback, nil
	}
	return val, err
}

// SetSetting upserts a key-value pair in settings.
func (db *DB) SetSetting(ctx context.Context, key, value string) error {
	_, err := db.ExecContext(ctx, `
		INSERT INTO settings (key, value, updated_at)
		VALUES (?, ?, CURRENT_TIMESTAMP)
		ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
	`, key, value)
	if err != nil {
		return fmt.Errorf("set setting %q: %w", key, err)
	}
	return nil
}

// SetSettings atomically upserts multiple settings inside a single SQLite transaction.
func (db *DB) SetSettings(ctx context.Context, kv map[string]string) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin settings tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	stmt, err := tx.PrepareContext(ctx, `
		INSERT INTO settings (key, value, updated_at)
		VALUES (?, ?, CURRENT_TIMESTAMP)
		ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
	`)
	if err != nil {
		return err
	}
	defer func() { _ = stmt.Close() }()

	for k, v := range kv {
		if _, err := stmt.ExecContext(ctx, k, v); err != nil {
			return fmt.Errorf("upsert setting %q: %w", k, err)
		}
	}
	return tx.Commit()
}

// IsSetupCompleted returns true once the Setup Wizard has been completed.
func (db *DB) IsSetupCompleted(ctx context.Context) (bool, error) {
	val, err := db.GetSetting(ctx, SettingSetupCompleted)
	if errors.Is(err, ErrNotFound) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return val == "true", nil
}

// RotateXPub atomically replaces the merchant's active xPub, increments xpub_generation,
// and resets xpub_next_index to "0" so the new wallet starts cleanly from index 0
// while all existing pending/paid orders keep their original receive_address untouched.
func (db *DB) RotateXPub(ctx context.Context, newXPub string) (uint32, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return 0, fmt.Errorf("begin rotate xpub tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	var gen uint32 = 1
	var rawGen string
	err = tx.QueryRowContext(ctx, `SELECT value FROM settings WHERE key = ?`, SettingXPubGeneration).Scan(&rawGen)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return 0, fmt.Errorf("read xpub_generation: %w", err)
	}
	if rawGen != "" {
		var parsed uint64
		if _, scanErr := fmt.Sscanf(rawGen, "%d", &parsed); scanErr == nil && parsed > 0 {
			gen = uint32(parsed)
		}
	}
	nextGen := gen + 1

	upsert := func(k, v string) error {
		_, e := tx.ExecContext(ctx, `
			INSERT INTO settings (key, value, updated_at)
			VALUES (?, ?, CURRENT_TIMESTAMP)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
		`, k, v)
		return e
	}

	if err := upsert(SettingXPub, newXPub); err != nil {
		return 0, err
	}
	if err := upsert(SettingXPubGeneration, fmt.Sprintf("%d", nextGen)); err != nil {
		return 0, err
	}
	if err := upsert(SettingXPubNextIndex, "0"); err != nil {
		return 0, err
	}

	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return nextGen, nil
}
