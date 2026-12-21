package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/mintrail/mintrail/internal/core/amount"
	"github.com/mintrail/mintrail/internal/core/crypto"
	"github.com/mintrail/mintrail/internal/core/fx"
	"github.com/mintrail/mintrail/internal/provider"
	"github.com/mintrail/mintrail/internal/storage"
)

type providerFieldSchema struct {
	Key         string `json:"key"`
	Label       string `json:"label"`
	Secret      bool   `json:"secret"`
	Multiline   bool   `json:"multiline,omitempty"`
	Placeholder string `json:"placeholder,omitempty"`
	Options     []string `json:"options,omitempty"`
}

type providerMeta struct {
	ID          string                `json:"id"`
	Name        string                `json:"name"`
	Region      string                `json:"region"`
	Description string                `json:"description"`
	Fields      []providerFieldSchema `json:"fields"`
}

var allProviderSchemas = []providerMeta{
	{
		ID:          "wechat",
		Name:        "微信支付 WeChat Pay (API v3 Native)",
		Region:      "CN",
		Description: "官方 API v3 Native 掃碼支付，頁內直接渲染二維碼並自動解密回調。",
		Fields: []providerFieldSchema{
			{Key: "app_id", Label: "AppID", Placeholder: "wx..."},
			{Key: "mch_id", Label: "商戶號 (MchID)", Placeholder: "1600000000"},
			{Key: "cert_serial_no", Label: "商戶憑證序號 (Serial No)", Placeholder: "444F48..."},
			{Key: "apiv3_key", Label: "API v3 密鑰 (32 bytes)", Secret: true},
			{Key: "private_key_pem", Label: "商戶 API 私鑰 (PEM)", Secret: true, Multiline: true, Placeholder: "-----BEGIN PRIVATE KEY-----"},
			{Key: "platform_public_key_pem", Label: "微信支付平台公鑰 (PEM，選填強化驗簽)", Secret: true, Multiline: true, Placeholder: "-----BEGIN PUBLIC KEY-----"},
		},
	},
	{
		ID:          "alipay",
		Name:        "支付寶 Alipay (Open Platform RSA2)",
		Region:      "CN",
		Description: "支援當面付掃碼 (precreate) 與電腦網站支付 (page_pay)，RSA2 驗簽。",
		Fields: []providerFieldSchema{
			{Key: "app_id", Label: "AppID", Placeholder: "202100..."},
			{Key: "product_mode", Label: "產品模式", Options: []string{"precreate", "page_pay"}},
			{Key: "app_private_key", Label: "應用私鑰 (RSA2 PEM)", Secret: true, Multiline: true},
			{Key: "alipay_public_key", Label: "支付寶公鑰 (PEM)", Secret: true, Multiline: true},
		},
	},
	{
		ID:          "linepay",
		Name:        "LINE Pay 官方直連 (Online API v3)",
		Region:      "TW",
		Description: "台灣 / 日本 / 泰國官方直連，HMAC-SHA256 簽章與自動 Confirm 請款。",
		Fields: []providerFieldSchema{
			{Key: "channel_id", Label: "Channel ID", Placeholder: "165..."},
			{Key: "channel_secret", Label: "Channel Secret", Secret: true},
			{Key: "currency", Label: "結算幣別", Options: []string{"TWD", "JPY", "THB", "USD"}},
		},
	},
	{
		ID:          "ecpay",
		Name:        "綠界科技 ECPay (台灣聚合)",
		Region:      "TW",
		Description: "預設支援信用卡與 LINE Pay，SHA-256 CheckMacValue 回調驗簽。",
		Fields: []providerFieldSchema{
			{Key: "merchant_id", Label: "特店編號 (MerchantID)", Placeholder: "3002607"},
			{Key: "hash_key", Label: "HashKey", Secret: true},
			{Key: "hash_iv", Label: "HashIV", Secret: true},
			{Key: "choose_payment", Label: "預設付款方式", Options: []string{"ALL", "Credit", "LINEPay"}},
		},
	},
	{
		ID:          "newebpay",
		Name:        "藍新金流 NewebPay (台灣聚合)",
		Region:      "TW",
		Description: "預設開啟信用卡與 LINE Pay，AES-256-CBC TradeInfo + SHA-256 驗簽。",
		Fields: []providerFieldSchema{
			{Key: "merchant_id", Label: "商店代號 (MerchantID)", Placeholder: "MS12345678"},
			{Key: "hash_key", Label: "HashKey (32 bytes)", Secret: true},
			{Key: "hash_iv", Label: "HashIV (16 bytes)", Secret: true},
		},
	},
	{
		ID:          "stripe",
		Name:        "Stripe (Apple Pay / 信用卡)",
		Region:      "GLOBAL",
		Description: "全球信用卡、Apple Pay / Google Pay 託管結帳與 Webhook 簽章驗證。",
		Fields: []providerFieldSchema{
			{Key: "secret_key", Label: "Secret Key (sk_live_ / sk_test_)", Secret: true},
			{Key: "webhook_secret", Label: "Webhook Signing Secret (whsec_)", Secret: true},
		},
	},
	{
		ID:          "polar",
		Name:        "Polar.sh (Merchant of Record)",
		Region:      "GLOBAL",
		Description: "開發者與 SaaS 專用全球收款通道，支援標準 Webhook 驗證。",
		Fields: []providerFieldSchema{
			{Key: "access_token", Label: "Access Token", Secret: true},
			{Key: "product_id", Label: "Product ID (optional)", Placeholder: "prod_..."},
			{Key: "webhook_secret", Label: "Webhook Secret", Secret: true},
		},
	},
	{
		ID:          "creem",
		Name:        "Creem (Global SaaS Payments)",
		Region:      "GLOBAL",
		Description: "支援全球信用卡與訂閱結帳，HMAC-SHA256 Webhook 驗簽。",
		Fields: []providerFieldSchema{
			{Key: "api_key", Label: "API Key", Secret: true},
			{Key: "product_id", Label: "Default Product ID", Placeholder: "prod_..."},
			{Key: "webhook_secret", Label: "Webhook Secret", Secret: true},
		},
	},
	{
		ID:          "paypal",
		Name:        "PayPal (Orders v2)",
		Region:      "GLOBAL",
		Description: "全球買家 PayPal 餘額與信用卡結帳。",
		Fields: []providerFieldSchema{
			{Key: "client_id", Label: "Client ID", Placeholder: "Ae..."},
			{Key: "client_secret", Label: "Client Secret", Secret: true},
			{Key: "webhook_id", Label: "Webhook ID (必填驗簽)", Placeholder: "WH-..."},
		},
	},
}

func findProviderSchema(id string) (providerMeta, bool) {
	id = strings.ToLower(strings.TrimSpace(id))
	for _, s := range allProviderSchemas {
		if s.ID == id {
			return s, true
		}
	}
	return providerMeta{}, false
}

func (s *Server) providerVault(ctx context.Context) (*crypto.Vault, error) {
	master := strings.TrimSpace(s.MasterKey)
	if master == "" {
		// Fallback to persisted session secret so self-hosted instances still encrypt credentials at rest.
		fallback, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingSessionSecret, "")
		if strings.TrimSpace(fallback) == "" {
			return nil, errors.New("MINTRAIL_MASTER_KEY is not configured")
		}
		if s.Logger != nil {
			s.Logger.Warn("MINTRAIL_MASTER_KEY not set; deriving AES-256-GCM vault key from session secret (set MINTRAIL_MASTER_KEY in production)")
		}
		master = "mintrail-fallback-vault:" + fallback
	}
	return crypto.NewVault(master)
}

func (s *Server) decryptProviderConfig(ctx context.Context, row storage.PaymentProviderConfig) (map[string]string, error) {
	out := make(map[string]string)
	if strings.TrimSpace(row.ConfigEnc) == "" {
		return out, nil
	}
	vault, err := s.providerVault(ctx)
	if err != nil {
		return nil, err
	}
	plain, err := vault.Decrypt(row.ConfigEnc)
	if err != nil {
		return nil, fmt.Errorf("decrypt provider config: %w", err)
	}
	if err := json.Unmarshal([]byte(plain), &out); err != nil {
		return nil, fmt.Errorf("unmarshal provider config: %w", err)
	}
	return out, nil
}

func (s *Server) getProviderRegistry() *provider.Registry {
	if s.Providers != nil {
		return s.Providers
	}
	return provider.NewDefaultRegistry()
}

// handleAdminListProviders returns all supported fiat payment providers with masked credentials.
func (s *Server) handleAdminListProviders(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	rows, err := s.DB.ListPaymentProviders(ctx, false)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	byID := make(map[string]storage.PaymentProviderConfig, len(rows))
	for _, row := range rows {
		byID[row.ProviderID] = row
	}

	base := strings.TrimRight(s.BaseURL, "/")
	discountStr, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingUSDCDiscountPercent, "0")

	type providerView struct {
		ID          string                `json:"id"`
		Name        string                `json:"name"`
		Region      string                `json:"region"`
		Description string                `json:"description"`
		Enabled     bool                  `json:"enabled"`
		Sandbox     bool                  `json:"sandbox"`
		Configured  bool                  `json:"configured"`
		WebhookURL  string                `json:"webhook_url"`
		Fields      []providerFieldSchema `json:"fields"`
		Values      map[string]string     `json:"values"`
	}

	list := make([]providerView, 0, len(allProviderSchemas))
	for _, schema := range allProviderSchemas {
		row, ok := byID[schema.ID]
		vals := make(map[string]string)
		configured := false
		if ok && strings.TrimSpace(row.ConfigEnc) != "" {
			if cfgMap, decErr := s.decryptProviderConfig(ctx, row); decErr == nil {
				for _, f := range schema.Fields {
					v := strings.TrimSpace(cfgMap[f.Key])
					if v != "" {
						configured = true
					}
					if f.Secret {
						vals[f.Key] = crypto.MaskSecret(v)
					} else {
						vals[f.Key] = v
					}
				}
			}
		}
		webhookURL := fmt.Sprintf("%s/api/v1/webhooks/%s", base, schema.ID)
		if schema.ID == "linepay" {
			webhookURL = fmt.Sprintf("%s/api/v1/webhooks/linepay/confirm", base)
		}
		list = append(list, providerView{
			ID:          schema.ID,
			Name:        schema.Name,
			Region:      schema.Region,
			Description: schema.Description,
			Enabled:     ok && row.Enabled,
			Sandbox:     ok && row.Sandbox,
			Configured:  configured,
			WebhookURL:  webhookURL,
			Fields:      schema.Fields,
			Values:      vals,
		})
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"usdc_discount_percent": discountStr,
		"providers":             list,
	})
}

// handleAdminUpdateProvider encrypts and stores a fiat provider's configuration via AES-256-GCM.
func (s *Server) handleAdminUpdateProvider(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	providerID := strings.ToLower(strings.TrimSpace(chi.URLParam(r, "id")))
	schema, ok := findProviderSchema(providerID)
	if !ok {
		writeError(w, http.StatusNotFound, "unknown payment provider")
		return
	}

	var req struct {
		Enabled bool              `json:"enabled"`
		Sandbox bool              `json:"sandbox"`
		Values  map[string]string `json:"values"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}

	// Merge with existing decrypted values so masked secrets ("***...") are preserved untouched.
	merged := make(map[string]string)
	if existing, err := s.DB.GetPaymentProvider(ctx, providerID); err == nil && existing.ConfigEnc != "" {
		if prev, decErr := s.decryptProviderConfig(ctx, existing); decErr == nil {
			for k, v := range prev {
				merged[k] = v
			}
		}
	}

	secretSet := make(map[string]bool, len(schema.Fields))
	for _, f := range schema.Fields {
		if f.Secret {
			secretSet[f.Key] = true
		}
	}
	for k, v := range req.Values {
		trimmed := strings.TrimSpace(v)
		if secretSet[k] {
			// Skip masked placeholders or empty updates so existing secret stays intact.
			if trimmed == "" || strings.Contains(trimmed, "****") || strings.Contains(trimmed, "••••") {
				continue
			}
		}
		merged[k] = trimmed
	}

	vault, err := s.providerVault(ctx)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	rawJSON, err := json.Marshal(merged)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	enc, err := vault.Encrypt(string(rawJSON))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to encrypt provider credentials")
		return
	}

	if err := s.DB.UpsertPaymentProvider(ctx, storage.PaymentProviderConfig{
		ProviderID: providerID,
		Enabled:    req.Enabled,
		Sandbox:    req.Sandbox,
		ConfigEnc:  enc,
	}); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	s.handleAdminListProviders(w, r)
}

// handlePublicFiatCheckout initiates a fiat checkout session (QR code, redirect URL, or auto-submit form)
// for an existing pending Mintrail order using the order's original fiat_amount and fiat_currency.
func (s *Server) handlePublicFiatCheckout(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	orderID := strings.TrimSpace(chi.URLParam(r, "id"))
	ord, err := s.DB.GetOrderByID(ctx, orderID)
	if err != nil {
		mapStorageError(w, err)
		return
	}
	if ord.Status == storage.OrderStatusPaid {
		writeError(w, http.StatusConflict, "order is already paid")
		return
	}
	if ord.Status == storage.OrderStatusExpired {
		writeError(w, http.StatusGone, "order has expired")
		return
	}

	var req struct {
		ProviderID       string `json:"provider_id"`
		PaymentSubMethod string `json:"payment_sub_method"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}
	providerID := strings.ToLower(strings.TrimSpace(req.ProviderID))
	p, ok := s.getProviderRegistry().Get(providerID)
	if !ok {
		writeError(w, http.StatusBadRequest, "unsupported payment provider")
		return
	}

	row, err := s.DB.GetPaymentProvider(ctx, providerID)
	if err != nil || !row.Enabled {
		writeError(w, http.StatusBadRequest, "payment provider is not enabled")
		return
	}
	cfgMap, err := s.decryptProviderConfig(ctx, row)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load provider configuration")
		return
	}
	if req.PaymentSubMethod != "" {
		cfgMap["choose_payment"] = req.PaymentSubMethod
	}

	fiatAmt, fiatCur, _, _ := s.DB.GetOrderPricingMetadata(ctx, ord.ID)
	if fiatAmt == "" {
		amt, _ := amount.ParseRawUnits(ord.AmountUnits)
		fiatAmt = amount.FormatUnits(amt, amount.StablecoinDecimals)
	}
	if fiatCur == "" {
		fiatCur = "USD"
	}

	// Automatically convert fiat amount to the provider's required settlement currency
	// (e.g. USD -> TWD for Taiwan ECPay/NewebPay, USD -> CNY for WeChat/Alipay).
	targetCur := fiatCur
	switch providerID {
	case "ecpay", "newebpay":
		targetCur = "TWD"
	case "wechat", "alipay":
		targetCur = "CNY"
	case "linepay":
		if prefCur := strings.ToUpper(strings.TrimSpace(cfgMap["currency"])); prefCur != "" {
			targetCur = prefCur
		} else {
			targetCur = "TWD"
		}
	}
	if targetCur != fiatCur {
		converted, fxErr := fx.ConvertFiat(ctx, fiatAmt, fiatCur, targetCur)
		if fxErr != nil {
			writeError(w, http.StatusBadRequest, fmt.Sprintf("currency conversion failed (%s -> %s): %v", fiatCur, targetCur, fxErr))
			return
		}
		fiatAmt = converted
		fiatCur = targetCur
	}
	// Persist exact LINE Pay request amount & currency on order metadata so ConfirmPayment always matches.
	if providerID == "linepay" {
		meta := make(map[string]any)
		if strings.TrimSpace(ord.MetadataJSON) != "" {
			_ = json.Unmarshal([]byte(ord.MetadataJSON), &meta)
		}
		meta["linepay_amount"] = fiatAmt
		meta["linepay_currency"] = fiatCur
		if rawMeta, mErr := json.Marshal(meta); mErr == nil {
			_ = s.DB.UpdateOrderMetadata(ctx, ord.ID, string(rawMeta))
		}
	}

	base := strings.TrimRight(s.BaseURL, "/")
	notifyURL := fmt.Sprintf("%s/api/v1/webhooks/%s", base, providerID)
	returnURL := fmt.Sprintf("%s/checkout/%s?paid=1", base, ord.ID)
	if providerID == "linepay" {
		returnURL = fmt.Sprintf("%s/api/v1/webhooks/linepay/confirm?orderId=%s", base, ord.ID)
	}
	cancelURL := fmt.Sprintf("%s/checkout/%s?cancelled=1", base, ord.ID)

	res, err := p.CreateCheckout(ctx, provider.Config{
		Sandbox: row.Sandbox,
		Fields:  cfgMap,
	}, provider.CheckoutRequest{
		OrderID:    ord.ID,
		Title:      ord.Title,
		AmountFiat: fiatAmt,
		Currency:   fiatCur,
		NotifyURL:  notifyURL,
		ReturnURL:  returnURL,
		CancelURL:  cancelURL,
		Preferred:  strings.TrimSpace(req.PaymentSubMethod),
	})
	if err != nil {
		writeError(w, http.StatusBadGateway, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, res)
}

// handleProviderWebhook receives asynchronous server-to-server notifications from third-party
// fiat payment providers, verifies their official cryptographic signature, and atomically marks the order paid.
func (s *Server) handleProviderWebhook(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	providerID := strings.ToLower(strings.TrimSpace(chi.URLParam(r, "provider")))
	p, ok := s.getProviderRegistry().Get(providerID)
	if !ok {
		writeError(w, http.StatusNotFound, "unknown provider")
		return
	}

	row, err := s.DB.GetPaymentProvider(ctx, providerID)
	if err != nil || !row.Enabled {
		writeError(w, http.StatusNotFound, "provider not enabled")
		return
	}
	cfgMap, err := s.decryptProviderConfig(ctx, row)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "provider config unavailable")
		return
	}

	res, err := p.VerifyWebhook(ctx, provider.Config{
		Sandbox: row.Sandbox,
		Fields:  cfgMap,
	}, r)
	if err != nil {
		if s.Logger != nil {
			s.Logger.Warn("fiat webhook verification failed", "provider", providerID, "error", err)
		}
		writeError(w, http.StatusBadRequest, "webhook verification failed")
		return
	}

	if res.Paid && res.OrderID != "" {
		pm := res.PaymentMethod
		if pm == "" {
			pm = providerID
		}
		if _, _, err := s.Orders.CompleteOrderByProvider(ctx, res.OrderID, pm, res.ProviderTxID); err != nil {
			if s.Logger != nil {
				s.Logger.Error("failed to complete order from fiat webhook", "provider", providerID, "order_id", res.OrderID, "error", err)
			}
			writeError(w, http.StatusInternalServerError, "order update failed")
			return
		}
	}

	if res.AckContent != "" {
		w.Header().Set("Content-Type", res.AckContent)
	}
	w.WriteHeader(http.StatusOK)
	if res.AckBody != "" {
		_, _ = w.Write([]byte(res.AckBody))
	}
}

// handleLinePayConfirm handles the buyer redirect callback from LINE Pay Online API v3,
// automatically invokes POST /v3/payments/{transactionId}/confirm, marks the order paid, and redirects the buyer.
func (s *Server) handleLinePayConfirm(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	txID := strings.TrimSpace(r.URL.Query().Get("transactionId"))
	orderID := strings.TrimSpace(r.URL.Query().Get("orderId"))
	if txID == "" || orderID == "" {
		writeError(w, http.StatusBadRequest, "missing transactionId or orderId")
		return
	}

	ord, err := s.DB.GetOrderByID(ctx, orderID)
	if err != nil {
		mapStorageError(w, err)
		return
	}
	row, err := s.DB.GetPaymentProvider(ctx, "linepay")
	if err != nil || !row.Enabled {
		writeError(w, http.StatusBadRequest, "linepay is not enabled")
		return
	}
	cfgMap, err := s.decryptProviderConfig(ctx, row)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load linepay config")
		return
	}

	fiatAmt, fiatCur, _, _ := s.DB.GetOrderPricingMetadata(ctx, ord.ID)
	if strings.TrimSpace(ord.MetadataJSON) != "" {
		var meta struct {
			LinePayAmount   string `json:"linepay_amount"`
			LinePayCurrency string `json:"linepay_currency"`
		}
		if json.Unmarshal([]byte(ord.MetadataJSON), &meta) == nil && meta.LinePayAmount != "" {
			fiatAmt = meta.LinePayAmount
			if meta.LinePayCurrency != "" {
				fiatCur = meta.LinePayCurrency
			}
		}
	}
	if fiatAmt == "" {
		amt, _ := amount.ParseRawUnits(ord.AmountUnits)
		fiatAmt = amount.FormatUnits(amt, amount.StablecoinDecimals)
	}
	if fiatCur == "" {
		fiatCur = "TWD"
	}

	lp := provider.NewLinePayProvider()
	confirmed, err := lp.ConfirmPayment(ctx, provider.Config{
		Sandbox: row.Sandbox,
		Fields:  cfgMap,
	}, txID, fiatAmt, fiatCur)
	if err != nil || !confirmed {
		if s.Logger != nil {
			s.Logger.Warn("linepay confirm failed", "order_id", orderID, "tx_id", txID, "error", err)
		}
		http.Redirect(w, r, fmt.Sprintf("/checkout/%s?error=linepay_confirm_failed", orderID), http.StatusFound)
		return
	}

	if _, _, err := s.Orders.CompleteOrderByProvider(ctx, orderID, "linepay", txID); err != nil {
		if s.Logger != nil {
			s.Logger.Error("linepay complete order failed", "order_id", orderID, "error", err)
		}
	}

	if strings.TrimSpace(ord.RedirectURL) != "" {
		http.Redirect(w, r, ord.RedirectURL, http.StatusFound)
		return
	}
	http.Redirect(w, r, fmt.Sprintf("/checkout/%s?paid=1", orderID), http.StatusFound)
}
