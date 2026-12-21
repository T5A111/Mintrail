package storage

import (
	"context"
	"database/sql"
	"embed"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/mintrail/mintrail/internal/chain"
	_ "modernc.org/sqlite"
)

//go:embed migrations/*.sql
var migrationFS embed.FS

// DB wraps *sql.DB configured with pure-Go SQLite in WAL mode.
type DB struct {
	*sql.DB
}

// Open initializes SQLite at dbPath (or ":memory:" for tests), enforces WAL mode,
// applies embedded schema migrations, and seeds default EVM chain configurations.
func Open(ctx context.Context, dbPath string) (*DB, error) {
	isMemory := dbPath == ":memory:" || strings.Contains(dbPath, "mode=memory")
	if !isMemory && !strings.HasPrefix(dbPath, "file:") {
		dir := filepath.Dir(dbPath)
		if dir != "" && dir != "." {
			if err := os.MkdirAll(dir, 0o755); err != nil {
				return nil, fmt.Errorf("create db directory: %w", err)
			}
		}
	}

	dsn := dbPath
	if !isMemory {
		sep := "?"
		if strings.Contains(dsn, "?") {
			sep = "&"
		}
		dsn = dsn + sep + "_pragma=journal_mode(WAL)&_pragma=synchronous(NORMAL)&_pragma=foreign_keys(ON)&_pragma=busy_timeout(10000)&_txlock=immediate"
	}

	sqlDB, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("open sqlite: %w", err)
	}

	// Keep MaxOpenConns=1 for in-memory SQLite (tests) so all queries share one DB.
	// For file-backed WAL databases, use a bounded multi-connection pool with _txlock=immediate
	// and busy_timeout so reads never block on a single conn and a cancelled context cannot
	// poison the entire server.
	if isMemory {
		sqlDB.SetMaxOpenConns(1)
		sqlDB.SetMaxIdleConns(1)
	} else {
		sqlDB.SetMaxOpenConns(4)
		sqlDB.SetMaxIdleConns(4)
		sqlDB.SetConnMaxLifetime(30 * time.Minute)
	}

	pragmas := []string{
		"PRAGMA journal_mode = WAL;",
		"PRAGMA synchronous = NORMAL;",
		"PRAGMA foreign_keys = ON;",
		"PRAGMA busy_timeout = 10000;",
	}
	for _, p := range pragmas {
		if _, err := sqlDB.ExecContext(ctx, p); err != nil {
			_ = sqlDB.Close()
			return nil, fmt.Errorf("exec pragma %q: %w", p, err)
		}
	}

	db := &DB{DB: sqlDB}
	if err := db.migrate(ctx); err != nil {
		_ = sqlDB.Close()
		return nil, err
	}
	if err := db.seedDefaultChains(ctx); err != nil {
		_ = sqlDB.Close()
		return nil, err
	}

	return db, nil
}

func (db *DB) migrate(ctx context.Context) error {
	initSQL, err := migrationFS.ReadFile("migrations/001_init.sql")
	if err != nil {
		return fmt.Errorf("read 001_init.sql: %w", err)
	}
	if _, err := db.ExecContext(ctx, string(initSQL)); err != nil {
		return fmt.Errorf("apply 001_init.sql: %w", err)
	}
	if err := db.migrateOrdersXPubGeneration(ctx); err != nil {
		return err
	}
	if err := db.migratePaymentLinksColumns(ctx); err != nil {
		return err
	}
	return db.migrateMultiChannelTables(ctx)
}

// migratePaymentLinksColumns adds store_id and billing_interval_days to payment_links in place.
func (db *DB) migratePaymentLinksColumns(ctx context.Context) error {
	var tableSQL string
	if err := db.QueryRowContext(ctx, `SELECT sql FROM sqlite_master WHERE type='table' AND name='payment_links';`).Scan(&tableSQL); err != nil {
		return err
	}
	if !strings.Contains(tableSQL, "store_id") {
		if _, err := db.ExecContext(ctx, `ALTER TABLE payment_links ADD COLUMN store_id TEXT NOT NULL DEFAULT '';`); err != nil {
			return fmt.Errorf("add payment_links.store_id: %w", err)
		}
	}
	if !strings.Contains(tableSQL, "billing_interval_days") {
		if _, err := db.ExecContext(ctx, `ALTER TABLE payment_links ADD COLUMN billing_interval_days INTEGER NOT NULL DEFAULT 0;`); err != nil {
			return fmt.Errorf("add payment_links.billing_interval_days: %w", err)
		}
	}
	if !strings.Contains(tableSQL, "currency") {
		if _, err := db.ExecContext(ctx, `ALTER TABLE payment_links ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD';`); err != nil {
			return fmt.Errorf("add payment_links.currency: %w", err)
		}
	}
	if !strings.Contains(tableSQL, "fiat_amount") {
		if _, err := db.ExecContext(ctx, `ALTER TABLE payment_links ADD COLUMN fiat_amount TEXT NOT NULL DEFAULT '';`); err != nil {
			return fmt.Errorf("add payment_links.fiat_amount: %w", err)
		}
	}
	return nil
}

// migrateOrdersXPubGeneration upgrades existing databases in place so
// merchants can both rotate xPubs and use Quick Mode (single 0x address)
// without breaking any previously created orders.
func (db *DB) migrateOrdersXPubGeneration(ctx context.Context) error {
	var tableSQL string
	if err := db.QueryRowContext(ctx, `SELECT sql FROM sqlite_master WHERE type='table' AND name='orders';`).Scan(&tableSQL); err != nil {
		return err
	}
	hasGen := strings.Contains(tableSQL, "xpub_generation")
	hasUniqueAddr := strings.Contains(strings.ToUpper(tableSQL), "RECEIVE_ADDRESS") &&
		strings.Contains(strings.ToUpper(tableSQL), "TEXT NOT NULL UNIQUE")
	if hasGen && !hasUniqueAddr {
		return nil
	}

	selectGenExpr := "1"
	if hasGen {
		selectGenExpr = "xpub_generation"
	}

	upgradeSQL := fmt.Sprintf(`
		PRAGMA foreign_keys = OFF;
		BEGIN TRANSACTION;
		CREATE TABLE orders_new (
			id                 TEXT PRIMARY KEY,
			external_id        TEXT NOT NULL DEFAULT '',
			payment_link_id    TEXT REFERENCES payment_links(id) ON DELETE SET NULL,
			title              TEXT NOT NULL,
			amount_units       TEXT NOT NULL,
			received_units     TEXT NOT NULL DEFAULT '0',
			status             TEXT NOT NULL,
			xpub_generation    INTEGER NOT NULL DEFAULT 1,
			derivation_index   INTEGER NOT NULL,
			receive_address    TEXT NOT NULL,
			paid_chain_id      TEXT NOT NULL DEFAULT '',
			paid_token         TEXT NOT NULL DEFAULT '',
			paid_tx_hash       TEXT NOT NULL DEFAULT '',
			paid_block_number  INTEGER NOT NULL DEFAULT 0,
			metadata_json      TEXT NOT NULL DEFAULT '{}',
			redirect_url       TEXT NOT NULL DEFAULT '',
			expires_at         DATETIME NOT NULL,
			paid_at            DATETIME,
			created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
			updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
			UNIQUE(xpub_generation, derivation_index)
		);
		INSERT INTO orders_new (
			id, external_id, payment_link_id, title, amount_units, received_units, status,
			xpub_generation, derivation_index, receive_address, paid_chain_id, paid_token,
			paid_tx_hash, paid_block_number, metadata_json, redirect_url, expires_at,
			paid_at, created_at, updated_at
		)
		SELECT
			id, external_id, payment_link_id, title, amount_units, received_units, status,
			%s, derivation_index, receive_address, paid_chain_id, paid_token,
			paid_tx_hash, paid_block_number, metadata_json, redirect_url, expires_at,
			paid_at, created_at, updated_at
		FROM orders;
		DROP TABLE orders;
		ALTER TABLE orders_new RENAME TO orders;
		CREATE INDEX IF NOT EXISTS idx_orders_status_expires ON orders(status, expires_at);
		CREATE INDEX IF NOT EXISTS idx_orders_receive_address ON orders(receive_address);
		COMMIT;
		PRAGMA foreign_keys = ON;
	`, selectGenExpr)
	if _, err := db.ExecContext(ctx, upgradeSQL); err != nil {
		return fmt.Errorf("migrate orders schema: %w", err)
	}
	return nil
}

func (db *DB) seedDefaultChains(ctx context.Context) error {
	const q = `
		INSERT OR IGNORE INTO chain_configs
			(chain_id, family, name, evm_chain_id, is_testnet, enabled, rpc_urls_json, required_confirmations)
		VALUES (?, ?, ?, ?, ?, 0, ?, ?)
	`
	for _, spec := range chain.DefaultChains() {
		rpcJSON, err := json.Marshal(spec.DefaultRPCURLs)
		if err != nil {
			return fmt.Errorf("marshal rpc urls for %s: %w", spec.ChainID, err)
		}
		isTestnet := 0
		if spec.IsTestnet {
			isTestnet = 1
		}
		if _, err := db.ExecContext(
			ctx, q,
			spec.ChainID, string(spec.Family), spec.Name, spec.EVMChainID,
			isTestnet, string(rpcJSON), spec.RequiredConfirmations,
		); err != nil {
			return fmt.Errorf("seed chain %s: %w", spec.ChainID, err)
		}
	}
	return nil
}
