package api_test

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/mintrail/mintrail/internal/api"
	"github.com/mintrail/mintrail/internal/pro"
	"github.com/mintrail/mintrail/internal/storage"
)

func TestSEORoutesAndHTMLInjection(t *testing.T) {
	ctx := context.Background()
	db, err := storage.Open(ctx, ":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()

	webFS := fstest.MapFS{
		"index.html": {
			Data: []byte(`<!doctype html><html><head><title>Mintrail — Self-Hosted Stablecoin Payments</title><meta property="og:title" content="Mintrail — Self-Hosted Stablecoin Payments" /><meta property="og:image" content="/logo.png" /></head><body><div id="root"></div></body></html>`),
		},
	}

	srv := &api.Server{
		DB:          db,
		Pro:         pro.New(),
		BaseURL:     "https://mintrail.app",
		ShowLanding: true,
		WebFS:       webFS,
	}
	h := srv.Router()

	// 1. /robots.txt
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/robots.txt", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("robots.txt status = %d", rec.Code)
	}
	robots := rec.Body.String()
	for _, want := range []string{"OAI-SearchBot", "PerplexityBot", "Google-Extended", "ClaudeBot", "Disallow: /admin", "Disallow: /pay/", "Sitemap: https://mintrail.app/sitemap.xml"} {
		if !strings.Contains(robots, want) {
			t.Errorf("robots.txt missing %q", want)
		}
	}

	// 2. /sitemap.xml
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/sitemap.xml", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("sitemap.xml status = %d", rec.Code)
	}
	sm := rec.Body.String()
	for _, want := range []string{"https://mintrail.app/", "https://mintrail.app/vs/btcpay-server", "https://mintrail.app/guides/self-hosted-usdc-payment-gateway"} {
		if !strings.Contains(sm, want) {
			t.Errorf("sitemap.xml missing %q", want)
		}
	}

	// 3. /vs/btcpay-server full HTML + TechArticle JSON-LD
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/vs/btcpay-server", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("/vs/btcpay-server status = %d", rec.Code)
	}
	body := rec.Body.String()
	for _, want := range []string{`<link rel="canonical" href="https://mintrail.app/vs/btcpay-server"`, `"@type":"TechArticle"`, "BTCPay Server"} {
		if !strings.Contains(body, want) {
			t.Errorf("/vs/btcpay-server HTML missing %q", want)
		}
	}

	// 4. Unknown /vs/slug returns 404 (no soft-404)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/vs/does-not-exist", nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("unknown /vs/ slug status = %d, want 404", rec.Code)
	}

	// 5. /setup returns noindex
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/setup", nil))
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "noindex, nofollow") {
		t.Fatalf("/setup expected 200 with noindex, got %d", rec.Code)
	}
}
