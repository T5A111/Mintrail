package pro

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/core/bus"
	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/storage"
)

// FeatureFlags exposes edition capabilities to the API and frontend UI.
type FeatureFlags struct {
	Edition       string `json:"edition"` // "oss" or "pro"
	HidePoweredBy bool   `json:"hide_powered_by"`
	MultiStore    bool   `json:"multi_store"`
	LicenseKeys   bool   `json:"license_keys"`
	PDFReceipts   bool   `json:"pdf_receipts"`
	Subscriptions bool   `json:"subscriptions"`
}

// Deps supplies core services to the Pro extension during bootstrap without
// creating circular imports or leaking Pro logic into MIT core packages.
type Deps struct {
	DB           *storage.DB
	Orders       *order.Service
	BaseURL      string
	RequireAdmin func(http.Handler) http.Handler
	Logger       *slog.Logger
}

// Extension is the Open-Core boundary implemented differently under
// `//go:build !pro` (MIT OSS) and `//go:build pro` (Commercial Pro).
type Extension interface {
	Init(ctx context.Context, deps Deps) error
	Flags() FeatureFlags
	RegisterEvents(b *bus.Bus) error
	RegisterRoutes(r chi.Router)
	ExtraWatchers() []chain.ChainWatcher
}
