-- Mintrail initial schema (SQLite WAL mode)
-- All monetary/token amounts are stored as exact base-10 integer strings in smallest units
-- (e.g. USDC/USDT 6 decimals: $12.50 -> "12500000") and processed with math/big in Go.

CREATE TABLE IF NOT EXISTS settings (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chain_configs (
    chain_id               TEXT PRIMARY KEY,
    family                 TEXT NOT NULL,
    name                   TEXT NOT NULL,
    evm_chain_id           INTEGER NOT NULL DEFAULT 0,
    is_testnet             INTEGER NOT NULL DEFAULT 0,
    enabled                INTEGER NOT NULL DEFAULT 0,
    rpc_urls_json          TEXT NOT NULL,
    required_confirmations INTEGER NOT NULL DEFAULT 2,
    last_scanned_block     INTEGER NOT NULL DEFAULT 0,
    updated_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payment_links (
    id             TEXT PRIMARY KEY,
    slug           TEXT NOT NULL UNIQUE,
    title          TEXT NOT NULL,
    description    TEXT NOT NULL DEFAULT '',
    amount_units   TEXT NOT NULL,
    redirect_url   TEXT NOT NULL DEFAULT '',
    active         INTEGER NOT NULL DEFAULT 1,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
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

CREATE INDEX IF NOT EXISTS idx_orders_status_expires ON orders(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_orders_receive_address ON orders(receive_address);

CREATE TABLE IF NOT EXISTS webhook_deliveries (
    id              TEXT PRIMARY KEY,
    order_id        TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    event_type      TEXT NOT NULL,
    target_url      TEXT NOT NULL,
    payload_json    TEXT NOT NULL,
    status          TEXT NOT NULL,
    attempt_count   INTEGER NOT NULL DEFAULT 0,
    max_attempts    INTEGER NOT NULL DEFAULT 6,
    next_retry_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_http_code  INTEGER NOT NULL DEFAULT 0,
    last_error      TEXT NOT NULL DEFAULT '',
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_webhook_pending ON webhook_deliveries(status, next_retry_at);
