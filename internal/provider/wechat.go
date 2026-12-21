package provider

import (
	"bytes"
	"context"
	"crypto"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// WeChatProvider implements WeChat Pay API v3 Native QR Checkout & AES-256-GCM callback decryption.
type WeChatProvider struct {
	httpClient *http.Client
}

func NewWeChatProvider() *WeChatProvider {
	return &WeChatProvider{httpClient: &http.Client{Timeout: 12 * time.Second}}
}

func (w *WeChatProvider) ID() string          { return "wechat" }
func (w *WeChatProvider) DisplayName() string { return "WeChat Pay (微信支付)" }
func (w *WeChatProvider) SecretFields() []string {
	return []string{"apiv3_key", "private_key_pem"}
}

func (w *WeChatProvider) CreateCheckout(ctx context.Context, cfg Config, req CheckoutRequest) (CheckoutResult, error) {
	mchID := cfg.Get("mch_id")
	appID := cfg.Get("app_id")
	serialNo := cfg.Get("cert_serial_no")
	privPEM := cfg.Get("private_key_pem")
	if mchID == "" || appID == "" || serialNo == "" || privPEM == "" {
		return CheckoutResult{}, errors.New("wechat pay requires mch_id, app_id, cert_serial_no, and private_key_pem")
	}
	cents, err := parseAmountCents(req.AmountFiat)
	if err != nil || cents <= 0 {
		return CheckoutResult{}, fmt.Errorf("invalid wechat amount: %w", err)
	}
	cur := strings.ToUpper(req.Currency)
	if cur == "" {
		cur = "CNY"
	}

	payload := map[string]any{
		"appid":        appID,
		"mchid":        mchID,
		"description":  req.Title,
		"out_trade_no": req.OrderID,
		"notify_url":   req.NotifyURL,
		"amount": map[string]any{
			"total":    cents,
			"currency": cur,
		},
	}
	bodyBytes, _ := json.Marshal(payload)

	const apiPath = "/v3/pay/transactions/native"
	authHeader, err := BuildWeChatV3AuthHeader(mchID, serialNo, privPEM, http.MethodPost, apiPath, string(bodyBytes))
	if err != nil {
		return CheckoutResult{}, fmt.Errorf("sign wechat v3 request: %w", err)
	}

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://api.mch.weixin.qq.com"+apiPath, bytes.NewReader(bodyBytes))
	if err != nil {
		return CheckoutResult{}, err
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Accept", "application/json")
	httpReq.Header.Set("Authorization", authHeader)

	resp, err := w.httpClient.Do(httpReq)
	if err != nil {
		return CheckoutResult{}, fmt.Errorf("wechat native request: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()

	var parsed struct {
		CodeURL string `json:"code_url"`
		Message string `json:"message"`
	}
	_ = json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&parsed)
	if resp.StatusCode >= 300 || parsed.CodeURL == "" {
		return CheckoutResult{}, fmt.Errorf("wechat native API HTTP %d: %s", resp.StatusCode, parsed.Message)
	}
	return CheckoutResult{
		ProviderID:    w.ID(),
		PaymentMethod: "wechat_native",
		ActionType:    "qr",
		QRCodeURL:     parsed.CodeURL,
		ProviderRef:   req.OrderID,
	}, nil
}

func (w *WeChatProvider) VerifyWebhook(_ context.Context, cfg Config, r *http.Request) (WebhookResult, error) {
	apiV3Key := cfg.Get("apiv3_key")
	if len(apiV3Key) != 32 {
		return WebhookResult{}, errors.New("wechat apiv3_key must be 32 bytes")
	}
	rawBody, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if err != nil {
		return WebhookResult{}, err
	}

	// Optional platform public key signature verification when platform_public_key_pem is configured.
	if platPub := cfg.Get("platform_public_key_pem"); platPub != "" {
		ts := r.Header.Get("Wechatpay-Timestamp")
		nonce := r.Header.Get("Wechatpay-Nonce")
		sig := r.Header.Get("Wechatpay-Signature")
		if err := VerifyWeChatV3Signature(platPub, ts, nonce, rawBody, sig); err != nil {
			return WebhookResult{}, fmt.Errorf("wechat webhook signature invalid: %w", err)
		}
	}

	var envelope struct {
		EventType string `json:"event_type"`
		Resource  struct {
			Ciphertext     string `json:"ciphertext"`
			AssociatedData string `json:"associated_data"`
			Nonce          string `json:"nonce"`
		} `json:"resource"`
	}
	if err := json.Unmarshal(rawBody, &envelope); err != nil {
		return WebhookResult{}, fmt.Errorf("decode wechat webhook: %w", err)
	}
	plain, err := DecryptWeChatV3Resource(apiV3Key, envelope.Resource.Nonce, envelope.Resource.AssociatedData, envelope.Resource.Ciphertext)
	if err != nil {
		return WebhookResult{}, fmt.Errorf("decrypt wechat resource: %w", err)
	}
	var tx struct {
		OutTradeNo    string `json:"out_trade_no"`
		TransactionID string `json:"transaction_id"`
		TradeState    string `json:"trade_state"`
	}
	if err := json.Unmarshal(plain, &tx); err != nil {
		return WebhookResult{}, err
	}
	return WebhookResult{
		OrderID:       tx.OutTradeNo,
		PaymentMethod: "wechat_native",
		ProviderTxID:  tx.TransactionID,
		Paid:          tx.TradeState == "SUCCESS",
		AckBody:       `{"code":"SUCCESS","message":"OK"}`,
		AckContent:    "application/json",
	}, nil
}

// BuildWeChatV3AuthHeader creates a WECHATPAY2-SHA256-RSA2048 Authorization header.
func BuildWeChatV3AuthHeader(mchID, serialNo, privPEM, method, canonicalURL, body string) (string, error) {
	privKey, err := parseRSAPrivateKeyPEM(privPEM)
	if err != nil {
		return "", err
	}
	nonceBytes := make([]byte, 16)
	_, _ = rand.Read(nonceBytes)
	nonce := hex.EncodeToString(nonceBytes)
	ts := fmt.Sprintf("%d", time.Now().Unix())
	msg := fmt.Sprintf("%s\n%s\n%s\n%s\n%s\n", method, canonicalURL, ts, nonce, body)
	hashed := sha256.Sum256([]byte(msg))
	sig, err := rsa.SignPKCS1v15(rand.Reader, privKey, crypto.SHA256, hashed[:])
	if err != nil {
		return "", err
	}
	return fmt.Sprintf(
		`WECHATPAY2-SHA256-RSA2048 mchid="%s",nonce_str="%s",signature="%s",timestamp="%s",serial_no="%s"`,
		mchID, nonce, base64.StdEncoding.EncodeToString(sig), ts, serialNo,
	), nil
}

// VerifyWeChatV3Signature verifies the Wechatpay-Signature RSA-SHA256 header.
func VerifyWeChatV3Signature(pubPEM, timestamp, nonce string, body []byte, sigB64 string) error {
	pubKey, err := parseRSAPublicKeyPEM(pubPEM)
	if err != nil {
		return err
	}
	sig, err := base64.StdEncoding.DecodeString(strings.TrimSpace(sigB64))
	if err != nil {
		return err
	}
	msg := fmt.Sprintf("%s\n%s\n%s\n", timestamp, nonce, string(body))
	hashed := sha256.Sum256([]byte(msg))
	return rsa.VerifyPKCS1v15(pubKey, crypto.SHA256, hashed[:], sig)
}

// DecryptWeChatV3Resource decrypts an AEAD_AES_256_GCM WeChat Pay API v3 callback payload.
func DecryptWeChatV3Resource(apiV3Key, nonce, associatedData, ciphertextB64 string) ([]byte, error) {
	raw, err := base64.StdEncoding.DecodeString(strings.TrimSpace(ciphertextB64))
	if err != nil {
		return nil, err
	}
	block, err := aes.NewCipher([]byte(apiV3Key))
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	return gcm.Open(nil, []byte(nonce), raw, []byte(associatedData))
}

func parseRSAPrivateKeyPEM(pemStr string) (*rsa.PrivateKey, error) {
	block, _ := pem.Decode([]byte(strings.TrimSpace(pemStr)))
	if block == nil {
		return nil, errors.New("invalid RSA private key PEM")
	}
	if k, err := x509.ParsePKCS8PrivateKey(block.Bytes); err == nil {
		if rk, ok := k.(*rsa.PrivateKey); ok {
			return rk, nil
		}
	}
	if rk, err := x509.ParsePKCS1PrivateKey(block.Bytes); err == nil {
		return rk, nil
	}
	return nil, errors.New("unsupported RSA private key format")
}

func parseRSAPublicKeyPEM(pemStr string) (*rsa.PublicKey, error) {
	block, _ := pem.Decode([]byte(strings.TrimSpace(pemStr)))
	if block == nil {
		return nil, errors.New("invalid RSA public key PEM")
	}
	if cert, err := x509.ParseCertificate(block.Bytes); err == nil {
		if rk, ok := cert.PublicKey.(*rsa.PublicKey); ok {
			return rk, nil
		}
	}
	if pub, err := x509.ParsePKIXPublicKey(block.Bytes); err == nil {
		if rk, ok := pub.(*rsa.PublicKey); ok {
			return rk, nil
		}
	}
	if rk, err := x509.ParsePKCS1PublicKey(block.Bytes); err == nil {
		return rk, nil
	}
	return nil, errors.New("unsupported RSA public key format")
}
