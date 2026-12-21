package provider

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/pem"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestWeChatV3AESGCMDecrypt(t *testing.T) {
	apiV3Key := "12345678901234567890123456789012" // 32 bytes
	nonce := "123456789012"                        // 12 bytes
	aad := "transaction"
	plain := `{"out_trade_no":"ord_test_1","transaction_id":"wx_tx_999","trade_state":"SUCCESS"}`

	block, _ := aes.NewCipher([]byte(apiV3Key))
	gcm, _ := cipher.NewGCM(block)
	ct := gcm.Seal(nil, []byte(nonce), []byte(plain), []byte(aad))
	got, err := DecryptWeChatV3Resource(apiV3Key, nonce, aad, base64.StdEncoding.EncodeToString(ct))
	if err != nil {
		t.Fatal(err)
	}
	if string(got) != plain {
		t.Fatalf("got %q, want %q", string(got), plain)
	}
}

func TestAlipayRSA2SignAndVerify(t *testing.T) {
	priv, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	privPEM := string(pem.EncodeToMemory(&pem.Block{Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(priv)}))
	pubBytes, _ := x509.MarshalPKIXPublicKey(&priv.PublicKey)
	pubPEM := string(pem.EncodeToMemory(&pem.Block{Type: "PUBLIC KEY", Bytes: pubBytes}))

	params := map[string]string{
		"out_trade_no": "ord_alipay_1",
		"trade_no":     "202612130001",
		"trade_status": "TRADE_SUCCESS",
		"total_amount": "29.00",
	}
	sig, err := SignAlipayRSA2(params, privPEM)
	if err != nil {
		t.Fatal(err)
	}
	params["sign"] = sig
	params["sign_type"] = "RSA2"
	if err := VerifyAlipayRSA2(params, pubPEM); err != nil {
		t.Fatalf("VerifyAlipayRSA2 failed: %v", err)
	}
	params["total_amount"] = "0.01"
	if err := VerifyAlipayRSA2(params, pubPEM); err == nil {
		t.Fatal("expected tampered Alipay payload to fail verification")
	}
}

func TestLinePaySignature(t *testing.T) {
	sig := ComputeLinePaySignature("secret123", "/v3/payments/request", `{"amount":100}`, "nonce1")
	if sig == "" {
		t.Fatal("empty LINE Pay signature")
	}
	sig2 := ComputeLinePaySignature("secret123", "/v3/payments/request", `{"amount":100}`, "nonce1")
	if sig != sig2 {
		t.Fatal("non-deterministic LINE Pay signature")
	}
}

func TestECPayCheckMacValueAndNewebPayCrypto(t *testing.T) {
	params := map[string]string{
		"MerchantID":      "3002607",
		"MerchantTradeNo": "ord12345",
		"RtnCode":         "1",
		"TradeNo":         "ec_999",
		"CustomField1":    "ord_12345",
	}
	mac := ComputeECPayCheckMacValue(params, "pwFHCqoQZGmho4w6", "EkRm7iFT261dpevs")
	if len(mac) != 64 {
		t.Fatalf("expected 64-char SHA256 CheckMacValue, got %q", mac)
	}

	// NewebPay round-trip
	hk := "12345678901234567890123456789012"
	hiv := "1234567890123456"
	payload := `{"Status":"SUCCESS","Result":{"MerchantOrderNo":"ord1","TradeNo":"nw_1","PaymentType":"LINEPAY"}}`
	enc, err := EncryptNewebPayTradeInfo(payload, hk, hiv)
	if err != nil {
		t.Fatal(err)
	}
	dec, err := DecryptNewebPayTradeInfo(enc, hk, hiv)
	if err != nil || dec != payload {
		t.Fatalf("newebpay decrypt mismatch: err=%v dec=%q", err, dec)
	}
	sha := ComputeNewebPayTradeSha(enc, hk, hiv)
	if len(sha) != 64 {
		t.Fatalf("expected 64-char TradeSha, got %q", sha)
	}
}

func TestStripeAndCreemWebhookVerify(t *testing.T) {
	secret := "whsec_test_123"
	body := `{"type":"checkout.session.completed","data":{"object":{"id":"cs_1","client_reference_id":"ord_st_1","payment_status":"paid"}}}`
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte("1700000000." + body))
	sig := "t=1700000000,v1=" + hex.EncodeToString(mac.Sum(nil))
	if !VerifyStripeSignature(sig, []byte(body), secret) {
		t.Fatal("expected valid Stripe signature")
	}

	creemBody := `{"eventType":"checkout.completed","object":{"id":"chk_1","request_id":"ord_cr_1"}}`
	cmac := hmac.New(sha256.New, []byte(secret))
	cmac.Write([]byte(creemBody))
	req := httptest.NewRequest(http.MethodPost, "/api/v1/webhooks/creem", strings.NewReader(creemBody))
	req.Header.Set("creem-signature", hex.EncodeToString(cmac.Sum(nil)))
	res, err := NewCreemProvider().VerifyWebhook(req.Context(), Config{Fields: map[string]string{"webhook_secret": secret}}, req)
	if err != nil || !res.Paid || res.OrderID != "ord_cr_1" {
		t.Fatalf("creem webhook failed: res=%+v err=%v", res, err)
	}
}
