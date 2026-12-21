package provider

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"fmt"
	"html"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"time"
)

// ECPayProvider implements Taiwan ECPay (綠界科技) AIO Checkout with LINE Pay & Credit Card + CheckMacValue SHA256.
type ECPayProvider struct{}

func NewECPayProvider() *ECPayProvider { return &ECPayProvider{} }

func (e *ECPayProvider) ID() string          { return "ecpay" }
func (e *ECPayProvider) DisplayName() string { return "ECPay 綠界科技 (LINE Pay / 信用卡)" }
func (e *ECPayProvider) SecretFields() []string {
	return []string{"hash_key", "hash_iv"}
}

func (e *ECPayProvider) CreateCheckout(_ context.Context, cfg Config, req CheckoutRequest) (CheckoutResult, error) {
	merchantID := cfg.Get("merchant_id")
	hashKey := cfg.Get("hash_key")
	hashIV := cfg.Get("hash_iv")
	if merchantID == "" || hashKey == "" || hashIV == "" {
		return CheckoutResult{}, errors.New("ecpay requires merchant_id, hash_key, and hash_iv")
	}

	amtFloat, err := strconv.ParseFloat(strings.TrimSpace(req.AmountFiat), 64)
	if err != nil || amtFloat <= 0 {
		return CheckoutResult{}, fmt.Errorf("invalid ecpay amount %q", req.AmountFiat)
	}
	totalAmt := strconv.FormatInt(int64(amtFloat+0.5), 10)

	// ECPay MerchantTradeNo max 20 alphanumeric chars; map from OrderID safely and pass full OrderID in CustomField1.
	tradeNo := strings.ReplaceAll(req.OrderID, "_", "")
	if len(tradeNo) > 20 {
		tradeNo = tradeNo[:20]
	}

	choosePayment := cfg.Get("choose_payment")
	if choosePayment == "" {
		choosePayment = "ALL"
	}
	if req.Preferred != "" {
		choosePayment = req.Preferred
	}

	params := map[string]string{
		"MerchantID":        merchantID,
		"MerchantTradeNo":   tradeNo,
		"MerchantTradeDate": time.Now().Format("2006/01/02 15:04:05"),
		"PaymentType":       "aio",
		"TotalAmount":       totalAmt,
		"TradeDesc":         "Mintrail Checkout",
		"ItemName":          req.Title,
		"ReturnURL":         req.NotifyURL,
		"OrderResultURL":    req.ReturnURL,
		"ChoosePayment":     choosePayment,
		"EncryptType":       "1",
		"CustomField1":      req.OrderID,
	}
	params["CheckMacValue"] = ComputeECPayCheckMacValue(params, hashKey, hashIV)

	endpoint := "https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5"
	if cfg.Sandbox {
		endpoint = "https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5"
	}

	var form strings.Builder
	form.WriteString(`<form id="ecpay-form" method="POST" action="` + html.EscapeString(endpoint) + `">`)
	for k, v := range params {
		form.WriteString(`<input type="hidden" name="` + html.EscapeString(k) + `" value="` + html.EscapeString(v) + `" />`)
	}
	form.WriteString(`</form>`)

	return CheckoutResult{
		ProviderID:    e.ID(),
		PaymentMethod: "ecpay_linepay",
		ActionType:    "form_html",
		FormHTML:      form.String(),
		ProviderRef:   tradeNo,
	}, nil
}

func (e *ECPayProvider) VerifyWebhook(_ context.Context, cfg Config, r *http.Request) (WebhookResult, error) {
	hashKey := cfg.Get("hash_key")
	hashIV := cfg.Get("hash_iv")
	if hashKey == "" || hashIV == "" {
		return WebhookResult{}, errors.New("ecpay hash_key/hash_iv not configured")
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
	given := strings.ToUpper(strings.TrimSpace(params["CheckMacValue"]))
	expected := ComputeECPayCheckMacValue(params, hashKey, hashIV)
	if given == "" || subtle.ConstantTimeCompare([]byte(given), []byte(expected)) != 1 {
		return WebhookResult{}, errors.New("invalid ECPay CheckMacValue")
	}

	orderID := strings.TrimSpace(params["CustomField1"])
	if orderID == "" {
		orderID = strings.TrimSpace(params["MerchantTradeNo"])
	}
	method := "ecpay_credit"
	if strings.Contains(strings.ToLower(params["PaymentType"]), "line") {
		method = "ecpay_linepay"
	}
	return WebhookResult{
		OrderID:       orderID,
		PaymentMethod: method,
		ProviderTxID:  params["TradeNo"],
		Paid:          params["RtnCode"] == "1",
		AckBody:       "1|OK",
		AckContent:    "text/plain",
	}, nil
}

// ComputeECPayCheckMacValue implements ECPay's SHA-256 CheckMacValue specification.
func ComputeECPayCheckMacValue(params map[string]string, hashKey, hashIV string) string {
	keys := make([]string, 0, len(params))
	for k := range params {
		if strings.EqualFold(k, "CheckMacValue") {
			continue
		}
		keys = append(keys, k)
	}
	sort.Slice(keys, func(i, j int) bool {
		return strings.ToLower(keys[i]) < strings.ToLower(keys[j])
	})

	var sb strings.Builder
	sb.WriteString("HashKey=")
	sb.WriteString(hashKey)
	for _, k := range keys {
		sb.WriteByte('&')
		sb.WriteString(k)
		sb.WriteByte('=')
		sb.WriteString(params[k])
	}
	sb.WriteString("&HashIV=")
	sb.WriteString(hashIV)

	encoded := strings.ToLower(url.QueryEscape(sb.String()))
	// ECPay .NET UrlEncode compatibility replacements
	replacer := strings.NewReplacer(
		"%2d", "-",
		"%5f", "_",
		"%2e", ".",
		"%21", "!",
		"%2a", "*",
		"%28", "(",
		"%29", ")",
		"%20", "+",
	)
	encoded = replacer.Replace(encoded)
	sum := sha256.Sum256([]byte(encoded))
	return strings.ToUpper(hex.EncodeToString(sum[:]))
}
