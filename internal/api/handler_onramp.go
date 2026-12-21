package api

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/core/amount"
	"github.com/mintrail/mintrail/internal/storage"
)

// OnRampProviderInfo maps supported chain IDs to provider-specific network/asset identifiers.
func buildOnRampURL(provider, apiKey, secretKey, chainID, tokenSymbol, receiveAddress, amountUSD string) (string, error) {
	provider = strings.ToLower(strings.TrimSpace(provider))
	apiKey = strings.TrimSpace(apiKey)
	secretKey = strings.TrimSpace(secretKey)
	tokenSymbol = strings.ToUpper(strings.TrimSpace(tokenSymbol))
	if tokenSymbol == "" {
		tokenSymbol = "USDC"
	}

	if provider == "" {
		return "", fmt.Errorf("刷卡買幣功能尚未啟用")
	}

	spec, ok := chain.FindSpec(chainID)
	if !ok {
		return "", fmt.Errorf("不支援的區塊鏈網路: %s", chainID)
	}
	if spec.IsTestnet && provider != "custom" {
		return "", fmt.Errorf("刷卡買幣僅支援主網（Base / Arbitrum / Polygon），請先切換至主網")
	}

	switch provider {
	case "coinbase":
		if apiKey == "" {
			return "", fmt.Errorf("尚未設定 Coinbase Onramp App ID")
		}
		cbChain := map[string]string{
			"base":     "base",
			"arbitrum": "arbitrum",
			"polygon":  "polygon",
		}[chainID]
		if cbChain == "" {
			return "", fmt.Errorf("Coinbase Onramp 尚未支援此網路: %s", chainID)
		}
		addrMap := map[string][]string{receiveAddress: {cbChain}}
		addrJSON, _ := json.Marshal(addrMap)
		assetsJSON, _ := json.Marshal([]string{tokenSymbol})

		q := url.Values{}
		q.Set("appId", apiKey)
		q.Set("addresses", string(addrJSON))
		q.Set("assets", string(assetsJSON))
		q.Set("defaultAsset", tokenSymbol)
		q.Set("defaultNetwork", cbChain)
		q.Set("presetCryptoAmount", amountUSD)
		return "https://pay.coinbase.com/buy/select-asset?" + q.Encode(), nil

	case "transak":
		if apiKey == "" {
			return "", fmt.Errorf("尚未設定 Transak API Key")
		}
		tkNet := map[string]string{
			"base":     "base",
			"arbitrum": "arbitrum",
			"polygon":  "polygon",
			"bsc":      "bsc",
		}[chainID]
		if tkNet == "" {
			return "", fmt.Errorf("Transak 尚未支援此網路: %s", chainID)
		}
		q := url.Values{}
		q.Set("apiKey", apiKey)
		q.Set("cryptoCurrencyCode", tokenSymbol)
		q.Set("network", tkNet)
		q.Set("walletAddress", receiveAddress)
		q.Set("cryptoAmount", amountUSD)
		q.Set("disableWalletAddressForm", "true")
		return "https://global.transak.com/?" + q.Encode(), nil

	case "moonpay":
		if apiKey == "" {
			return "", fmt.Errorf("尚未設定 MoonPay Publishable API Key")
		}
		mpCode := map[string]map[string]string{
			"base":     {"USDC": "usdc_base"},
			"arbitrum": {"USDC": "usdc_arbitrum", "USDT": "usdt_arbitrum"},
			"polygon":  {"USDC": "usdc_polygon", "USDT": "usdt_polygon"},
			"bsc":      {"USDC": "usdc_bsc", "USDT": "usdt_bsc"},
		}[chainID][tokenSymbol]
		if mpCode == "" {
			return "", fmt.Errorf("MoonPay 尚未支援 %s 上的 %s", spec.Name, tokenSymbol)
		}
		q := url.Values{}
		q.Set("apiKey", apiKey)
		q.Set("currencyCode", mpCode)
		q.Set("walletAddress", receiveAddress)
		q.Set("quoteCurrencyAmount", amountUSD)
		q.Set("lockAmount", "true")

		queryStr := "?" + q.Encode()
		if secretKey != "" {
			mac := hmac.New(sha256.New, []byte(secretKey))
			mac.Write([]byte(queryStr))
			sig := base64.StdEncoding.EncodeToString(mac.Sum(nil))
			queryStr += "&signature=" + url.QueryEscape(sig)
		}
		return "https://buy.moonpay.com" + queryStr, nil

	case "custom":
		if apiKey == "" || (!strings.HasPrefix(apiKey, "https://") && !strings.HasPrefix(apiKey, "http://")) {
			return "", fmt.Errorf("自訂刷卡買幣網址必須以 https:// 開頭")
		}
		replacer := strings.NewReplacer(
			"{address}", url.QueryEscape(receiveAddress),
			"{amount}", url.QueryEscape(amountUSD),
			"{token}", url.QueryEscape(tokenSymbol),
			"{chain}", url.QueryEscape(chainID),
		)
		return replacer.Replace(apiKey), nil

	default:
		return "", fmt.Errorf("不支援的刷卡買幣服務商: %s", provider)
	}
}

func (s *Server) handlePublicOrderOnRamp(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	ord, err := s.DB.GetOrderByID(ctx, chi.URLParam(r, "id"))
	if err != nil {
		mapStorageError(w, err)
		return
	}
	if ord.Status != storage.OrderStatusPending {
		writeError(w, http.StatusBadRequest, "此訂單已不在待付款狀態")
		return
	}

	provider, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingOnRampProvider, "")
	apiKey, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingOnRampAPIKey, "")
	secretKey, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingOnRampSecretKey, "")

	chainID := strings.TrimSpace(r.URL.Query().Get("chain_id"))
	tokenSymbol := strings.TrimSpace(r.URL.Query().Get("token"))
	if chainID == "" {
		chainID = "base"
	}
	if tokenSymbol == "" {
		tokenSymbol = "USDC"
	}

	amt, _ := amount.ParseRawUnits(ord.AmountUnits)
	amountUSD := amount.FormatUnits(amt, amount.StablecoinDecimals)

	targetURL, err := buildOnRampURL(provider, apiKey, secretKey, chainID, tokenSymbol, ord.ReceiveAddress, amountUSD)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"provider": provider,
		"url":      targetURL,
	})
}
