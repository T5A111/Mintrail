package storage_test

import (
	"context"
	"path/filepath"
	"testing"

	"github.com/mintrail/mintrail/internal/storage"
)

func TestOpenWALAndMigrations(t *testing.T) {
	ctx := context.Background()
	dbPath := filepath.Join(t.TempDir(), "mintrail_test.db")

	db, err := storage.Open(ctx, dbPath)
	if err != nil {
		t.Fatalf("Open failed: %v", err)
	}
	defer func() { _ = db.Close() }()

	var mode string
	if err := db.QueryRowContext(ctx, "PRAGMA journal_mode;").Scan(&mode); err != nil {
		t.Fatalf("query journal_mode: %v", err)
	}
	if mode != "wal" {
		t.Fatalf("expected WAL journal_mode, got %q", mode)
	}

	var chainCount int
	if err := db.QueryRowContext(ctx, "SELECT COUNT(*) FROM chain_configs;").Scan(&chainCount); err != nil {
		t.Fatalf("count chain_configs: %v", err)
	}
	if chainCount < 6 {
		t.Fatalf("expected at least 6 seeded EVM chains, got %d", chainCount)
	}
}
