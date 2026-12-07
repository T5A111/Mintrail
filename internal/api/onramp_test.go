package api

import (
	"strings"
	"testing"
)

func TestBuildOnRampURL(t *testing.T) {
	addr := "0x1111111111111111111111111111111111111111"

	// 1. Coinbase Onramp on Base USDC
	cbURL, err := buildOnRampURL("coinbase", "cb-app-123", "", "base", "USDC", addr, "99.00")
	if err != nil {
		t.Fatalf("coinbase build failed: %v", err)
	}
	if !strings.HasPrefix(cbURL, "https://pay.coinbase.com/buy/select-asset?") ||
		!strings.Contains(cbURL, "appId=cb-app-123") ||
		!strings.Contains(cbURL, "presetCryptoAmount=99.00") {
		t.Fatalf("unexpected coinbase URL: %s", cbURL)
	}

	// 2. Transak on Arbitrum USDT
	tkURL, err := buildOnRampURL("transak", "tk-key-456", "", "arbitrum", "USDT", addr, "49.50")
	if err != nil {
		t.Fatalf("transak build failed: %v", err)
	}
	if !strings.HasPrefix(tkURL, "https://global.transak.com/?") ||
		!strings.Contains(tkURL, "network=arbitrum") ||
		!strings.Contains(tkURL, "cryptoCurrencyCode=USDT") ||
		!strings.Contains(tkURL, "disableWalletAddressForm=true") {
		t.Fatalf("unexpected transak URL: %s", tkURL)
	}

	// 3. MoonPay with HMAC-SHA256 signature
	mpURL, err := buildOnRampURL("moonpay", "pk_live_123", "sk_live_secret", "polygon", "USDC", addr, "29.00")
	if err != nil {
		t.Fatalf("moonpay build failed: %v", err)
	}
	if !strings.HasPrefix(mpURL, "https://buy.moonpay.com?") ||
		!strings.Contains(mpURL, "currencyCode=usdc_polygon") ||
		!strings.Contains(mpURL, "&signature=") {
		t.Fatalf("unexpected moonpay URL: %s", mpURL)
	}

	// 4. Custom template
	customURL, err := buildOnRampURL("custom", "https://onramp.example.com/?to={address}&amt={amount}&t={token}&c={chain}", "", "base-sepolia", "USDC", addr, "10.00")
	if err != nil {
		t.Fatalf("custom build failed: %v", err)
	}
	if !strings.Contains(customURL, "to="+addr) || !strings.Contains(customURL, "amt=10.00") {
		t.Fatalf("unexpected custom URL: %s", customURL)
	}

	// 5. Testnet rejected for standard providers
	if _, err := buildOnRampURL("coinbase", "cb-app-123", "", "base-sepolia", "USDC", addr, "10.00"); err == nil {
		t.Fatal("expected testnet to be rejected for coinbase onramp")
	}
}
