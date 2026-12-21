//go:build !pro

package pro

import (
	"context"

	"github.com/go-chi/chi/v5"
	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/core/bus"
)

type ossExtension struct{}

// New returns the MIT open-source no-op extension.
func New() Extension {
	return &ossExtension{}
}

func (o *ossExtension) Init(_ context.Context, _ Deps) error { return nil }

func (o *ossExtension) Flags() FeatureFlags {
	return FeatureFlags{
		Edition:       "oss",
		HidePoweredBy: false,
		MultiStore:    false,
		LicenseKeys:   false,
		PDFReceipts:   false,
		Subscriptions: false,
	}
}

func (o *ossExtension) RegisterEvents(_ *bus.Bus) error     { return nil }
func (o *ossExtension) RegisterRoutes(_ chi.Router)         {}
func (o *ossExtension) ExtraWatchers() []chain.ChainWatcher { return nil }
