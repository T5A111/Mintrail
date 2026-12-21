package provider

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

// --- 1. Stripe ---

type StripeProvider struct{ httpClient *http.Client }

func NewStripeProvider() *StripeProvider {
	return &StripeProvider{httpClient: &http.Client{Timeout: 12 * time.Second}}
}
func (s *StripeProvider) ID() string             { return "stripe" }
func (s *StripeProvider) DisplayName() string    { return "Stripe (Cards / Apple Pay)" }
func (s *StripeProvider) SecretFields() []string { return []string{"secret_key", "webhook_secret"} }

func (s *StripeProvider) CreateCheckout(ctx context.Context, cfg Config, req CheckoutRequest) (CheckoutResult, error) {
	sk := cfg.Get("secret_key")
	if sk == "" {
		return CheckoutResult{}, errors.New("stripe requires secret_key")
	}
	cents, err := parseAmountCents(req.AmountFiat)
	if err != nil || cents <= 0 {
		return CheckoutResult{}, fmt.Errorf("invalid stripe amount: %w", err)
	}
	cur := strings.ToLower(req.Currency)
	if cur == "" {
		cur = "usd"
	}

	form := url.Values{}
	form.Set("mode", "payment")
	form.Set("success_url", req.ReturnURL)
	form.Set("cancel_url", req.CancelURL)
	form.Set("client_reference_id", req.OrderID)
	form.Set("metadata[order_id]", req.OrderID)
	form.Set("line_items[0][quantity]", "1")
	form.Set("line_items[0][price_data][currency]", cur)
	form.Set("line_items[0][price_data][unit_amount]", strconv.FormatInt(cents, 10))
	form.Set("line_items[0][price_data][product_data][name]", req.Title)

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://api.stripe.com/v1/checkout/sessions", strings.NewReader(form.Encode()))
	if err != nil {
		return CheckoutResult{}, err
	}
	httpReq.Header.Set("Authorization", "Bearer "+sk)
	httpReq.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := s.httpClient.Do(httpReq)
	if err != nil {
		return CheckoutResult{}, err
	}
	defer func() { _ = resp.Body.Close() }()

	var parsed struct {
		ID    string `json:"id"`
		URL   string `json:"url"`
		Error *struct {
			Message string `json:"message"`
		} `json:"error"`
	}
	_ = json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&parsed)
	if resp.StatusCode >= 300 || parsed.URL == "" {
		msg := "stripe checkout error"
		if parsed.Error != nil && parsed.Error.Message != "" {
			msg = parsed.Error.Message
		}
		return CheckoutResult{}, fmt.Errorf("stripe HTTP %d: %s", resp.StatusCode, msg)
	}
	return CheckoutResult{
		ProviderID:    s.ID(),
		PaymentMethod: "stripe",
		ActionType:    "redirect",
		RedirectURL:   parsed.URL,
		ProviderRef:   parsed.ID,
	}, nil
}

// VerifyStripeSignature validates Stripe-Signature header (t=<unix>,v1=<hmac_sha256>).
func VerifyStripeSignature(sigHeader string, payload []byte, secret string) bool {
	var ts, v1 string
	for _, part := range strings.Split(sigHeader, ",") {
		kv := strings.SplitN(strings.TrimSpace(part), "=", 2)
		if len(kv) != 2 {
			continue
		}
		if kv[0] == "t" {
			ts = kv[1]
		} else if kv[0] == "v1" && v1 == "" {
			v1 = kv[1]
		}
	}
	if ts == "" || v1 == "" {
		return false
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(ts + "."))
	mac.Write(payload)
	expected := hex.EncodeToString(mac.Sum(nil))
	return subtle.ConstantTimeCompare([]byte(strings.ToLower(v1)), []byte(expected)) == 1
}

func (s *StripeProvider) VerifyWebhook(_ context.Context, cfg Config, r *http.Request) (WebhookResult, error) {
	whSecret := cfg.Get("webhook_secret")
	if whSecret == "" {
		return WebhookResult{}, errors.New("stripe webhook_secret not configured")
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if err != nil {
		return WebhookResult{}, err
	}
	if !VerifyStripeSignature(r.Header.Get("Stripe-Signature"), raw, whSecret) {
		return WebhookResult{}, errors.New("invalid Stripe-Signature")
	}
	var ev struct {
		Type string `json:"type"`
		Data struct {
			Object struct {
				ID                string            `json:"id"`
				ClientReferenceID string            `json:"client_reference_id"`
				PaymentStatus     string            `json:"payment_status"`
				Metadata          map[string]string `json:"metadata"`
			} `json:"object"`
		} `json:"data"`
	}
	if err := json.Unmarshal(raw, &ev); err != nil {
		return WebhookResult{}, err
	}
	orderID := ev.Data.Object.ClientReferenceID
	if orderID == "" {
		orderID = ev.Data.Object.Metadata["order_id"]
	}
	paid := ev.Type == "checkout.session.completed" && (ev.Data.Object.PaymentStatus == "paid" || ev.Data.Object.PaymentStatus == "")
	return WebhookResult{
		OrderID:       orderID,
		PaymentMethod: "stripe",
		ProviderTxID:  ev.Data.Object.ID,
		Paid:          paid,
		AckBody:       `{"received":true}`,
		AckContent:    "application/json",
	}, nil
}

// --- 2. Polar.sh ---

type PolarProvider struct{ httpClient *http.Client }

func NewPolarProvider() *PolarProvider {
	return &PolarProvider{httpClient: &http.Client{Timeout: 12 * time.Second}}
}
func (p *PolarProvider) ID() string             { return "polar" }
func (p *PolarProvider) DisplayName() string    { return "Polar.sh" }
func (p *PolarProvider) SecretFields() []string { return []string{"access_token", "webhook_secret"} }

func (p *PolarProvider) CreateCheckout(ctx context.Context, cfg Config, req CheckoutRequest) (CheckoutResult, error) {
	token := cfg.Get("access_token")
	productID := cfg.Get("product_id")
	if token == "" || productID == "" {
		return CheckoutResult{}, errors.New("polar requires access_token and product_id")
	}
	cents, err := parseAmountCents(req.AmountFiat)
	if err != nil || cents <= 0 {
		return CheckoutResult{}, err
	}
	apiBase := "https://api.polar.sh"
	if cfg.Sandbox {
		apiBase = "https://sandbox-api.polar.sh"
	}
	bodyBytes, _ := json.Marshal(map[string]any{
		"products":    []string{productID},
		"amount":      cents,
		"success_url": req.ReturnURL,
		"metadata":    map[string]string{"order_id": req.OrderID},
	})
	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, apiBase+"/v1/checkouts/", bytes.NewReader(bodyBytes))
	if err != nil {
		return CheckoutResult{}, err
	}
	httpReq.Header.Set("Authorization", "Bearer "+token)
	httpReq.Header.Set("Content-Type", "application/json")
	resp, err := p.httpClient.Do(httpReq)
	if err != nil {
		return CheckoutResult{}, err
	}
	defer func() { _ = resp.Body.Close() }()
	var parsed struct {
		ID  string `json:"id"`
		URL string `json:"url"`
	}
	_ = json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&parsed)
	if resp.StatusCode >= 300 || parsed.URL == "" {
		return CheckoutResult{}, fmt.Errorf("polar checkout HTTP %d", resp.StatusCode)
	}
	return CheckoutResult{
		ProviderID:    p.ID(),
		PaymentMethod: "polar",
		ActionType:    "redirect",
		RedirectURL:   parsed.URL,
		ProviderRef:   parsed.ID,
	}, nil
}

func (p *PolarProvider) VerifyWebhook(_ context.Context, cfg Config, r *http.Request) (WebhookResult, error) {
	secret := cfg.Get("webhook_secret")
	if secret == "" {
		return WebhookResult{}, errors.New("polar webhook_secret not configured")
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if err != nil {
		return WebhookResult{}, err
	}
	whID := r.Header.Get("webhook-id")
	whTS := r.Header.Get("webhook-timestamp")
	whSig := r.Header.Get("webhook-signature")
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(whID + "." + whTS + "."))
	mac.Write(raw)
	expected := "v1," + base64.StdEncoding.EncodeToString(mac.Sum(nil))
	if !strings.Contains(whSig, expected) {
		return WebhookResult{}, errors.New("invalid Polar webhook signature")
	}
	var ev struct {
		Type string `json:"type"`
		Data struct {
			ID       string            `json:"id"`
			Metadata map[string]string `json:"metadata"`
		} `json:"data"`
	}
	_ = json.Unmarshal(raw, &ev)
	return WebhookResult{
		OrderID:       ev.Data.Metadata["order_id"],
		PaymentMethod: "polar",
		ProviderTxID:  ev.Data.ID,
		Paid:          ev.Type == "order.paid" || ev.Type == "checkout.updated",
		AckBody:       `{"ok":true}`,
		AckContent:    "application/json",
	}, nil
}

// --- 3. Creem ---

type CreemProvider struct{ httpClient *http.Client }

func NewCreemProvider() *CreemProvider {
	return &CreemProvider{httpClient: &http.Client{Timeout: 12 * time.Second}}
}
func (c *CreemProvider) ID() string             { return "creem" }
func (c *CreemProvider) DisplayName() string    { return "Creem" }
func (c *CreemProvider) SecretFields() []string { return []string{"api_key", "webhook_secret"} }

func (c *CreemProvider) CreateCheckout(ctx context.Context, cfg Config, req CheckoutRequest) (CheckoutResult, error) {
	apiKey := cfg.Get("api_key")
	productID := cfg.Get("product_id")
	if apiKey == "" || productID == "" {
		return CheckoutResult{}, errors.New("creem requires api_key and product_id")
	}
	apiBase := "https://api.creem.io"
	if cfg.Sandbox {
		apiBase = "https://test-api.creem.io"
	}
	bodyBytes, _ := json.Marshal(map[string]any{
		"product_id":  productID,
		"request_id":  req.OrderID,
		"success_url": req.ReturnURL,
		"metadata":    map[string]string{"order_id": req.OrderID},
	})
	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, apiBase+"/v1/checkouts", bytes.NewReader(bodyBytes))
	if err != nil {
		return CheckoutResult{}, err
	}
	httpReq.Header.Set("x-api-key", apiKey)
	httpReq.Header.Set("Content-Type", "application/json")
	resp, err := c.httpClient.Do(httpReq)
	if err != nil {
		return CheckoutResult{}, err
	}
	defer func() { _ = resp.Body.Close() }()
	var parsed struct {
		ID          string `json:"id"`
		CheckoutURL string `json:"checkout_url"`
	}
	_ = json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&parsed)
	if resp.StatusCode >= 300 || parsed.CheckoutURL == "" {
		return CheckoutResult{}, fmt.Errorf("creem checkout HTTP %d", resp.StatusCode)
	}
	return CheckoutResult{
		ProviderID:    c.ID(),
		PaymentMethod: "creem",
		ActionType:    "redirect",
		RedirectURL:   parsed.CheckoutURL,
		ProviderRef:   parsed.ID,
	}, nil
}

func (c *CreemProvider) VerifyWebhook(_ context.Context, cfg Config, r *http.Request) (WebhookResult, error) {
	secret := cfg.Get("webhook_secret")
	if secret == "" {
		return WebhookResult{}, errors.New("creem webhook_secret not configured")
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if err != nil {
		return WebhookResult{}, err
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(raw)
	expected := hex.EncodeToString(mac.Sum(nil))
	got := strings.ToLower(strings.TrimSpace(r.Header.Get("creem-signature")))
	if got == "" || subtle.ConstantTimeCompare([]byte(got), []byte(expected)) != 1 {
		return WebhookResult{}, errors.New("invalid creem-signature")
	}
	var ev struct {
		EventType string `json:"eventType"`
		Object    struct {
			ID        string            `json:"id"`
			RequestID string            `json:"request_id"`
			Metadata  map[string]string `json:"metadata"`
		} `json:"object"`
	}
	_ = json.Unmarshal(raw, &ev)
	orderID := ev.Object.RequestID
	if orderID == "" {
		orderID = ev.Object.Metadata["order_id"]
	}
	return WebhookResult{
		OrderID:       orderID,
		PaymentMethod: "creem",
		ProviderTxID:  ev.Object.ID,
		Paid:          ev.EventType == "checkout.completed",
		AckBody:       `{"ok":true}`,
		AckContent:    "application/json",
	}, nil
}

// --- 4. PayPal ---

type PayPalProvider struct{ httpClient *http.Client }

func NewPayPalProvider() *PayPalProvider {
	return &PayPalProvider{httpClient: &http.Client{Timeout: 12 * time.Second}}
}
func (p *PayPalProvider) ID() string             { return "paypal" }
func (p *PayPalProvider) DisplayName() string    { return "PayPal" }
func (p *PayPalProvider) SecretFields() []string { return []string{"client_secret", "webhook_id"} }

func (p *PayPalProvider) baseURL(sandbox bool) string {
	if sandbox {
		return "https://api-m.sandbox.paypal.com"
	}
	return "https://api-m.paypal.com"
}

func (p *PayPalProvider) fetchAccessToken(ctx context.Context, cfg Config) (string, error) {
	cid, csec := cfg.Get("client_id"), cfg.Get("client_secret")
	if cid == "" || csec == "" {
		return "", errors.New("paypal requires client_id and client_secret")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, p.baseURL(cfg.Sandbox)+"/v1/oauth2/token", strings.NewReader("grant_type=client_credentials"))
	if err != nil {
		return "", err
	}
	req.SetBasicAuth(cid, csec)
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	resp, err := p.httpClient.Do(req)
	if err != nil {
		return "", err
	}
	defer func() { _ = resp.Body.Close() }()
	var tok struct {
		AccessToken string `json:"access_token"`
	}
	_ = json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&tok)
	if tok.AccessToken == "" {
		return "", fmt.Errorf("paypal oauth HTTP %d", resp.StatusCode)
	}
	return tok.AccessToken, nil
}

func (p *PayPalProvider) CreateCheckout(ctx context.Context, cfg Config, req CheckoutRequest) (CheckoutResult, error) {
	token, err := p.fetchAccessToken(ctx, cfg)
	if err != nil {
		return CheckoutResult{}, err
	}
	cur := strings.ToUpper(req.Currency)
	if cur == "" {
		cur = "USD"
	}
	bodyBytes, _ := json.Marshal(map[string]any{
		"intent": "CAPTURE",
		"purchase_units": []map[string]any{
			{
				"reference_id": req.OrderID,
				"custom_id":    req.OrderID,
				"description":  req.Title,
				"amount": map[string]string{
					"currency_code": cur,
					"value":         req.AmountFiat,
				},
			},
		},
		"application_context": map[string]string{
			"return_url": req.ReturnURL,
			"cancel_url": req.CancelURL,
		},
	})
	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, p.baseURL(cfg.Sandbox)+"/v2/checkout/orders", bytes.NewReader(bodyBytes))
	if err != nil {
		return CheckoutResult{}, err
	}
	httpReq.Header.Set("Authorization", "Bearer "+token)
	httpReq.Header.Set("Content-Type", "application/json")
	resp, err := p.httpClient.Do(httpReq)
	if err != nil {
		return CheckoutResult{}, err
	}
	defer func() { _ = resp.Body.Close() }()
	var parsed struct {
		ID    string `json:"id"`
		Links []struct {
			Href string `json:"href"`
			Rel  string `json:"rel"`
		} `json:"links"`
	}
	_ = json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&parsed)
	var approveURL string
	for _, l := range parsed.Links {
		if l.Rel == "approve" {
			approveURL = l.Href
			break
		}
	}
	if resp.StatusCode >= 300 || approveURL == "" {
		return CheckoutResult{}, fmt.Errorf("paypal order HTTP %d", resp.StatusCode)
	}
	return CheckoutResult{
		ProviderID:    p.ID(),
		PaymentMethod: "paypal",
		ActionType:    "redirect",
		RedirectURL:   approveURL,
		ProviderRef:   parsed.ID,
	}, nil
}

func (p *PayPalProvider) VerifyWebhook(ctx context.Context, cfg Config, r *http.Request) (WebhookResult, error) {
	raw, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if err != nil {
		return WebhookResult{}, err
	}
	// Strictly require webhook_id and verify via PayPal /v1/notifications/verify-webhook-signature (fail-closed).
	whID := cfg.Get("webhook_id")
	if whID == "" {
		return WebhookResult{}, errors.New("paypal webhook_id is required to verify webhooks")
	}
	{
		token, err := p.fetchAccessToken(ctx, cfg)
		if err != nil {
			return WebhookResult{}, err
		}
		var evObj any
		_ = json.Unmarshal(raw, &evObj)
		verifyBody, _ := json.Marshal(map[string]any{
			"auth_algo":         r.Header.Get("PAYPAL-AUTH-ALGO"),
			"cert_url":          r.Header.Get("PAYPAL-CERT-URL"),
			"transmission_id":   r.Header.Get("PAYPAL-TRANSMISSION-ID"),
			"transmission_sig":  r.Header.Get("PAYPAL-TRANSMISSION-SIG"),
			"transmission_time": r.Header.Get("PAYPAL-TRANSMISSION-TIME"),
			"webhook_id":        whID,
			"webhook_event":     evObj,
		})
		vReq, _ := http.NewRequestWithContext(ctx, http.MethodPost, p.baseURL(cfg.Sandbox)+"/v1/notifications/verify-webhook-signature", bytes.NewReader(verifyBody))
		vReq.Header.Set("Authorization", "Bearer "+token)
		vReq.Header.Set("Content-Type", "application/json")
		vResp, err := p.httpClient.Do(vReq)
		if err != nil {
			return WebhookResult{}, err
		}
		defer func() { _ = vResp.Body.Close() }()
		var vRes struct {
			VerificationStatus string `json:"verification_status"`
		}
		_ = json.NewDecoder(io.LimitReader(vResp.Body, 1<<20)).Decode(&vRes)
		if vRes.VerificationStatus != "SUCCESS" {
			return WebhookResult{}, errors.New("paypal webhook verification failed")
		}
	}
	var ev struct {
		EventType string `json:"event_type"`
		Resource  struct {
			ID       string `json:"id"`
			CustomID string `json:"custom_id"`
		} `json:"resource"`
	}
	_ = json.Unmarshal(raw, &ev)
	return WebhookResult{
		OrderID:       ev.Resource.CustomID,
		PaymentMethod: "paypal",
		ProviderTxID:  ev.Resource.ID,
		Paid:          ev.EventType == "PAYMENT.CAPTURE.COMPLETED",
		AckBody:       `{"ok":true}`,
		AckContent:    "application/json",
	}, nil
}
