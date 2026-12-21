package order

import (
	"math/big"
	"sort"
	"strconv"
	"strings"
)

// ApplyUSDCDiscount computes the discounted USDC atomic units (6 decimals) from base units
// and a percentage discount (e.g. 5.0 -> 5% off). Clamps percent to [0, 50].
func ApplyUSDCDiscount(baseUnits *big.Int, discountPercent float64) *big.Int {
	if baseUnits == nil || baseUnits.Sign() <= 0 {
		return big.NewInt(0)
	}
	if discountPercent <= 0 {
		return new(big.Int).Set(baseUnits)
	}
	if discountPercent > 50 {
		discountPercent = 50
	}
	// Convert percentage to basis points * 100 (precision 0.01% -> 10000 = 100.00%)
	bps := int64(discountPercent*100 + 0.5)
	if bps <= 0 {
		return new(big.Int).Set(baseUnits)
	}
	factor := big.NewInt(10000 - bps)
	out := new(big.Int).Mul(baseUnits, factor)
	out.Div(out, big.NewInt(10000))
	if out.Sign() <= 0 {
		return big.NewInt(1)
	}
	return out
}

// ParseDiscountPercent parses a decimal string like "5" or "5.5" into a safe [0, 50] float64.
func ParseDiscountPercent(raw string) float64 {
	v, err := strconv.ParseFloat(strings.TrimSpace(raw), 64)
	if err != nil || v <= 0 {
		return 0
	}
	if v > 50 {
		return 50
	}
	return v
}

// DetectRegion resolves a normalized region bucket ("TW", "CN", or "GLOBAL") from
// explicit country headers (CF-IPCountry / X-Country-Code) and Accept-Language.
func DetectRegion(acceptLanguage, countryHeader string) string {
	cc := strings.ToUpper(strings.TrimSpace(countryHeader))
	switch cc {
	case "TW":
		return "TW"
	case "CN", "HK", "MO":
		return "CN"
	}
	lang := strings.ToLower(strings.TrimSpace(acceptLanguage))
	if strings.Contains(lang, "zh-tw") || strings.Contains(lang, "zh-hant") {
		return "TW"
	}
	if strings.Contains(lang, "zh-cn") || strings.Contains(lang, "zh-hans") || strings.HasPrefix(lang, "zh") {
		return "CN"
	}
	return "GLOBAL"
}

// RankProvidersForRegion sorts enabled fiat provider IDs by buyer region preference.
// - TW: LINE Pay -> ECPay -> NewebPay -> Stripe/Global -> WeChat/Alipay
// - CN: WeChat -> Alipay -> EPay -> Stripe/Global -> LINE Pay
// - GLOBAL: Stripe -> Polar -> Creem -> PayPal -> LINE Pay -> Alipay -> WeChat
func RankProvidersForRegion(enabled []string, region string) []string {
	var priority []string
	switch strings.ToUpper(region) {
	case "TW":
		priority = []string{"linepay", "ecpay", "newebpay", "stripe", "paypal", "polar", "creem", "alipay", "wechat", "epay"}
	case "CN":
		priority = []string{"wechat", "alipay", "epay", "stripe", "paypal", "polar", "creem", "linepay", "ecpay", "newebpay"}
	default:
		priority = []string{"stripe", "polar", "creem", "paypal", "linepay", "ecpay", "newebpay", "alipay", "wechat", "epay"}
	}
	rank := make(map[string]int, len(priority))
	for i, id := range priority {
		rank[id] = i
	}

	out := make([]string, len(enabled))
	copy(out, enabled)
	sort.SliceStable(out, func(i, j int) bool {
		ri, okI := rank[out[i]]
		if !okI {
			ri = 999
		}
		rj, okJ := rank[out[j]]
		if !okJ {
			rj = 999
		}
		return ri < rj
	})
	return out
}
