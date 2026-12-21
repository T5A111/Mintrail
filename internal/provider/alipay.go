package provider

import (
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"sort"
	"strings"
	"time"
)

// AlipayProvider implements Alipay Open Platform RSA2 (precreate QR & page_pay redirect).
type AlipayProvider struct {
	httpClient *http.Client
}

func NewAlipayProvider() *AlipayProvider {
	return &AlipayProvider{httpClient: &http.Client{Timeout: 12 * time.Second}}
}

func (a *AlipayProvider) ID() string          { return "alipay" }
func (a *AlipayProvider) DisplayName() string { return "Alipay (支付宝)" }
func (a *AlipayProvider) SecretFields() []string {
	return []string{"app_private_key"}
}

func (a *AlipayProvider) CreateCheckout(ctx context.Context, cfg Config, req CheckoutRequest) (CheckoutResult, error) {
	appID := cfg.Get("app_id")
	privPEM := cfg.Get("app_private_key")
	if appID == "" || privPEM == "" {
		return CheckoutResult{}, errors.New("alipay requires app_id and app_private_key")
	}
	mode := strings.ToLower(cfg.Get("product_mode"))
	if mode == "" {
		mode = "precreate"
	}

	gateway := "https://openapi.alipay.com/gateway.do"
	if cfg.Sandbox {
		gateway = "https://openapi-sandbox.dl.alipaydev.com/gateway.do"
	}

	method := "alipay.trade.precreate"
	bizMap := map[string]any{
		"out_trade_no": req.OrderID,
		"total_amount": req.AmountFiat,
		"subject":      req.Title,
	}
	if mode == "page_pay" {
		method = "alipay.trade.page.pay"
		bizMap["product_code"] = "FAST_INSTANT_TRADE_PAY"
	}
	bizBytes, _ := json.Marshal(bizMap)

	params := map[string]string{
		"app_id":      appID,
		"method":      method,
		"format":      "JSON",
		"charset":     "utf-8",
		"sign_type":   "RSA2",
		"timestamp":   time.Now().Format("2006-01-02 15:04:05"),
		"version":     "1.0",
		"notify_url":  req.NotifyURL,
		"biz_content": string(bizBytes),
	}
	if mode == "page_pay" && req.ReturnURL != "" {
		params["return_url"] = req.ReturnURL
	}

	sign, err := SignAlipayRSA2(params, privPEM)
	if err != nil {
		return CheckoutResult{}, fmt.Errorf("sign alipay RSA2: %w", err)
	}
	params["sign"] = sign

	form := url.Values{}
	for k, v := range params {
		form.Set(k, v)
	}

	if mode == "page_pay" {
		return CheckoutResult{
			ProviderID:    a.ID(),
			PaymentMethod: "alipay_page",
			ActionType:    "redirect",
			RedirectURL:   gateway + "?" + form.Encode(),
			ProviderRef:   req.OrderID,
		}, nil
	}

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, gateway, strings.NewReader(form.Encode()))
	if err != nil {
		return CheckoutResult{}, err
	}
	httpReq.Header.Set("Content-Type", "application/x-www-form-urlencoded;charset=utf-8")

	resp, err := a.httpClient.Do(httpReq)
	if err != nil {
		return CheckoutResult{}, fmt.Errorf("alipay precreate request: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()

	var parsed struct {
		Res struct {
			Code   string `json:"code"`
			Msg    string `json:"msg"`
			SubMsg string `json:"sub_msg"`
			QRCode string `json:"qr_code"`
		} `json:"alipay_trade_precreate_response"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&parsed); err != nil {
		return CheckoutResult{}, err
	}
	if parsed.Res.Code != "10000" || parsed.Res.QRCode == "" {
		return CheckoutResult{}, fmt.Errorf("alipay precreate error %s: %s %s", parsed.Res.Code, parsed.Res.Msg, parsed.Res.SubMsg)
	}
	return CheckoutResult{
		ProviderID:    a.ID(),
		PaymentMethod: "alipay_qr",
		ActionType:    "qr",
		QRCodeURL:     parsed.Res.QRCode,
		ProviderRef:   req.OrderID,
	}, nil
}

func (a *AlipayProvider) VerifyWebhook(_ context.Context, cfg Config, r *http.Request) (WebhookResult, error) {
	pubPEM := cfg.Get("alipay_public_key")
	if pubPEM == "" {
		return WebhookResult{}, errors.New("alipay_public_key is not configured")
	}
	if err := r.ParseForm(); err != nil {
		return WebhookResult{}, err
	}
	params := make(map[string]string, len(r.Form))
	for k, vals := range r.Form {
		if len(vals) > 0 {
			params[k] = vals[0]
		}
	}
	if err := VerifyAlipayRSA2(params, pubPEM); err != nil {
		return WebhookResult{}, fmt.Errorf("alipay RSA2 verify failed: %w", err)
	}
	status := params["trade_status"]
	paid := status == "TRADE_SUCCESS" || status == "TRADE_FINISHED"
	return WebhookResult{
		OrderID:       params["out_trade_no"],
		PaymentMethod: "alipay_qr",
		ProviderTxID:  params["trade_no"],
		Paid:          paid,
		AckBody:       "success",
		AckContent:    "text/plain",
	}, nil
}

// SignAlipayRSA2 signs sorted non-empty parameters (excluding sign) using RSA-SHA256.
func SignAlipayRSA2(params map[string]string, privPEM string) (string, error) {
	privKey, err := parseRSAPrivateKeyPEM(privPEM)
	if err != nil {
		return "", err
	}
	canonical := canonicalAlipayString(params, false)
	hashed := sha256.Sum256([]byte(canonical))
	sig, err := rsa.SignPKCS1v15(rand.Reader, privKey, crypto.SHA256, hashed[:])
	if err != nil {
		return "", err
	}
	return base64.StdEncoding.EncodeToString(sig), nil
}

// VerifyAlipayRSA2 verifies an asynchronous Alipay notify_url payload (excluding sign and sign_type).
func VerifyAlipayRSA2(params map[string]string, pubPEM string) error {
	sigB64 := strings.TrimSpace(params["sign"])
	if sigB64 == "" {
		return errors.New("missing sign")
	}
	pubKey, err := parseRSAPublicKeyPEM(pubPEM)
	if err != nil {
		return err
	}
	sig, err := base64.StdEncoding.DecodeString(sigB64)
	if err != nil {
		return err
	}
	canonical := canonicalAlipayString(params, true)
	hashed := sha256.Sum256([]byte(canonical))
	return rsa.VerifyPKCS1v15(pubKey, crypto.SHA256, hashed[:], sig)
}

func canonicalAlipayString(params map[string]string, excludeSignType bool) string {
	keys := make([]string, 0, len(params))
	for k, v := range params {
		if k == "sign" || v == "" {
			continue
		}
		if excludeSignType && k == "sign_type" {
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
	return sb.String()
}
