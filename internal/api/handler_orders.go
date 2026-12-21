package api

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/core/amount"
	"github.com/mintrail/mintrail/internal/core/fx"
	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/storage"
)

type publicFiatProvider struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Region string `json:"region"`
}

type orderResponse struct {
	ID                  string               `json:"id"`
	ExternalID          string               `json:"external_id,omitempty"`
	PaymentLinkID       string               `json:"payment_link_id,omitempty"`
	Title               string               `json:"title"`
	AmountUSD           string               `json:"amount_usd"`
	AmountUnits         string               `json:"amount_units"`
	FiatAmount          string               `json:"fiat_amount,omitempty"`
	FiatCurrency        string               `json:"fiat_currency,omitempty"`
	USDCDiscountPercent float64              `json:"usdc_discount_percent,omitempty"`
	PaymentMethod       string               `json:"payment_method,omitempty"`
	ReceivedUSD         string               `json:"received_usd"`
	Status              string               `json:"status"`
	ReceiveAddress      string               `json:"receive_address"`
	PaidChainID         string               `json:"paid_chain_id,omitempty"`
	PaidToken           string               `json:"paid_token,omitempty"`
	PaidTxHash          string               `json:"paid_tx_hash,omitempty"`
	RedirectURL         string               `json:"redirect_url,omitempty"`
	StoreName           string               `json:"store_name,omitempty"`
	StoreLogoURL        string               `json:"store_logo_url,omitempty"`
	StorePrimaryColor   string               `json:"store_primary_color,omitempty"`
	BillingIntervalDays int                  `json:"billing_interval_days,omitempty"`
	CheckoutURL         string               `json:"checkout_url"`
	PayURL              string               `json:"pay_url"`
	DetectedRegion      string               `json:"detected_region,omitempty"`
	FiatProviders       []publicFiatProvider `json:"fiat_providers,omitempty"`
	ExpiresAt           time.Time            `json:"expires_at"`
	PaidAt              *time.Time           `json:"paid_at,omitempty"`
	CreatedAt           time.Time            `json:"created_at"`
}

func (s *Server) toOrderResponse(o storage.Order) orderResponse {
	amt, _ := amount.ParseRawUnits(o.AmountUnits)
	rec, _ := amount.ParseRawUnits(o.ReceivedUnits)
	base := strings.TrimRight(s.BaseURL, "/")
	var storeID, storeName, storeLogoURL, storePrimaryColor string
	var billingDays int
	if o.PaymentLinkID != "" && s.DB != nil {
		if lnk, err := s.DB.GetPaymentLinkByID(context.Background(), o.PaymentLinkID); err == nil {
			billingDays = lnk.BillingIntervalDays
			storeID = strings.TrimSpace(lnk.StoreID)
		}
	}
	if storeID == "" && strings.TrimSpace(o.MetadataJSON) != "" {
		var meta struct {
			StoreID string `json:"store_id"`
		}
		if json.Unmarshal([]byte(o.MetadataJSON), &meta) == nil {
			storeID = strings.TrimSpace(meta.StoreID)
		}
	}
	if storeID != "" && s.DB != nil {
		_ = s.DB.QueryRowContext(
			context.Background(),
			`SELECT name, logo_url, primary_color FROM pro_stores WHERE id = ?`,
			storeID,
		).Scan(&storeName, &storeLogoURL, &storePrimaryColor)
	}
	var fiatAmt, fiatCur, paymentMethod string
	var discountPct float64
	if s.DB != nil {
		fiatAmt, fiatCur, discountPct, paymentMethod = s.DB.GetOrderPricingMetadata(context.Background(), o.ID)
	}
	if fiatAmt == "" {
		fiatAmt = amount.FormatUnits(amt, amount.StablecoinDecimals)
	}
	if fiatCur == "" {
		fiatCur = "USD"
	}

	return orderResponse{
		ID:                  o.ID,
		ExternalID:          o.ExternalID,
		PaymentLinkID:       o.PaymentLinkID,
		Title:               o.Title,
		AmountUSD:           amount.FormatUnits(amt, amount.StablecoinDecimals),
		AmountUnits:         o.AmountUnits,
		FiatAmount:          fiatAmt,
		FiatCurrency:        fiatCur,
		USDCDiscountPercent: discountPct,
		PaymentMethod:       paymentMethod,
		ReceivedUSD:         amount.FormatUnits(rec, amount.StablecoinDecimals),
		Status:              o.Status,
		ReceiveAddress:      o.ReceiveAddress,
		PaidChainID:         o.PaidChainID,
		PaidToken:           o.PaidToken,
		PaidTxHash:          o.PaidTxHash,
		RedirectURL:         o.RedirectURL,
		StoreName:           storeName,
		StoreLogoURL:        storeLogoURL,
		StorePrimaryColor:   storePrimaryColor,
		BillingIntervalDays: billingDays,
		CheckoutURL:         fmt.Sprintf("%s/checkout/%s", base, o.ID),
		PayURL:              fmt.Sprintf("%s/pay/%s", base, o.ID),
		ExpiresAt:           o.ExpiresAt,
		PaidAt:              o.PaidAt,
		CreatedAt:           o.CreatedAt,
	}
}

func (s *Server) handlePublicConfig(w http.ResponseWriter, r *http.Request) {
	enabledChains, err := s.DB.ListChainConfigs(r.Context(), true)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	type publicChain struct {
		ChainID               string            `json:"chain_id"`
		Family                string            `json:"family"`
		Name                  string            `json:"name"`
		EVMChainID            uint64            `json:"evm_chain_id"`
		IsTestnet             bool              `json:"is_testnet"`
		ReceiveAddress        string            `json:"receive_address,omitempty"`
		ExplorerTxURLTemplate string            `json:"explorer_tx_url_template"`
		Tokens                []chain.TokenSpec `json:"tokens"`
	}

	outChains := make([]publicChain, 0, len(enabledChains)+2)
	for _, cfg := range enabledChains {
		spec, ok := chain.FindSpec(cfg.ChainID)
		if !ok {
			continue
		}
		outChains = append(outChains, publicChain{
			ChainID:               cfg.ChainID,
			Family:                string(cfg.Family),
			Name:                  cfg.Name,
			EVMChainID:            cfg.EVMChainID,
			IsTestnet:             cfg.IsTestnet,
			ExplorerTxURLTemplate: spec.ExplorerTxURLTemplate,
			Tokens:                spec.Tokens,
		})
	}
	if tronAddr, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingTronAddress, ""); strings.TrimSpace(tronAddr) != "" {
		outChains = append(outChains, publicChain{
			ChainID:               "tron",
			Family:                string(chain.FamilyTron),
			Name:                  "TRON (TRC20)",
			ReceiveAddress:        strings.TrimSpace(tronAddr),
			ExplorerTxURLTemplate: "https://tronscan.org/#/transaction/%s",
			Tokens: []chain.TokenSpec{
				{Symbol: "USDT", Contract: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t", Decimals: 6},
			},
		})
	}
	if solAddr, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingSolanaAddress, ""); strings.TrimSpace(solAddr) != "" {
		outChains = append(outChains, publicChain{
			ChainID:               "solana",
			Family:                string(chain.FamilySolana),
			Name:                  "Solana",
			ReceiveAddress:        strings.TrimSpace(solAddr),
			ExplorerTxURLTemplate: "https://solscan.io/tx/%s",
			Tokens: []chain.TokenSpec{
				{Symbol: "USDC", Contract: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", Decimals: 6},
				{Symbol: "USDT", Contract: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", Decimals: 6},
			},
		})
	}

	brandName, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingBrandName, "Mintrail")
	brandLogo, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingBrandLogoURL, "")
	brandColor, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingBrandPrimaryColor, "#10b981")
	supportURL, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingSupportURL, "")
	onRampProvider, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingOnRampProvider, "")
	onRampAPIKey, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingOnRampAPIKey, "")

	writeJSON(w, http.StatusOK, map[string]any{
		"brand": map[string]string{
			"name":          brandName,
			"logo_url":      brandLogo,
			"primary_color": brandColor,
		},
		"support_url":      supportURL,
		"pro_checkout_url": strings.TrimSpace(s.ProCheckoutURL),
		"onramp": map[string]any{
			"enabled":  onRampProvider != "" && onRampAPIKey != "",
			"provider": onRampProvider,
		},
		"flags":  s.Pro.Flags(),
		"chains": outChains,
	})
}

func (s *Server) handleAPICreateOrder(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ExternalID          string   `json:"external_id"`
		Title               string   `json:"title"`
		AmountUSD           string   `json:"amount_usd"`
		Currency            string   `json:"currency"`
		USDCDiscountPercent *float64 `json:"usdc_discount_percent"`
		MetadataJSON        string   `json:"metadata_json"`
		RedirectURL         string   `json:"redirect_url"`
		TTLMinutes          int      `json:"ttl_minutes"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}

	ttl := order.DefaultOrderTTL
	if req.TTLMinutes > 0 && req.TTLMinutes <= 24*60 {
		ttl = time.Duration(req.TTLMinutes) * time.Minute
	}

	var amountUnits string
	amountUSD := req.AmountUSD
	fiatAmt := req.AmountUSD
	fiatCur := strings.ToUpper(strings.TrimSpace(req.Currency))
	if fiatCur == "" {
		fiatCur = "USD"
	}
	if fiatCur != "USD" {
		units, err := fx.ConvertToUSDUnits(r.Context(), req.AmountUSD, fiatCur)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		amountUnits = units.String()
		amountUSD = ""
	}

	created, err := s.Orders.CreateOrder(r.Context(), order.CreateOrderInput{
		ExternalID:          req.ExternalID,
		Title:               req.Title,
		AmountUSD:           amountUSD,
		AmountUnits:         amountUnits,
		FiatAmount:          fiatAmt,
		FiatCurrency:        fiatCur,
		USDCDiscountPercent: req.USDCDiscountPercent,
		MetadataJSON:        req.MetadataJSON,
		RedirectURL:         req.RedirectURL,
		TTL:                 ttl,
	})
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, s.toOrderResponse(created))
}

func (s *Server) handleAPIGetOrder(w http.ResponseWriter, r *http.Request) {
	ord, err := s.DB.GetOrderByID(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		mapStorageError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, s.toOrderResponse(ord))
}

func (s *Server) handlePublicGetOrder(w http.ResponseWriter, r *http.Request) {
	ord, err := s.DB.GetOrderByID(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		mapStorageError(w, err)
		return
	}
	resp := s.toOrderResponse(ord)

	// Smart regional routing based on Accept-Language / Cloudflare / Vercel country headers.
	countryHeader := r.Header.Get("CF-IPCountry")
	if countryHeader == "" {
		countryHeader = r.Header.Get("X-Vercel-IP-Country")
	}
	if qRegion := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("region"))); qRegion != "" {
		countryHeader = qRegion
	}
	region := order.DetectRegion(r.Header.Get("Accept-Language"), countryHeader)
	resp.DetectedRegion = region

	if enabledRows, err := s.DB.ListPaymentProviders(r.Context(), true); err == nil && len(enabledRows) > 0 {
		enabledIDs := make([]string, 0, len(enabledRows))
		for _, row := range enabledRows {
			enabledIDs = append(enabledIDs, row.ProviderID)
		}
		ranked := order.RankProvidersForRegion(enabledIDs, region)
		providersOut := make([]publicFiatProvider, 0, len(ranked))
		for _, id := range ranked {
			if schema, ok := findProviderSchema(id); ok {
				providersOut = append(providersOut, publicFiatProvider{
					ID:     schema.ID,
					Name:   schema.Name,
					Region: schema.Region,
				})
			}
		}
		resp.FiatProviders = providersOut
	}

	writeJSON(w, http.StatusOK, resp)
}

// handlePublicSaveRenewalEmail lets a buyer opt-in to renewal reminder emails on a
// recurring subscription checkout order.
func (s *Server) handlePublicSaveRenewalEmail(w http.ResponseWriter, r *http.Request) {
	ord, err := s.DB.GetOrderByID(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		mapStorageError(w, err)
		return
	}
	var req struct {
		Email string `json:"email"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}
	email := strings.TrimSpace(req.Email)
	if email != "" && (!strings.Contains(email, "@") || !strings.Contains(email, ".")) {
		writeError(w, http.StatusBadRequest, "請輸入有效的電子信箱")
		return
	}

	meta := make(map[string]any)
	if strings.TrimSpace(ord.MetadataJSON) != "" {
		_ = json.Unmarshal([]byte(ord.MetadataJSON), &meta)
	}
	if email == "" {
		delete(meta, "renewal_email")
	} else {
		meta["renewal_email"] = email
	}
	raw, _ := json.Marshal(meta)
	if err := s.DB.UpdateOrderMetadata(r.Context(), ord.ID, string(raw)); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"renewal_email": email})
}

func (s *Server) handleOrderSSE(w http.ResponseWriter, r *http.Request) {
	orderID := chi.URLParam(r, "id")
	if _, err := s.DB.GetOrderByID(r.Context(), orderID); err != nil {
		mapStorageError(w, err)
		return
	}

	flusher, ok := w.(http.Flusher)
	if !ok {
		writeError(w, http.StatusInternalServerError, "streaming unsupported")
		return
	}

	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("X-Accel-Buffering", "no")

	ch, unsub := s.SSE.Subscribe(orderID)
	defer unsub()

	// Send initial comment so proxies flush headers immediately.
	_, _ = fmt.Fprintf(w, ": connected\n\n")
	flusher.Flush()

	heartbeat := time.NewTicker(20 * time.Second)
	defer heartbeat.Stop()

	for {
		select {
		case <-r.Context().Done():
			return
		case <-heartbeat.C:
			_, _ = fmt.Fprintf(w, ": ping\n\n")
			flusher.Flush()
		case payload := <-ch:
			_, _ = fmt.Fprintf(w, "data: %s\n\n", payload)
			flusher.Flush()
		}
	}
}
