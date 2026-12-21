package api

import (
	"context"
	"crypto/md5"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"sort"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/mintrail/mintrail/internal/core/bus"
	"github.com/mintrail/mintrail/internal/core/fx"
	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/netutil"
	"github.com/mintrail/mintrail/internal/storage"
)

// verifyEPayMD5 computes the standard EPay/彩虹易支付 MD5 signature:
// sort non-empty params (excluding sign & sign_type) alphabetically, join as k=v&, append secretKey, MD5 hex.
func computeEPayMD5(params map[string]string, secretKey string) string {
	keys := make([]string, 0, len(params))
	for k, v := range params {
		if k == "sign" || k == "sign_type" || strings.TrimSpace(v) == "" {
			continue
		}
		keys = append(keys, k)
	}
	sort.Strings(keys)
	var sb strings.Builder
	for i, k := range keys {
		if i > 0 {
			sb.WriteByte('&')
		}
		sb.WriteString(k)
		sb.WriteByte('=')
		sb.WriteString(params[k])
	}
	sb.WriteString(secretKey)
	sum := md5.Sum([]byte(sb.String()))
	return hex.EncodeToString(sum[:])
}

// handleEPaySubmit provides drop-in compatibility for EPay / 彩虹易支付 / 獨角數卡 / V2Board / OneAPI.
// Merchants configure their EPay gateway URL as https://pay.yourdomain.com/epay/submit.php,
// Merchant ID (pid) as any value (e.g. "mintrail"), and Merchant Key as their Mintrail Webhook Secret.
func (s *Server) handleEPaySubmit(w http.ResponseWriter, r *http.Request) {
	if err := r.ParseForm(); err != nil {
		writeError(w, http.StatusBadRequest, "invalid form parameters")
		return
	}
	params := make(map[string]string, len(r.Form))
	for k, vals := range r.Form {
		if len(vals) > 0 {
			params[k] = vals[0]
		}
	}

	// Resolve optional Multi-Store context via URL /epay/{storeSlug}/... or matching pid == store.slug.
	urlStoreSlug := strings.ToLower(strings.TrimSpace(chi.URLParam(r, "storeSlug")))
	lookupSlug := urlStoreSlug
	if lookupSlug == "" {
		lookupSlug = strings.ToLower(strings.TrimSpace(params["pid"]))
	}

	var storeID, storeSlug, storeSecret string
	if lookupSlug != "" && s.DB != nil {
		err := s.DB.QueryRowContext(r.Context(), `
			SELECT id, slug, epay_secret FROM pro_stores WHERE slug = ?
		`, lookupSlug).Scan(&storeID, &storeSlug, &storeSecret)
		if err != nil && urlStoreSlug != "" {
			writeError(w, http.StatusNotFound, "store not found")
			return
		}
	}

	secret := strings.TrimSpace(storeSecret)
	if secret == "" {
		secret, _ = s.DB.GetSettingOrDefault(r.Context(), storage.SettingWebhookSecret, "")
	}
	if secret == "" {
		writeError(w, http.StatusServiceUnavailable, "Mintrail setup not completed")
		return
	}

	givenSign := strings.ToLower(strings.TrimSpace(params["sign"]))
	expectedSign := computeEPayMD5(params, secret)
	if givenSign == "" || subtle.ConstantTimeCompare([]byte(givenSign), []byte(expectedSign)) != 1 {
		writeError(w, http.StatusUnauthorized, "invalid EPay MD5 signature")
		return
	}

	money := strings.TrimSpace(params["money"])
	if money == "" {
		writeError(w, http.StatusBadRequest, "missing money parameter")
		return
	}
	// Default EPay currency is CNY unless overridden via `currency` param (e.g. USD/TWD/JPY).
	currency := strings.ToUpper(strings.TrimSpace(params["currency"]))
	if currency == "" {
		currency = "CNY"
	}
	usdUnits, err := fx.ConvertToUSDUnits(r.Context(), money, currency)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	title := strings.TrimSpace(params["name"])
	if title == "" {
		title = "EPay Order"
	}
	metaMap := map[string]string{
		"epay_pid":          params["pid"],
		"epay_out_trade_no": params["out_trade_no"],
		"epay_notify_url":   params["notify_url"],
		"epay_money":        money,
		"epay_currency":     currency,
		"epay_type":         params["type"],
		"epay_name":         title,
	}
	if storeID != "" {
		metaMap["store_id"] = storeID
		metaMap["store_slug"] = storeSlug
	}
	metaBytes, _ := json.Marshal(metaMap)

	zeroDiscount := 0.0
	created, err := s.Orders.CreateOrder(r.Context(), order.CreateOrderInput{
		ExternalID:          params["out_trade_no"],
		Title:               title,
		AmountUnits:         usdUnits.String(),
		FiatAmount:          money,
		FiatCurrency:        currency,
		USDCDiscountPercent: &zeroDiscount,
		MetadataJSON:        string(metaBytes),
		RedirectURL:         params["return_url"],
	})
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	checkoutURL := fmt.Sprintf("%s/checkout/%s", strings.TrimRight(s.BaseURL, "/"), created.ID)
	if strings.HasSuffix(r.URL.Path, "mapi.php") {
		writeJSON(w, http.StatusOK, map[string]any{
			"code":     1,
			"msg":      "success",
			"trade_no": created.ID,
			"payurl":   checkoutURL,
		})
		return
	}
	http.Redirect(w, r, checkoutURL, http.StatusFound)
}

// AttachEPayCallbacks subscribes to OnOrderPaid and delivers standard EPay GET callbacks
// for orders created through /epay/submit.php or /epay/mapi.php.
func AttachEPayCallbacks(b *bus.Bus, db *storage.DB) {
	if b == nil || db == nil {
		return
	}
	client := netutil.NewSafeHTTPClient(8 * time.Second)
	b.OnOrderPaid(func(ctx context.Context, ev bus.Event) {
		if strings.TrimSpace(ev.Payload.MetadataJSON) == "" {
			return
		}
		var meta struct {
			PID        string `json:"epay_pid"`
			OutTradeNo string `json:"epay_out_trade_no"`
			NotifyURL  string `json:"epay_notify_url"`
			Money      string `json:"epay_money"`
			Type       string `json:"epay_type"`
			Name       string `json:"epay_name"`
			StoreID    string `json:"store_id"`
		}
		if json.Unmarshal([]byte(ev.Payload.MetadataJSON), &meta) != nil || strings.TrimSpace(meta.NotifyURL) == "" {
			return
		}
		var secret string
		if strings.TrimSpace(meta.StoreID) != "" {
			_ = db.QueryRowContext(ctx, `SELECT epay_secret FROM pro_stores WHERE id = ?`, strings.TrimSpace(meta.StoreID)).Scan(&secret)
			secret = strings.TrimSpace(secret)
		}
		if secret == "" {
			secret, _ = db.GetSettingOrDefault(ctx, storage.SettingWebhookSecret, "")
		}
		if secret == "" {
			return
		}
		payType := meta.Type
		if payType == "" {
			payType = "usdt"
		}
		cbParams := map[string]string{
			"pid":          meta.PID,
			"trade_no":     ev.Payload.OrderID,
			"out_trade_no": meta.OutTradeNo,
			"type":         payType,
			"name":         meta.Name,
			"money":        meta.Money,
			"trade_status": "TRADE_SUCCESS",
		}
		cbParams["sign"] = computeEPayMD5(cbParams, secret)
		cbParams["sign_type"] = "MD5"

		u, err := url.Parse(meta.NotifyURL)
		if err != nil {
			return
		}
		q := u.Query()
		for k, v := range cbParams {
			q.Set(k, v)
		}
		u.RawQuery = q.Encode()

		req, err := http.NewRequestWithContext(ctx, http.MethodGet, u.String(), nil)
		if err != nil {
			return
		}
		if resp, err := client.Do(req); err == nil {
			_ = resp.Body.Close()
		}
	})
}
