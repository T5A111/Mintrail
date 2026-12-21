package fx

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"math/big"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/mintrail/mintrail/internal/core/amount"
)

// SupportedCurrencies lists fiat currencies supported for automatic conversion to USDC/USDT.
var SupportedCurrencies = []string{"USD", "TWD", "JPY", "KRW", "CNY", "EUR", "HKD", "GBP", "SGD"}

// fallbackRates holds conservative approximate 1 USD = X fiat rates used only if live FX fetch fails.
var fallbackRates = map[string]float64{
	"USD": 1.0,
	"TWD": 32.5,
	"JPY": 152.0,
	"KRW": 1390.0,
	"CNY": 7.25,
	"EUR": 0.92,
	"HKD": 7.78,
	"GBP": 0.79,
	"SGD": 1.34,
}

type rateCache struct {
	mu        sync.RWMutex
	rates     map[string]float64
	fetchedAt time.Time
	client    *http.Client
}

var defaultCache = &rateCache{
	client: &http.Client{Timeout: 4 * time.Second},
}

// GetRatePerUSD returns how many units of `currency` equal 1 USD.
func GetRatePerUSD(ctx context.Context, currency string) (float64, error) {
	cur := strings.ToUpper(strings.TrimSpace(currency))
	if cur == "" || cur == "USD" {
		return 1.0, nil
	}

	defaultCache.mu.RLock()
	if defaultCache.rates != nil && time.Since(defaultCache.fetchedAt) < 10*time.Minute {
		r, ok := defaultCache.rates[cur]
		defaultCache.mu.RUnlock()
		if ok && r > 0 {
			return r, nil
		}
	} else {
		defaultCache.mu.RUnlock()
	}

	// Refresh live rates from open.er-api.com
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://open.er-api.com/v6/latest/USD", nil)
	if err == nil {
		if resp, doErr := defaultCache.client.Do(req); doErr == nil {
			defer func() { _ = resp.Body.Close() }()
			if resp.StatusCode == http.StatusOK {
				var body struct {
					Result string             `json:"result"`
					Rates  map[string]float64 `json:"rates"`
				}
				if json.NewDecoder(resp.Body).Decode(&body) == nil && len(body.Rates) > 0 {
					defaultCache.mu.Lock()
					defaultCache.rates = body.Rates
					defaultCache.fetchedAt = time.Now()
					defaultCache.mu.Unlock()
					if r, ok := body.Rates[cur]; ok && r > 0 {
						return r, nil
					}
				}
			}
		}
	}

	// Fallback if offline or sandboxed
	if r, ok := fallbackRates[cur]; ok && r > 0 {
		return r, nil
	}
	return 0, fmt.Errorf("不支援的計價幣別: %s", cur)
}

// ConvertToUSDUnits converts a human-readable fiat amount (e.g. "1000" TWD) into
// canonical 6-decimal USDC/USDT base units using math/big integer arithmetic.
func ConvertToUSDUnits(ctx context.Context, amountStr, currency string) (*big.Int, error) {
	cur := strings.ToUpper(strings.TrimSpace(currency))
	if cur == "" || cur == "USD" {
		return amount.ParsePositiveUnits(amountStr, amount.StablecoinDecimals)
	}
	fiatUnits, err := amount.ParsePositiveUnits(amountStr, amount.StablecoinDecimals)
	if err != nil {
		return nil, err
	}
	rate, err := GetRatePerUSD(ctx, cur)
	if err != nil || rate <= 0 {
		return nil, fmt.Errorf("無法取得 %s 匯率: %w", cur, err)
	}
	// Convert rate into integer micro-rate (6 decimal places) for exact big.Int division.
	rateMicro := big.NewInt(int64(math.Round(rate * 1_000_000)))
	if rateMicro.Sign() <= 0 {
		return nil, fmt.Errorf("無效的匯率數值")
	}

	// usdUnits = (fiatUnits * 1_000_000) / rateMicro, rounded to 2 decimal cents (10_000 units)
	scale := big.NewInt(1_000_000)
	num := new(big.Int).Mul(fiatUnits, scale)
	rawUSD := new(big.Int).Quo(num, rateMicro)

	// Round up to nearest $0.01 (10_000 micro-units) so merchants never lose dust on conversion
	cent := big.NewInt(10_000)
	rem := new(big.Int)
	cents, _ := new(big.Int).QuoRem(rawUSD, cent, rem)
	if rem.Sign() > 0 {
		cents.Add(cents, big.NewInt(1))
	}
	if cents.Sign() <= 0 {
		cents.SetInt64(1)
	}
	return new(big.Int).Mul(cents, cent), nil
}

// ConvertFiat converts a decimal fiat amount from fromCurrency to toCurrency using live/cached USD cross rates.
// Zero-decimal currencies (TWD, JPY, KRW) are rounded up to integer units; others are formatted to 2 decimals.
func ConvertFiat(ctx context.Context, amountStr, fromCurrency, toCurrency string) (string, error) {
	from := strings.ToUpper(strings.TrimSpace(fromCurrency))
	to := strings.ToUpper(strings.TrimSpace(toCurrency))
	if from == "" {
		from = "USD"
	}
	if to == "" || from == to {
		return strings.TrimSpace(amountStr), nil
	}
	fromRate, err := GetRatePerUSD(ctx, from)
	if err != nil || fromRate <= 0 {
		return "", fmt.Errorf("unsupported source currency %s: %w", from, err)
	}
	toRate, err := GetRatePerUSD(ctx, to)
	if err != nil || toRate <= 0 {
		return "", fmt.Errorf("unsupported target currency %s: %w", to, err)
	}
	var val float64
	if _, err := fmt.Sscanf(strings.TrimSpace(amountStr), "%f", &val); err != nil || val <= 0 {
		return "", fmt.Errorf("invalid fiat amount %q", amountStr)
	}
	converted := (val / fromRate) * toRate
	if to == "TWD" || to == "JPY" || to == "KRW" {
		return fmt.Sprintf("%d", int64(math.Ceil(converted))), nil
	}
	return fmt.Sprintf("%.2f", math.Ceil(converted*100)/100), nil
}
