package api_test

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"github.com/mintrail/mintrail/internal/api"
	"github.com/mintrail/mintrail/internal/core/bus"
	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/core/sse"
	"github.com/mintrail/mintrail/internal/pro"
	"github.com/mintrail/mintrail/internal/storage"
)

const testXPub = "xpub661MyMwAqRbcFtXgS5sYJABqqG9YLmC4Q1Rdap9gSE8NqtwybGhePY2gZ29ESFjqJoCu1Rupje8YtGqsefD265TMg7usUDFdp6W1EGMcet8"

func TestSetupPaymentLinkAndOrderAPIFlow(t *testing.T) {
	ctx := context.Background()
	db, err := storage.Open(ctx, filepath.Join(t.TempDir(), "api.db"))
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer func() { _ = db.Close() }()

	eventBus := bus.New(nil)
	srv := &api.Server{
		DB:      db,
		Orders:  order.NewService(db, eventBus, nil),
		SSE:     sse.NewBroker(eventBus),
		Pro:     pro.New(),
		BaseURL: "http://localhost:8080",
	}
	handler := srv.Router()

	// 1. Complete Setup Wizard
	setupBody := map[string]any{
		"admin_password": "supersecurepassword",
		"xpub":           testXPub,
		"brand_name":     "Acme SaaS",
		"chains": []map[string]any{
			{"chain_id": "base", "enabled": true},
		},
	}
	rec := doJSON(t, handler, http.MethodPost, "/api/setup/complete", setupBody, nil, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("setup complete expected 200, got %d: %s", rec.Code, rec.Body.String())
	}
	var setupResp struct {
		SetupCompleted bool   `json:"setup_completed"`
		APIKey         string `json:"api_key"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &setupResp)
	if !setupResp.SetupCompleted || setupResp.APIKey == "" {
		t.Fatalf("unexpected setup response: %+v", setupResp)
	}
	cookies := rec.Result().Cookies()

	// 2. Create a Payment Link as Admin
	linkBody := map[string]any{
		"slug":         "pro-plan",
		"title":        "Pro Plan",
		"amount_usd":   "29.00",
		"redirect_url": "https://acme.test/thanks",
	}
	rec = doJSON(t, handler, http.MethodPost, "/admin/api/links", linkBody, cookies, "")
	if rec.Code != http.StatusCreated {
		t.Fatalf("create link expected 201, got %d: %s", rec.Code, rec.Body.String())
	}

	// 3. Public buyer initiates checkout from Payment Link
	rec = doJSON(t, handler, http.MethodPost, "/api/v1/public/links/pro-plan/checkout", nil, nil, "")
	if rec.Code != http.StatusCreated {
		t.Fatalf("public link checkout expected 201, got %d: %s", rec.Code, rec.Body.String())
	}
	var linkOrder map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &linkOrder)
	if linkOrder["amount_usd"] != "29.00" || linkOrder["receive_address"] == "" {
		t.Fatalf("unexpected link checkout order: %+v", linkOrder)
	}

	// 4. Developer creates order via Bearer API Key
	devOrderBody := map[string]any{
		"external_id": "sub_42",
		"title":       "API Credits",
		"amount_usd":  "15.50",
	}
	rec = doJSON(t, handler, http.MethodPost, "/api/v1/orders", devOrderBody, nil, setupResp.APIKey)
	if rec.Code != http.StatusCreated {
		t.Fatalf("developer create order expected 201, got %d: %s", rec.Code, rec.Body.String())
	}
	var devOrder map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &devOrder)
	if devOrder["amount_usd"] != "15.50" || devOrder["receive_address"] == linkOrder["receive_address"] {
		t.Fatalf("expected unique derived address and 15.50 amount, got %+v", devOrder)
	}
}

func doJSON(t *testing.T, h http.Handler, method, path string, body any, cookies []*http.Cookie, bearer string) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			t.Fatalf("encode body: %v", err)
		}
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	for _, c := range cookies {
		req.AddCookie(c)
	}
	if bearer != "" {
		req.Header.Set("Authorization", "Bearer "+bearer)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}
