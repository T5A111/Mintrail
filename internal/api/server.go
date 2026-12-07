package api

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/mintrail/mintrail/internal/core/auth"
	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/core/sse"
	"github.com/mintrail/mintrail/internal/notifier"
	"github.com/mintrail/mintrail/internal/pro"
	"github.com/mintrail/mintrail/internal/storage"
	"github.com/mintrail/mintrail/internal/updater"
	"github.com/mintrail/mintrail/internal/version"
	"github.com/mintrail/mintrail/internal/webhook"
)

// Server wires HTTP routes for Setup Wizard, Public Checkout, Developer API, and Admin API.
type Server struct {
	DB             *storage.DB
	Orders         *order.Service
	SSE            *sse.Broker
	Webhooks       *webhook.Dispatcher
	Notifier       *notifier.Notifier
	Pro            pro.Extension
	Updater        *updater.Checker
	BaseURL        string
	ShowLanding    bool
	ProCheckoutURL string
	VendorProSlug  string
	WebFS          fs.FS
	ReloadWatchers func(ctx context.Context) error
	Logger         *slog.Logger
}

// Router builds the complete chi.Router with CORS, Setup Guard, Auth, and SPA fallback.
func (s *Server) Router() http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Recoverer)
	r.Use(s.securityHeadersMiddleware)
	r.Use(s.corsMiddleware)

	r.Get("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{
			"status":  "ok",
			"version": version.Version,
			"edition": s.Pro.Flags().Edition,
		})
	})

	// AI-friendly integration specification for Cursor / Claude / Antigravity
	r.Get("/llms.txt", s.handleLLMsTxt)

	// Setup Wizard API (accessible prior to initialization)
	r.Route("/api/setup", func(sr chi.Router) {
		sr.Get("/status", s.handleSetupStatus)
		sr.Post("/validate-xpub", s.handleValidateXPub)
		sr.Post("/complete", s.handleSetupComplete)
	})

	loginLimiter := NewRateLimiter(5, 5)
	checkoutLimiter := NewRateLimiter(12, 12)

	// EPay / 彩虹易支付 / EPUSDT drop-in compatible checkout endpoints (rate-limited)
	r.With(checkoutLimiter.Middleware).HandleFunc("/epay/submit.php", s.handleEPaySubmit)
	r.With(checkoutLimiter.Middleware).HandleFunc("/epay/mapi.php", s.handleEPaySubmit)

	// Public Checkout & Payment Links API
	r.Route("/api/v1/public", func(pr chi.Router) {
		pr.Get("/config", s.handlePublicConfig)
		pr.Get("/links/{slug}", s.handlePublicGetLink)
		pr.With(checkoutLimiter.Middleware).Post("/links/{slug}/checkout", s.handlePublicLinkCheckout)
		pr.Get("/orders/{id}", s.handlePublicGetOrder)
		pr.Get("/orders/{id}/events", s.handleOrderSSE)
		pr.Get("/orders/{id}/onramp", s.handlePublicOrderOnRamp)
		pr.Post("/orders/{id}/renewal-email", s.handlePublicSaveRenewalEmail)
		pr.With(checkoutLimiter.Middleware).Post("/orders/{id}/verify-tx", s.handlePublicVerifyTx)
	})

	// Developer REST API (Bearer API Key authenticated)
	r.Route("/api/v1", func(dr chi.Router) {
		dr.Use(s.requireAPIKey)
		dr.Post("/orders", s.handleAPICreateOrder)
		dr.Get("/orders/{id}", s.handleAPIGetOrder)
	})

	// Admin API
	r.Route("/admin/api", func(ar chi.Router) {
		ar.With(loginLimiter.Middleware).Post("/login", s.handleAdminLogin)
		ar.Post("/logout", s.handleAdminLogout)

		ar.Group(func(authR chi.Router) {
			authR.Use(s.requireAdmin)
			authR.Get("/me", s.handleAdminMe)
			authR.Get("/orders", s.handleAdminListOrders)
			authR.Post("/orders/{id}/mark-paid", s.handleAdminMarkOrderPaid)
			authR.Get("/orders/{id}/webhooks", s.handleAdminOrderWebhooks)
			authR.Get("/orders/export.csv", s.handleAdminExportOrdersCSV)
			authR.Get("/orders/sweep-list.json", s.handleAdminExportSweepList)
			authR.Get("/backup.db", s.handleAdminBackupDB)
			authR.Get("/links", s.handleAdminListLinks)
			authR.Post("/links", s.handleAdminCreateLink)
			authR.Put("/links/{id}", s.handleAdminUpdateLink)
			authR.Delete("/links/{id}", s.handleAdminDeleteLink)
			authR.Get("/chains", s.handleAdminListChains)
			authR.Put("/chains/{chainID}", s.handleAdminUpdateChain)
			authR.Get("/settings", s.handleAdminGetSettings)
			authR.Put("/settings", s.handleAdminUpdateSettings)
			authR.Post("/settings/test-smtp", s.handleAdminTestSMTP)
			authR.Put("/settings/xpub", s.handleAdminUpdateXPub)
			authR.Put("/settings/static-address", s.handleAdminUpdateStaticAddress)
			authR.Put("/settings/password", s.handleAdminUpdatePassword)
			authR.Post("/settings/rotate-api-key", s.handleAdminRotateAPIKey)
			authR.Post("/webhooks/test", s.handleAdminTestWebhook)
			authR.Get("/webhooks/deliveries", s.handleAdminListWebhookDeliveries)
			authR.Post("/webhooks/{id}/retry", s.handleAdminRetryWebhook)
			authR.Post("/notifications/test", s.handleAdminTestNotification)
			authR.Get("/rpc/health", s.handleAdminRPCHealth)
			authR.Get("/update-check", s.handleAdminUpdateCheck)
			authR.Get("/2fa/status", s.handleAdmin2FAStatus)
			authR.Post("/2fa/setup", s.handleAdmin2FASetup)
			authR.Post("/2fa/enable", s.handleAdmin2FAEnable)
			authR.Post("/2fa/disable", s.handleAdmin2FADisable)
		})
	})

	// Mount Pro extension routes (no-op in OSS builds)
	s.Pro.RegisterRoutes(r)

	// Embedded SPA static files + Setup Guard redirect for browser routes
	if s.WebFS != nil {
		r.NotFound(s.handleSPA)
	}

	return r
}

func (s *Server) handleSPA(w http.ResponseWriter, r *http.Request) {
	path := r.URL.Path

	// In self-hosted deployments (ShowLanding=false), root "/" routes directly
	// to /setup (if uninitialized) or /admin so buyers' customers never see
	// Mintrail's own marketing website. Marketing site remains viewable at /landing.
	if path == "/" && !s.ShowLanding {
		if done, err := s.DB.IsSetupCompleted(r.Context()); err == nil && done {
			http.Redirect(w, r, "/admin", http.StatusFound)
		} else {
			http.Redirect(w, r, "/setup", http.StatusFound)
		}
		return
	}

	// Setup Guard: if not initialized, redirect admin browser routes to /setup.
	if strings.HasPrefix(path, "/admin") {
		if done, err := s.DB.IsSetupCompleted(r.Context()); err == nil && !done {
			http.Redirect(w, r, "/setup", http.StatusFound)
			return
		}
	}

	// Serve static file if it exists in embedded web/dist.
	cleanPath := strings.TrimPrefix(path, "/")
	if cleanPath != "" {
		if f, err := s.WebFS.Open(cleanPath); err == nil {
			_ = f.Close()
			http.FileServer(http.FS(s.WebFS)).ServeHTTP(w, r)
			return
		}
	}

	// Fallback to SPA index.html for client-side routing (/setup, /p/{slug}, /checkout/{id}, /admin).
	indexBytes, err := fs.ReadFile(s.WebFS, "index.html")
	if err != nil {
		http.Error(w, "frontend bundle not found", http.StatusNotFound)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(indexBytes)
}

func (s *Server) securityHeadersMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		// Protect Admin & Setup against clickjacking while keeping /checkout & /p/ embeddable for embed.js
		if strings.HasPrefix(r.URL.Path, "/admin") || strings.HasPrefix(r.URL.Path, "/setup") {
			w.Header().Set("X-Frame-Options", "SAMEORIGIN")
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) corsMiddleware(next http.Handler) http.Handler {
	allowedOrigin := strings.TrimRight(strings.TrimSpace(s.BaseURL), "/")
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := strings.TrimRight(r.Header.Get("Origin"), "/")
		if origin != "" {
			isAdminOrSetup := strings.HasPrefix(r.URL.Path, "/admin/") || strings.HasPrefix(r.URL.Path, "/api/setup/")
			if isAdminOrSetup {
				// Strictly restrict credentialed CORS on admin/setup endpoints to same-origin BaseURL only.
				if allowedOrigin != "" && strings.EqualFold(origin, allowedOrigin) {
					w.Header().Set("Access-Control-Allow-Origin", origin)
					w.Header().Set("Access-Control-Allow-Credentials", "true")
					w.Header().Set("Vary", "Origin")
					w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
					w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
				}
			} else {
				// Public checkout & developer REST APIs do not rely on browser cookies.
				w.Header().Set("Access-Control-Allow-Origin", "*")
				w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
				w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			}
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// RequireAdmin is the admin session cookie middleware, also exposed to Pro routes.
func (s *Server) RequireAdmin(next http.Handler) http.Handler {
	return s.requireAdmin(next)
}

func (s *Server) requireAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		cookie, err := r.Cookie(auth.SessionCookieName)
		if err != nil || cookie.Value == "" {
			writeError(w, http.StatusUnauthorized, "admin authentication required")
			return
		}
		secret, err := s.DB.GetSetting(r.Context(), storage.SettingSessionSecret)
		if err != nil || !auth.VerifySessionToken(secret, cookie.Value, time.Now()) {
			writeError(w, http.StatusUnauthorized, "invalid or expired session")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) requireAPIKey(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		header := strings.TrimSpace(r.Header.Get("Authorization"))
		if !strings.HasPrefix(header, "Bearer ") {
			writeError(w, http.StatusUnauthorized, "missing Bearer API key")
			return
		}
		plain := strings.TrimSpace(strings.TrimPrefix(header, "Bearer "))
		storedHash, err := s.DB.GetSetting(r.Context(), storage.SettingAPIKeyHash)
		if err != nil || !auth.VerifyAPIKey(storedHash, plain) {
			writeError(w, http.StatusUnauthorized, "invalid API key")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) isHTTPS(r *http.Request) bool {
	if r.TLS != nil {
		return true
	}
	if strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https") {
		return true
	}
	return strings.HasPrefix(strings.ToLower(s.BaseURL), "https://")
}

func decodeJSON(r *http.Request, dst any) error {
	dec := json.NewDecoder(http.MaxBytesReader(nil, r.Body, 1<<20))
	if err := dec.Decode(dst); err != nil {
		return err
	}
	return nil
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, code int, msg string) {
	writeJSON(w, code, map[string]string{"error": msg})
}

func mapStorageError(w http.ResponseWriter, err error) {
	if errors.Is(err, storage.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not found")
		return
	}
	writeError(w, http.StatusInternalServerError, err.Error())
}
