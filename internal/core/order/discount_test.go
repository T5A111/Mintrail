package order

import (
	"math/big"
	"reflect"
	"testing"
)

func TestApplyUSDCDiscount(t *testing.T) {
	base := big.NewInt(100_000_000) // $100.00
	if got := ApplyUSDCDiscount(base, 5.0); got.Int64() != 95_000_000 {
		t.Fatalf("5%% off $100 = %d, want 95000000", got.Int64())
	}
	if got := ApplyUSDCDiscount(big.NewInt(29_000_000), 5.0); got.Int64() != 27_550_000 {
		t.Fatalf("5%% off $29 = %d, want 27550000", got.Int64())
	}
	if got := ApplyUSDCDiscount(base, 0); got.Int64() != 100_000_000 {
		t.Fatalf("0%% off = %d, want 100000000", got.Int64())
	}
	// Clamped at 50%
	if got := ApplyUSDCDiscount(base, 80); got.Int64() != 50_000_000 {
		t.Fatalf("clamped 50%% off = %d, want 50000000", got.Int64())
	}
}

func TestSmartRegionRouting(t *testing.T) {
	if got := DetectRegion("zh-TW,zh;q=0.9,en;q=0.8", ""); got != "TW" {
		t.Fatalf("expected TW, got %s", got)
	}
	if got := DetectRegion("zh-CN,zh;q=0.9", ""); got != "CN" {
		t.Fatalf("expected CN, got %s", got)
	}
	if got := DetectRegion("en-US,en;q=0.9", "TW"); got != "TW" {
		t.Fatalf("expected country header TW override, got %s", got)
	}

	enabled := []string{"stripe", "wechat", "ecpay", "linepay", "alipay"}
	tw := RankProvidersForRegion(enabled, "TW")
	if !reflect.DeepEqual(tw[:3], []string{"linepay", "ecpay", "stripe"}) {
		t.Fatalf("unexpected TW order: %v", tw)
	}
	cn := RankProvidersForRegion(enabled, "CN")
	if !reflect.DeepEqual(cn[:2], []string{"wechat", "alipay"}) {
		t.Fatalf("unexpected CN order: %v", cn)
	}
	gl := RankProvidersForRegion(enabled, "GLOBAL")
	if gl[0] != "stripe" {
		t.Fatalf("unexpected GLOBAL top provider: %v", gl)
	}
}
