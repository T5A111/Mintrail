package provider

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// LinePayProvider implements LINE Pay Online API v3 (Request + Confirm with HMAC-SHA256).
type LinePayProvider struct {
	httpClient *http.Client
}

func NewLinePayProvider() *LinePayProvider {
	return &LinePayProvider{httpClient: &http.Client{Timeout: 12 * time.Second}}
}

func (l *LinePayProvider) ID() string          { return "linepay" }
func (l *LinePayProvider) DisplayName() string { return "LINE Pay" }
func (l *LinePayProvider) SecretFields() []string {
	return []string{"channel_secret"}
}

func (l *LinePayProvider) baseURL(sandbox bool) string {
	if sandbox {
		return "https://sandbox-api-pay.line.me"
	}
	return "https://api-pay.line.me"
}

// ComputeLinePaySignature computes X-LINE-Authorization = Base64(HMAC-SHA256(secret, secret + uri + body + nonce)).
func ComputeLinePaySignature(channelSecret, uri, body, nonce string) string {
	mac := hmac.New(sha256.New, []byte(channelSecret))
	mac.Write([]byte(channelSecret + uri + body + nonce))
	return base64.StdEncoding.EncodeToString(mac.Sum(nil))
}

func (l *LinePayProvider) CreateCheckout(ctx context.Context, cfg Config, req CheckoutRequest) (CheckoutResult, error) {
	channelID := cfg.Get("channel_id")
	channelSecret := cfg.Get("channel_secret")
	if channelID == "" || channelSecret == "" {
		return CheckoutResult{}, errors.New("linepay requires channel_id and channel_secret")
	}

	cur := strings.ToUpper(req.Currency)
	if cur == "" {
		cur = "TWD"
	}
	amtFloat, err := strconv.ParseFloat(strings.TrimSpace(req.AmountFiat), 64)
	if err != nil || amtFloat <= 0 {
		return CheckoutResult{}, fmt.Errorf("invalid linepay amount %q", req.AmountFiat)
	}
	var amountVal any = amtFloat
	if cur == "TWD" || cur == "JPY" || cur == "KRW" {
		amountVal = int64(amtFloat + 0.5)
	}

	payload := map[string]any{
		"amount":   amountVal,
		"currency": cur,
		"orderId":  req.OrderID,
		"packages": []map[string]any{
			{
				"id":     "pkg_" + req.OrderID,
				"amount": amountVal,
				"products": []map[string]any{
					{
						"name":     req.Title,
						"quantity": 1,
						"price":    amountVal,
					},
				},
			},
		},
		"redirectUrls": map[string]string{
			"confirmUrl": req.ReturnURL, // Mintrail confirm handler calls /v3/payments/{txId}/confirm and redirects buyer
			"cancelUrl":  req.CancelURL,
		},
	}
	bodyBytes, _ := json.Marshal(payload)

	const uri = "/v3/payments/request"
	nonceBytes := make([]byte, 16)
	_, _ = rand.Read(nonceBytes)
	nonce := hex.EncodeToString(nonceBytes)
	sig := ComputeLinePaySignature(channelSecret, uri, string(bodyBytes), nonce)

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, l.baseURL(cfg.Sandbox)+uri, bytes.NewReader(bodyBytes))
	if err != nil {
		return CheckoutResult{}, err
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("X-LINE-ChannelId", channelID)
	httpReq.Header.Set("X-LINE-Authorization-Nonce", nonce)
	httpReq.Header.Set("X-LINE-Authorization", sig)

	resp, err := l.httpClient.Do(httpReq)
	if err != nil {
		return CheckoutResult{}, fmt.Errorf("linepay request: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()

	var parsed struct {
		ReturnCode    string `json:"returnCode"`
		ReturnMessage string `json:"returnMessage"`
		Info          struct {
			TransactionID int64 `json:"transactionId"`
			PaymentURL    struct {
				Web string `json:"web"`
				App string `json:"app"`
			} `json:"paymentUrl"`
		} `json:"info"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&parsed); err != nil {
		return CheckoutResult{}, err
	}
	if parsed.ReturnCode != "0000" || parsed.Info.PaymentURL.Web == "" {
		return CheckoutResult{}, fmt.Errorf("linepay error %s: %s", parsed.ReturnCode, parsed.ReturnMessage)
	}
	return CheckoutResult{
		ProviderID:    l.ID(),
		PaymentMethod: "linepay",
		ActionType:    "redirect",
		RedirectURL:   parsed.Info.PaymentURL.Web,
		ProviderRef:   strconv.FormatInt(parsed.Info.TransactionID, 10),
	}, nil
}

// ConfirmPayment calls POST /v3/payments/{transactionId}/confirm to capture funds after buyer return.
func (l *LinePayProvider) ConfirmPayment(ctx context.Context, cfg Config, transactionID, amountFiat, currency string) (bool, error) {
	channelID := cfg.Get("channel_id")
	channelSecret := cfg.Get("channel_secret")
	if channelID == "" || channelSecret == "" {
		return false, errors.New("linepay credentials missing")
	}
	cur := strings.ToUpper(strings.TrimSpace(currency))
	if cur == "" {
		cur = "TWD"
	}
	amtFloat, _ := strconv.ParseFloat(strings.TrimSpace(amountFiat), 64)
	var amountVal any = amtFloat
	if cur == "TWD" || cur == "JPY" || cur == "KRW" {
		amountVal = int64(amtFloat + 0.5)
	}

	bodyBytes, _ := json.Marshal(map[string]any{
		"amount":   amountVal,
		"currency": cur,
	})
	uri := fmt.Sprintf("/v3/payments/%s/confirm", strings.TrimSpace(transactionID))
	nonceBytes := make([]byte, 16)
	_, _ = rand.Read(nonceBytes)
	nonce := hex.EncodeToString(nonceBytes)
	sig := ComputeLinePaySignature(channelSecret, uri, string(bodyBytes), nonce)

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, l.baseURL(cfg.Sandbox)+uri, bytes.NewReader(bodyBytes))
	if err != nil {
		return false, err
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("X-LINE-ChannelId", channelID)
	httpReq.Header.Set("X-LINE-Authorization-Nonce", nonce)
	httpReq.Header.Set("X-LINE-Authorization", sig)

	resp, err := l.httpClient.Do(httpReq)
	if err != nil {
		return false, err
	}
	defer func() { _ = resp.Body.Close() }()

	var parsed struct {
		ReturnCode    string `json:"returnCode"`
		ReturnMessage string `json:"returnMessage"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&parsed); err != nil {
		return false, err
	}
	if parsed.ReturnCode != "0000" {
		return false, fmt.Errorf("linepay confirm error %s: %s", parsed.ReturnCode, parsed.ReturnMessage)
	}
	return true, nil
}

func (l *LinePayProvider) VerifyWebhook(ctx context.Context, cfg Config, r *http.Request) (WebhookResult, error) {
	txID := strings.TrimSpace(r.URL.Query().Get("transactionId"))
	orderID := strings.TrimSpace(r.URL.Query().Get("orderId"))
	amt := strings.TrimSpace(r.URL.Query().Get("amount"))
	cur := strings.TrimSpace(r.URL.Query().Get("currency"))
	if txID == "" || orderID == "" {
		return WebhookResult{}, errors.New("missing linepay transactionId or orderId")
	}
	ok, err := l.ConfirmPayment(ctx, cfg, txID, amt, cur)
	if err != nil {
		return WebhookResult{}, err
	}
	return WebhookResult{
		OrderID:       orderID,
		PaymentMethod: "linepay",
		ProviderTxID:  txID,
		Paid:          ok,
		AckBody:       "OK",
		AckContent:    "text/plain",
	}, nil
}
