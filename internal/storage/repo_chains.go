package storage

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/mintrail/mintrail/internal/chain"
)

// ChainConfig represents persisted runtime configuration and scan checkpoint for one chain.
type ChainConfig struct {
	ChainID               string            `json:"chain_id"`
	Family                chain.ChainFamily `json:"family"`
	Name                  string            `json:"name"`
	EVMChainID            uint64            `json:"evm_chain_id"`
	IsTestnet             bool              `json:"is_testnet"`
	Enabled               bool              `json:"enabled"`
	RPCURLs               []string          `json:"rpc_urls"`
	RequiredConfirmations uint64            `json:"required_confirmations"`
	LastScannedBlock      uint64            `json:"last_scanned_block"`
	UpdatedAt             time.Time         `json:"updated_at"`
}

// ListChainConfigs returns all configured chains ordered by mainnet first, then chain_id.
func (db *DB) ListChainConfigs(ctx context.Context, enabledOnly bool) ([]ChainConfig, error) {
	q := `
		SELECT chain_id, family, name, evm_chain_id, is_testnet, enabled,
		       rpc_urls_json, required_confirmations, last_scanned_block, updated_at
		FROM chain_configs
	`
	if enabledOnly {
		q += ` WHERE enabled = 1`
	}
	q += ` ORDER BY is_testnet ASC, chain_id ASC`

	rows, err := db.QueryContext(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("list chain_configs: %w", err)
	}
	defer func() { _ = rows.Close() }()

	var out []ChainConfig
	for rows.Next() {
		cfg, err := scanChainConfig(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, cfg)
	}
	return out, rows.Err()
}

// GetChainConfig fetches a single chain config by chain_id.
func (db *DB) GetChainConfig(ctx context.Context, chainID string) (ChainConfig, error) {
	row := db.QueryRowContext(ctx, `
		SELECT chain_id, family, name, evm_chain_id, is_testnet, enabled,
		       rpc_urls_json, required_confirmations, last_scanned_block, updated_at
		FROM chain_configs WHERE chain_id = ?
	`, chainID)

	var cfg ChainConfig
	var fam, rpcJSON string
	var isTestnet, enabled int
	if err := row.Scan(
		&cfg.ChainID, &fam, &cfg.Name, &cfg.EVMChainID, &isTestnet, &enabled,
		&rpcJSON, &cfg.RequiredConfirmations, &cfg.LastScannedBlock, &cfg.UpdatedAt,
	); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return ChainConfig{}, ErrNotFound
		}
		return ChainConfig{}, fmt.Errorf("get chain_config %q: %w", chainID, err)
	}
	cfg.Family = chain.ChainFamily(fam)
	cfg.IsTestnet = isTestnet != 0
	cfg.Enabled = enabled != 0
	if err := json.Unmarshal([]byte(rpcJSON), &cfg.RPCURLs); err != nil {
		return ChainConfig{}, fmt.Errorf("unmarshal rpc_urls for %q: %w", chainID, err)
	}
	return cfg, nil
}

// UpdateChainConfig updates enabled status, custom RPC URLs, and required confirmations.
func (db *DB) UpdateChainConfig(ctx context.Context, chainID string, enabled bool, rpcURLs []string, requiredConfirmations uint64) error {
	rpcJSON, err := json.Marshal(rpcURLs)
	if err != nil {
		return fmt.Errorf("marshal rpc urls: %w", err)
	}
	en := 0
	if enabled {
		en = 1
	}
	res, err := db.ExecContext(ctx, `
		UPDATE chain_configs
		SET enabled = ?, rpc_urls_json = ?, required_confirmations = ?, updated_at = CURRENT_TIMESTAMP
		WHERE chain_id = ?
	`, en, string(rpcJSON), requiredConfirmations, chainID)
	if err != nil {
		return fmt.Errorf("update chain_config %q: %w", chainID, err)
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

// GetLastScannedBlock implements chain.CheckpointStore.
func (db *DB) GetLastScannedBlock(ctx context.Context, chainID string) (uint64, error) {
	var block uint64
	err := db.QueryRowContext(ctx, `SELECT last_scanned_block FROM chain_configs WHERE chain_id = ?`, chainID).Scan(&block)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, ErrNotFound
	}
	if err != nil {
		return 0, fmt.Errorf("get checkpoint for %q: %w", chainID, err)
	}
	return block, nil
}

// SetLastScannedBlock implements chain.CheckpointStore.
// Uses MAX(last_scanned_block, ?) so checkpoints are monotonically non-decreasing.
func (db *DB) SetLastScannedBlock(ctx context.Context, chainID string, block uint64) error {
	_, err := db.ExecContext(ctx, `
		UPDATE chain_configs
		SET last_scanned_block = MAX(last_scanned_block, ?), updated_at = CURRENT_TIMESTAMP
		WHERE chain_id = ?
	`, block, chainID)
	if err != nil {
		return fmt.Errorf("set checkpoint for %q: %w", chainID, err)
	}
	return nil
}

func scanChainConfig(rows *sql.Rows) (ChainConfig, error) {
	var cfg ChainConfig
	var fam, rpcJSON string
	var isTestnet, enabled int
	if err := rows.Scan(
		&cfg.ChainID, &fam, &cfg.Name, &cfg.EVMChainID, &isTestnet, &enabled,
		&rpcJSON, &cfg.RequiredConfirmations, &cfg.LastScannedBlock, &cfg.UpdatedAt,
	); err != nil {
		return ChainConfig{}, err
	}
	cfg.Family = chain.ChainFamily(fam)
	cfg.IsTestnet = isTestnet != 0
	cfg.Enabled = enabled != 0
	if err := json.Unmarshal([]byte(rpcJSON), &cfg.RPCURLs); err != nil {
		return ChainConfig{}, fmt.Errorf("unmarshal rpc_urls for %q: %w", cfg.ChainID, err)
	}
	return cfg, nil
}
