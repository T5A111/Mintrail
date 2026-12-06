package config

import (
	"os"
)

// Config holds minimal bootstrap settings only.
// All runtime merchant settings (xPub, admin password, chains, branding, webhooks)
// are stored in SQLite via the Setup Wizard.
type Config struct {
	ListenAddr       string
	DBPath           string
	BaseURL          string
	ShowLanding      bool
	ProCheckoutURL   string
	VendorProSlug    string
	VendorPrivKeyHex string
}

// Load reads optional environment overrides with zero-config defaults.
func Load() Config {
	return Config{
		ListenAddr:       getEnv("MINTRAIL_ADDR", ":8080"),
		DBPath:           getEnv("MINTRAIL_DB", "./data/mintrail.db"),
		BaseURL:          getEnv("MINTRAIL_BASE_URL", "http://localhost:8080"),
		ShowLanding:      os.Getenv("MINTRAIL_SHOW_LANDING") == "true",
		ProCheckoutURL:   os.Getenv("MINTRAIL_PRO_CHECKOUT_URL"),
		VendorProSlug:    os.Getenv("MINTRAIL_VENDOR_PRO_SLUG"),
		VendorPrivKeyHex: os.Getenv("MINTRAIL_VENDOR_PRIV_KEY"),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
