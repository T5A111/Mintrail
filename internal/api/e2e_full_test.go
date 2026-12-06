package api_test

import (
	"bytes"
	"context"
	"crypto/md5"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"math/big"
	"net/http"
	"net/http/httptest"
	"net/url"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/mintrail/mintrail/internal/api"
	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/core/auth"
	"github.com/mintrail/mintrail/internal/core/bus"
	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/core/sse"
	"github.com/mintrail/mintrail/internal/pro"
	"github.com/mintrail/mintrail/internal/storage"
	"github.com/mintrail/mintrail/internal/webhook"
)

func TestFullSoftwareE2E(t *testing.T) {
	ctx := context.Background()
	db, err := storage.Open(ctx, filepath.Join(t.TempDir(), "e2e.db"))
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer func() { _ = db.Close() }()

	eventBus := bus.New(nil)
	orderSvc := order.NewService(db, eventBus, nil)
	sseBroker := sse.NewBroker(eventBus)
	webhookDisp := webhook.NewDispatcher(db, nil)
	webhookDisp.Attach(eventBus)
	proExt := pro.New()

	srv := &api.Server{
		DB:       db,
		Orders:   orderSvc,
		SSE:      sseBroker,
		Webhooks: webhookDisp,
		Pro:      proExt,
		BaseURL:  "http://127.0.0.1",
	}
	if err := proExt.Init(ctx, pro.Deps{
		DB:           db,
		Orders:       orderSvc,
		RequireAdmin: srv.RequireAdmin,
		BaseURL:      srv.BaseURL,
	}); err != nil {
		t.Fatalf("pro init: %v", err)
	}
	_ = proExt.RegisterEvents(eventBus)

	handler := srv.Router()
	cookies := map[string]*http.Cookie{}

	doReq := func(req *http.Request) (*http.Response, []byte) {
		t.Helper()
		for _, c := range cookies {
			req.AddCookie(c)
		}
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		resp := rec.Result()
		for _, c := range resp.Cookies() {
			if c.MaxAge < 0 {
				delete(cookies, c.Name)
			} else {
				cookies[c.Name] = c
			}
		}
		data, _ := io.ReadAll(resp.Body)
		_ = resp.Body.Close()
		return resp, data
	}

	doJSON := func(method, path string, body any, headers map[string]string) (*http.Response, []byte) {
		t.Helper()
		var rdr io.Reader
		if body != nil {
			raw, _ := json.Marshal(body)
			rdr = bytes.NewReader(raw)
		}
		req := httptest.NewRequest(method, "http://127.0.0.1"+path, rdr)
		if body != nil {
			req.Header.Set("Content-Type", "application/json")
		}
		for k, v := range headers {
			req.Header.Set(k, v)
		}
		return doReq(req)
	}

	// 1. Healthz & Security headers
	resp, data := doJSON("GET", "/healthz", nil, nil)
	if resp.StatusCode != 200 || resp.Header.Get("X-Content-Type-Options") != "nosniff" {
		t.Fatalf("healthz failed: status=%d headers=%v body=%s", resp.StatusCode, resp.Header, string(data))
	}

	// 2. Setup Wizard Complete (Quick Address mode)
	resp, data = doJSON("POST", "/api/setup/complete", map[string]any{
		"admin_password": "StrongPassword123!",
		"receive_mode":   "address",
		"static_address": "0x1111111111111111111111111111111111111111",
		"brand_name":     "E2E Shop",
		"chains": []map[string]any{
			{"chain_id": "base", "enabled": true},
			{"chain_id": "bsc", "enabled": true},
		},
	}, nil)
	if resp.StatusCode != 200 {
		t.Fatalf("setup complete failed: %d %s", resp.StatusCode, string(data))
	}
	var setupRes struct {
		SetupCompleted bool   `json:"setup_completed"`
		APIKey         string `json:"api_key"`
		WebhookSecret  string `json:"webhook_secret"`
	}
	_ = json.Unmarshal(data, &setupRes)
	if !setupRes.SetupCompleted || !strings.HasPrefix(setupRes.APIKey, "mtr_") {
		t.Fatalf("unexpected setup result: %+v", setupRes)
	}

	// 3. Admin Login
	resp, data = doJSON("POST", "/admin/api/login", map[string]string{"password": "StrongPassword123!"}, nil)
	if resp.StatusCode != 200 {
		t.Fatalf("admin login failed: %d %s", resp.StatusCode, string(data))
	}

	// 4. 2FA TOTP Full Lifecycle (Setup -> Enable -> Login requires 2FA -> Login with valid TOTP -> Disable)
	resp, data = doJSON("POST", "/admin/api/2fa/setup", nil, nil)
	if resp.StatusCode != 200 {
		t.Fatalf("2fa setup failed: %d %s", resp.StatusCode, string(data))
	}
	var tfaSetup struct {
		Secret     string `json:"secret"`
		OtpauthURI string `json:"otpauth_uri"`
	}
	_ = json.Unmarshal(data, &tfaSetup)
	totpCode, err := auth.GenerateTOTPAt(tfaSetup.Secret, time.Now())
	if err != nil {
		t.Fatalf("generate totp: %v", err)
	}
	resp, data = doJSON("POST", "/admin/api/2fa/enable", map[string]string{"code": totpCode}, nil)
	if resp.StatusCode != 200 {
		t.Fatalf("2fa enable failed: %d %s", resp.StatusCode, string(data))
	}
	// Login without TOTP should return 401 + requires_2fa=true
	resp, data = doJSON("POST", "/admin/api/login", map[string]string{"password": "StrongPassword123!"}, nil)
	if resp.StatusCode != 401 || !strings.Contains(string(data), `"requires_2fa":true`) {
		t.Fatalf("expected 401 requires_2fa, got %d %s", resp.StatusCode, string(data))
	}
	// Login with valid TOTP should succeed
	resp, data = doJSON("POST", "/admin/api/login", map[string]string{"password": "StrongPassword123!", "totp_code": totpCode}, nil)
	if resp.StatusCode != 200 {
		t.Fatalf("login with 2fa failed: %d %s", resp.StatusCode, string(data))
	}
	// Disable 2FA
	resp, data = doJSON("POST", "/admin/api/2fa/disable", map[string]string{"password": "StrongPassword123!"}, nil)
	if resp.StatusCode != 200 {
		t.Fatalf("2fa disable failed: %d %s", resp.StatusCode, string(data))
	}

	// 5. Update Settings (TRON, Solana, OnRamp) & Verify Public Config
	resp, data = doJSON("PUT", "/admin/api/settings", map[string]any{
		"brand_name":      "E2E Shop Pro",
		"tron_address":    "TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7",
		"solana_address":  "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin",
		"onramp_provider": "coinbase",
		"onramp_api_key":  "cb_app_123",
	}, nil)
	if resp.StatusCode != 200 {
		t.Fatalf("update settings failed: %d %s", resp.StatusCode, string(data))
	}
	resp, data = doJSON("GET", "/api/v1/public/config", nil, nil)
	if !strings.Contains(string(data), `"base"`) || !strings.Contains(string(data), `"bsc"`) ||
		!strings.Contains(string(data), `"tron"`) || !strings.Contains(string(data), `"solana"`) {
		t.Fatalf("public config missing chains: %s", string(data))
	}

	// 6. Payment Link -> Public Checkout -> Card On-Ramp URL
	resp, data = doJSON("POST", "/admin/api/links", map[string]any{
		"slug":       "e2e-item",
		"title":      "E2E Digital Goods",
		"amount_usd": "19.99",
		"currency":   "USD",
	}, nil)
	if resp.StatusCode != 201 && resp.StatusCode != 200 {
		t.Fatalf("create link failed: %d %s", resp.StatusCode, string(data))
	}
	resp, data = doJSON("POST", "/api/v1/public/links/e2e-item/checkout", map[string]any{}, nil)
	if resp.StatusCode != 201 && resp.StatusCode != 200 {
		t.Fatalf("checkout failed: %d %s", resp.StatusCode, string(data))
	}
	var ord struct {
		ID        string `json:"id"`
		AmountUSD string `json:"amount_usd"`
		Status    string `json:"status"`
	}
	_ = json.Unmarshal(data, &ord)
	if !strings.HasPrefix(ord.ID, "ord_") || ord.Status != "pending" {
		t.Fatalf("unexpected order: %+v", ord)
	}

	resp, data = doJSON("GET", "/api/v1/public/orders/"+ord.ID+"/onramp?chain_id=base&token=USDC", nil, nil)
	if resp.StatusCode != 200 || !strings.Contains(string(data), "pay.coinbase.com") {
		t.Fatalf("onramp failed: %d %s", resp.StatusCode, string(data))
	}

	// 7. Manual Mark Paid on EXPIRED order (regression test for Bug #7!)
	_, _ = db.ExecContext(ctx, `UPDATE orders SET status = 'expired' WHERE id = ?`, ord.ID)
	resp, data = doJSON("POST", "/admin/api/orders/"+ord.ID+"/mark-paid", map[string]string{}, nil)
	if resp.StatusCode != 200 {
		t.Fatalf("manual mark paid failed: %d %s", resp.StatusCode, string(data))
	}
	var paidOrd struct {
		Status      string `json:"status"`
		PaidChainID string `json:"paid_chain_id"`
		PaidToken   string `json:"paid_token"`
		ReceivedUSD string `json:"received_usd"`
	}
	_ = json.Unmarshal(data, &paidOrd)
	if paidOrd.Status != "paid" || paidOrd.PaidChainID != "manual" || paidOrd.PaidToken != "USDC" || paidOrd.ReceivedUSD != ord.AmountUSD {
		t.Fatalf("manual mark paid corrupted fields: %+v", paidOrd)
	}

	// 8. Non-EVM (TRON) Payment + TxHash Replay Protection (regression test for Bugs #5 & #6!)
	ord2, err := orderSvc.CreateOrder(ctx, order.CreateOrderInput{Title: "TRON Order", AmountUSD: "15.00"})
	if err != nil {
		t.Fatalf("create ord2: %v", err)
	}
	reqUnits, _ := new(big.Int).SetString(ord2.AmountUnits, 10)
	if err := orderSvc.HandleIncomingNonEVMTransfer(ctx, chain.IncomingTransfer{
		ChainID:       "tron",
		TokenSymbol:   "USDT",
		ToAddress:     "TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7",
		AmountUnits:   reqUnits,
		TxHash:        "tron_tx_unique_001",
		BlockNumber:   55555,
		Confirmations: 19,
	}); err != nil {
		t.Fatalf("non-evm transfer: %v", err)
	}
	got2, _ := db.GetOrderByID(ctx, ord2.ID)
	if got2.Status != storage.OrderStatusPaid || got2.PaidChainID != "tron" || got2.PaidToken != "USDT" || got2.PaidTxHash != "tron_tx_unique_001" {
		t.Fatalf("TRON order fields wrong: %+v", got2)
	}
	// Replay same tx_hash on a new order with identical amount must be BLOCKED!
	ord3, _ := orderSvc.CreateOrder(ctx, order.CreateOrderInput{Title: "Replay Attempt", AmountUSD: "15.00"})
	_ = orderSvc.HandleIncomingNonEVMTransfer(ctx, chain.IncomingTransfer{
		ChainID:       "tron",
		TokenSymbol:   "USDT",
		ToAddress:     "TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7",
		AmountUnits:   reqUnits,
		TxHash:        "tron_tx_unique_001",
		BlockNumber:   55555,
		Confirmations: 19,
	})
	got3, _ := db.GetOrderByID(ctx, ord3.ID)
	if got3.Status == storage.OrderStatusPaid {
		t.Fatalf("SECURITY FAILURE: replayed tx_hash credited second order %s!", ord3.ID)
	}

	// 9. Order Search, Filter, Pagination & Revenue Stats
	resp, data = doJSON("GET", "/admin/api/orders?q="+ord2.ID+"&status=paid&chain=tron", nil, nil)
	if resp.StatusCode != 200 || !strings.Contains(string(data), ord2.ID) || !strings.Contains(string(data), `"today_count":2`) {
		t.Fatalf("order search/stats failed: %d %s", resp.StatusCode, string(data))
	}

	// 10. Order Webhooks Endpoint, CSV Export, DB Backup, Sweep JSON
	resp, _ = doJSON("GET", "/admin/api/orders/"+ord.ID+"/webhooks", nil, nil)
	if resp.StatusCode != 200 {
		t.Fatalf("order webhooks failed: %d", resp.StatusCode)
	}
	resp, _ = doJSON("GET", "/admin/api/orders/export.csv", nil, nil)
	if resp.StatusCode != 200 {
		t.Fatalf("export csv failed: %d", resp.StatusCode)
	}
	resp, data = doJSON("GET", "/admin/api/backup.db", nil, nil)
	if resp.StatusCode != 200 || len(data) < 4096 {
		t.Fatalf("backup db failed: %d len=%d", resp.StatusCode, len(data))
	}
	resp, _ = doJSON("GET", "/admin/api/orders/sweep-list.json", nil, nil)
	if resp.StatusCode != 200 {
		t.Fatalf("sweep list failed: %d", resp.StatusCode)
	}

	// 11. Developer REST API (Bearer Key)
	resp, data = doJSON("POST", "/api/v1/orders", map[string]any{"title": "REST Order", "amount_usd": "7.50"}, map[string]string{
		"Authorization": "Bearer " + setupRes.APIKey,
	})
	if resp.StatusCode != 201 && resp.StatusCode != 200 {
		t.Fatalf("REST API create order failed: %d %s", resp.StatusCode, string(data))
	}

	// 12. EPay Compatible /epay/mapi.php (Signed MD5)
	epayKey, _ := db.GetSetting(ctx, storage.SettingWebhookSecret)
	signStr := fmt.Sprintf("money=12.00&name=EPayItem&out_trade_no=epay_001&pid=1001&type=usdt%s", epayKey)
	sum := md5.Sum([]byte(signStr))
	epaySign := hex.EncodeToString(sum[:])
	form := url.Values{
		"pid":          {"1001"},
		"type":         {"usdt"},
		"out_trade_no": {"epay_001"},
		"name":         {"EPayItem"},
		"money":        {"12.00"},
		"sign":         {epaySign},
		"sign_type":    {"MD5"},
	}
	epayReq := httptest.NewRequest("POST", "http://127.0.0.1/epay/mapi.php", strings.NewReader(form.Encode()))
	epayReq.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	epayResp, epayBody := doReq(epayReq)
	if epayResp.StatusCode != 200 || !strings.Contains(string(epayBody), `"code":1`) {
		t.Fatalf("epay mapi failed: %d %s", epayResp.StatusCode, string(epayBody))
	}
}
