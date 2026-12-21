package provider

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

// NewebPayProvider implements Taiwan NewebPay (藍新金流) MPG AES-256-CBC + SHA-256 (LINE Pay & Credit Card).
type NewebPayProvider struct{}

func NewNewebPayProvider() *NewebPayProvider { return &NewebPayProvider{} }

func (n *NewebPayProvider) ID() string          { return "newebpay" }
func (n *NewebPayProvider) DisplayName() string { return "NewebPay 藍新金流 (LINE Pay / 信用卡)" }
func (n *NewebPayProvider) SecretFields() []string {
	return []string{"hash_key", "hash_iv"}
}

func (n *NewebPayProvider) CreateCheckout(_ context.Context, cfg Config, req CheckoutRequest) (CheckoutResult, error) {
	merchantID := cfg.Get("merchant_id")
	hashKey := cfg.Get("hash_key")
	hashIV := cfg.Get("hash_iv")
	if merchantID == "" || len(hashKey) != 32 || len(hashIV) != 16 {
		return CheckoutResult{}, errors.New("newebpay requires merchant_id, 32-byte hash_key, and 16-byte hash_iv")
	}

	amtFloat, err := strconv.ParseFloat(strings.TrimSpace(req.AmountFiat), 64)
	if err != nil || amtFloat <= 0 {
		return CheckoutResult{}, fmt.Errorf("invalid newebpay amount %q", req.AmountFiat)
	}
	amtInt := strconv.FormatInt(int64(amtFloat+0.5), 10)

	orderNo := strings.ReplaceAll(req.OrderID, "_", "")
	if len(orderNo) > 30 {
		orderNo = orderNo[:30]
	}

	q := url.Values{}
	q.Set("MerchantID", merchantID)
	q.Set("RespondType", "JSON")
	q.Set("TimeStamp", strconv.FormatInt(time.Now().Unix(), 10))
	q.Set("Version", "2.0")
	q.Set("MerchantOrderNo", orderNo)
	q.Set("Amt", amtInt)
	q.Set("ItemDesc", req.Title)
	q.Set("NotifyURL", req.NotifyURL)
	q.Set("ReturnURL", req.ReturnURL)
	q.Set("OrderComment", req.OrderID)
	q.Set("CREDIT", "1")
	q.Set("LINEPAY", "1")
	if req.BuyerEmail != "" {
		q.Set("Email", req.BuyerEmail)
	}

	tradeInfo, err := EncryptNewebPayTradeInfo(q.Encode(), hashKey, hashIV)
	if err != nil {
		return CheckoutResult{}, err
	}
	tradeSha := ComputeNewebPayTradeSha(tradeInfo, hashKey, hashIV)

	endpoint := "https://core.newebpay.com/MPG/mpg_gateway"
	if cfg.Sandbox {
		endpoint = "https://ccore.newebpay.com/MPG/mpg_gateway"
	}

	var form strings.Builder
	form.WriteString(`<form id="newebpay-form" method="POST" action="` + html.EscapeString(endpoint) + `">`)
	form.WriteString(`<input type="hidden" name="MerchantID" value="` + html.EscapeString(merchantID) + `" />`)
	form.WriteString(`<input type="hidden" name="TradeInfo" value="` + html.EscapeString(tradeInfo) + `" />`)
	form.WriteString(`<input type="hidden" name="TradeSha" value="` + html.EscapeString(tradeSha) + `" />`)
	form.WriteString(`<input type="hidden" name="Version" value="2.0" />`)
	form.WriteString(`</form>`)

	return CheckoutResult{
		ProviderID:    n.ID(),
		PaymentMethod: "newebpay_linepay",
		ActionType:    "form_html",
		FormHTML:      form.String(),
		ProviderRef:   orderNo,
	}, nil
}

func (n *NewebPayProvider) VerifyWebhook(_ context.Context, cfg Config, r *http.Request) (WebhookResult, error) {
	hashKey := cfg.Get("hash_key")
	hashIV := cfg.Get("hash_iv")
	if len(hashKey) != 32 || len(hashIV) != 16 {
		return WebhookResult{}, errors.New("newebpay hash_key/hash_iv invalid")
	}
	if err := r.ParseForm(); err != nil {
		return WebhookResult{}, err
	}
	tradeInfo := strings.TrimSpace(r.FormValue("TradeInfo"))
	tradeSha := strings.ToUpper(strings.TrimSpace(r.FormValue("TradeSha")))
	expectedSha := ComputeNewebPayTradeSha(tradeInfo, hashKey, hashIV)
	if tradeInfo == "" || subtle.ConstantTimeCompare([]byte(tradeSha), []byte(expectedSha)) != 1 {
		return WebhookResult{}, errors.New("invalid NewebPay TradeSha")
	}

	plain, err := DecryptNewebPayTradeInfo(tradeInfo, hashKey, hashIV)
	if err != nil {
		return WebhookResult{}, fmt.Errorf("decrypt newebpay TradeInfo: %w", err)
	}
	var payload struct {
		Status string `json:"Status"`
		Result struct {
			MerchantOrderNo string `json:"MerchantOrderNo"`
			TradeNo         string `json:"TradeNo"`
			PaymentType     string `json:"PaymentType"`
			OrderComment    string `json:"OrderComment"`
		} `json:"Result"`
	}
	if err := json.Unmarshal([]byte(plain), &payload); err != nil {
		return WebhookResult{}, err
	}
	orderID := strings.TrimSpace(payload.Result.OrderComment)
	if orderID == "" {
		orderID = strings.TrimSpace(payload.Result.MerchantOrderNo)
	}
	method := "newebpay_credit"
	if strings.Contains(strings.ToUpper(payload.Result.PaymentType), "LINE") {
		method = "newebpay_linepay"
	}
	return WebhookResult{
		OrderID:       orderID,
		PaymentMethod: method,
		ProviderTxID:  payload.Result.TradeNo,
		Paid:          payload.Status == "SUCCESS",
		AckBody:       "OK",
		AckContent:    "text/plain",
	}, nil
}

// EncryptNewebPayTradeInfo performs AES-256-CBC with PKCS7 padding and returns lowercase hex.
func EncryptNewebPayTradeInfo(plaintext, hashKey, hashIV string) (string, error) {
	block, err := aes.NewCipher([]byte(hashKey))
	if err != nil {
		return "", err
	}
	padLen := aes.BlockSize - (len(plaintext) % aes.BlockSize)
	padded := append([]byte(plaintext), bytes.Repeat([]byte{byte(padLen)}, padLen)...)
	out := make([]byte, len(padded))
	cipher.NewCBCEncrypter(block, []byte(hashIV)).CryptBlocks(out, padded)
	return hex.EncodeToString(out), nil
}

// DecryptNewebPayTradeInfo reverses EncryptNewebPayTradeInfo and strips PKCS7 padding.
func DecryptNewebPayTradeInfo(hexCipher, hashKey, hashIV string) (string, error) {
	raw, err := hex.DecodeString(strings.TrimSpace(hexCipher))
	if err != nil || len(raw) == 0 || len(raw)%aes.BlockSize != 0 {
		return "", errors.New("invalid newebpay ciphertext")
	}
	block, err := aes.NewCipher([]byte(hashKey))
	if err != nil {
		return "", err
	}
	plain := make([]byte, len(raw))
	cipher.NewCBCDecrypter(block, []byte(hashIV)).CryptBlocks(plain, raw)
	padLen := int(plain[len(plain)-1])
	if padLen <= 0 || padLen > aes.BlockSize || padLen > len(plain) {
		return "", errors.New("invalid PKCS7 padding")
	}
	return string(plain[:len(plain)-padLen]), nil
}

// ComputeNewebPayTradeSha computes SHA256("HashKey=<key>&<tradeInfo>&HashIV=<iv>") uppercase hex.
func ComputeNewebPayTradeSha(tradeInfo, hashKey, hashIV string) string {
	raw := fmt.Sprintf("HashKey=%s&%s&HashIV=%s", hashKey, tradeInfo, hashIV)
	sum := sha256.Sum256([]byte(raw))
	return strings.ToUpper(hex.EncodeToString(sum[:]))
}
