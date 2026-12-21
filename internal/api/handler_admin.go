package api

import (
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/ethereum/go-ethereum/common"
	"github.com/go-chi/chi/v5"
	"github.com/mintrail/mintrail/internal/core/amount"
	"github.com/mintrail/mintrail/internal/core/auth"
	"github.com/mintrail/mintrail/internal/core/hdwallet"
	"github.com/mintrail/mintrail/internal/core/mailer"
	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/storage"
	"github.com/mintrail/mintrail/internal/updater"
	"github.com/mintrail/mintrail/internal/version"
)

func (s *Server) handleAdminLogin(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Password string `json:"password"`
		TOTPCode string `json:"totp_code"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}
	hash, err := s.DB.GetSetting(r.Context(), storage.SettingAdminPasswordHash)
	if err != nil || !auth.VerifyPassword(hash, req.Password) {
		writeError(w, http.StatusUnauthorized, "invalid password")
		return
	}

	// Enforce 2FA TOTP when enabled by the merchant.
	if enabled, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingTOTPEnabled, "false"); enabled == "true" {
		secret, _ := s.DB.GetSetting(r.Context(), storage.SettingTOTPSecret)
		if secret != "" {
			if strings.TrimSpace(req.TOTPCode) == "" {
				writeJSON(w, http.StatusUnauthorized, map[string]any{
					"error":        "請輸入 Google Authenticator 6 位數驗證碼",
					"requires_2fa": true,
				})
				return
			}
			if !auth.VerifyTOTP(secret, req.TOTPCode, time.Now()) {
				writeJSON(w, http.StatusUnauthorized, map[string]any{
					"error":        "2FA 驗證碼錯誤或已過期",
					"requires_2fa": true,
				})
				return
			}
		}
	}

	secret, err := s.DB.GetSetting(r.Context(), storage.SettingSessionSecret)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "session secret missing")
		return
	}

	token := auth.IssueSessionToken(secret, time.Now())
	http.SetCookie(w, &http.Cookie{
		Name:     auth.SessionCookieName,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   s.isHTTPS(r),
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int(auth.SessionTTL.Seconds()),
	})
	writeJSON(w, http.StatusOK, map[string]bool{"authenticated": true})
}

func (s *Server) handleAdminLogout(w http.ResponseWriter, _ *http.Request) {
	http.SetCookie(w, &http.Cookie{
		Name:     auth.SessionCookieName,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		MaxAge:   -1,
	})
	writeJSON(w, http.StatusOK, map[string]bool{"authenticated": false})
}

func (s *Server) handleAdminMe(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"authenticated": true,
		"flags":         s.Pro.Flags(),
	})
}

func (s *Server) handleAdminListOrders(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	limit := 25
	offset := 0
	if v := strings.TrimSpace(q.Get("limit")); v != "" {
		if n, err := fmt.Sscanf(v, "%d", &limit); err != nil || n != 1 || limit <= 0 {
			limit = 25
		}
	}
	if v := strings.TrimSpace(q.Get("offset")); v != "" {
		if n, err := fmt.Sscanf(v, "%d", &offset); err != nil || n != 1 || offset < 0 {
			offset = 0
		}
	}

	orders, total, err := s.DB.SearchOrders(r.Context(), storage.OrderFilter{
		Query:   q.Get("q"),
		Status:  q.Get("status"),
		ChainID: q.Get("chain"),
		Limit:   limit,
		Offset:  offset,
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	out := make([]orderResponse, 0, len(orders))
	for _, o := range orders {
		out = append(out, s.toOrderResponse(o))
	}

	stats, _ := s.DB.GetRevenueStats(r.Context())
	writeJSON(w, http.StatusOK, map[string]any{
		"orders": out,
		"total":  total,
		"limit":  limit,
		"offset": offset,
		"stats": map[string]any{
			"today_usd":        amount.FormatUnits(stats.TodayUnits, amount.StablecoinDecimals),
			"today_count":      stats.TodayCount,
			"last_7d_usd":      amount.FormatUnits(stats.Last7dUnits, amount.StablecoinDecimals),
			"last_7d_count":    stats.Last7dCount,
			"last_30d_usd":     amount.FormatUnits(stats.Last30dUnits, amount.StablecoinDecimals),
			"last_30d_count":   stats.Last30dCount,
			"total_usd":        amount.FormatUnits(stats.TotalUnits, amount.StablecoinDecimals),
			"total_paid_count": stats.TotalPaidCount,
		},
	})
}

func (s *Server) handleAdminMarkOrderPaid(w http.ResponseWriter, r *http.Request) {
	var req struct {
		TxHash string `json:"tx_hash"`
	}
	_ = decodeJSON(r, &req)
	updated, err := s.Orders.ManualMarkPaid(r.Context(), chi.URLParam(r, "id"), req.TxHash)
	if err != nil {
		mapStorageError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, s.toOrderResponse(updated))
}

func (s *Server) handleAdminExportSweepList(w http.ResponseWriter, r *http.Request) {
	orders, err := s.DB.ListOrders(r.Context(), 200)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	type sweepItem struct {
		OrderID         string `json:"order_id"`
		DerivationIndex uint32 `json:"derivation_index"`
		Address         string `json:"address"`
		ChainID         string `json:"paid_chain_id"`
		Token           string `json:"paid_token"`
		ReceivedUSD     string `json:"received_usd"`
	}
	seen := make(map[string]bool)
	items := make([]sweepItem, 0)
	for _, o := range orders {
		if o.Status != storage.OrderStatusPaid || o.PaidChainID == "tron" || o.PaidChainID == "solana" || o.PaidChainID == "manual" {
			continue
		}
		key := fmt.Sprintf("%d:%s", o.DerivationIndex, strings.ToLower(o.ReceiveAddress))
		if seen[key] {
			continue
		}
		seen[key] = true
		rec, _ := amount.ParseRawUnits(o.ReceivedUnits)
		items = append(items, sweepItem{
			OrderID:         o.ID,
			DerivationIndex: o.DerivationIndex,
			Address:         o.ReceiveAddress,
			ChainID:         o.PaidChainID,
			Token:           o.PaidToken,
			ReceivedUSD:     amount.FormatUnits(rec, amount.StablecoinDecimals),
		})
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="mintrail-sweep-list-%s.json"`, time.Now().UTC().Format("20060102")))
	_ = json.NewEncoder(w).Encode(map[string]any{
		"exported_at": time.Now().UTC().Format(time.RFC3339),
		"addresses":   items,
	})
}

func (s *Server) handleAdminListChains(w http.ResponseWriter, r *http.Request) {
	chains, err := s.DB.ListChainConfigs(r.Context(), false)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"chains": chains})
}

func (s *Server) handleAdminUpdateChain(w http.ResponseWriter, r *http.Request) {
	chainID := chi.URLParam(r, "chainID")
	existing, err := s.DB.GetChainConfig(r.Context(), chainID)
	if err != nil {
		mapStorageError(w, err)
		return
	}

	var req struct {
		Enabled               *bool    `json:"enabled"`
		RPCURLs               []string `json:"rpc_urls"`
		RequiredConfirmations *uint64  `json:"required_confirmations"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}

	enabled := existing.Enabled
	if req.Enabled != nil {
		enabled = *req.Enabled
	}
	rpcs := existing.RPCURLs
	if len(req.RPCURLs) > 0 {
		rpcs = req.RPCURLs
	}
	confs := existing.RequiredConfirmations
	if req.RequiredConfirmations != nil && *req.RequiredConfirmations > 0 {
		confs = *req.RequiredConfirmations
	}

	if err := s.DB.UpdateChainConfig(r.Context(), chainID, enabled, rpcs, confs); err != nil {
		mapStorageError(w, err)
		return
	}

	if s.ReloadWatchers != nil {
		if err := s.ReloadWatchers(r.Context()); err != nil && s.Logger != nil {
			s.Logger.Warn("failed to reload watchers after chain update", "error", err)
		}
	}

	updated, _ := s.DB.GetChainConfig(r.Context(), chainID)
	writeJSON(w, http.StatusOK, updated)
}

func (s *Server) handleAdminGetSettings(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	brandName, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingBrandName, "")
	brandLogo, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingBrandLogoURL, "")
	brandColor, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingBrandPrimaryColor, "#10b981")
	apiKeyPrefix, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingAPIKeyPrefix, "")
	webhookURL, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingWebhookURL, "")
	webhookSecret, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingWebhookSecret, "")
	smtpHost, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingSMTPHost, "")
	supportURL, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingSupportURL, "")
	smtpPort, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingSMTPPort, "")
	smtpUser, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingSMTPUser, "")
	smtpFrom, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingSMTPFrom, "")
	smtpPass, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingSMTPPass, "")
	onRampProvider, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingOnRampProvider, "")
	onRampAPIKey, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingOnRampAPIKey, "")
	onRampSecret, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingOnRampSecretKey, "")
	tgToken, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingTelegramBotToken, "")
	tgChatID, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingTelegramChatID, "")
	discordURL, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingDiscordWebhookURL, "")
	tronAddr, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingTronAddress, "")
	solanaAddr, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingSolanaAddress, "")
	receiveMode, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingReceiveMode, storage.ReceiveModeXPub)
	staticAddr, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingStaticAddress, "")
	xpub, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingXPub, "")
	usdcDiscountPct, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingUSDCDiscountPercent, "0")

	maskedXPub := xpub
	if len(xpub) > 20 {
		maskedXPub = xpub[:12] + "..." + xpub[len(xpub)-8:]
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"brand_name":          brandName,
		"brand_logo_url":      brandLogo,
		"brand_primary_color": brandColor,
		"support_url":         supportURL,
		"api_key_prefix":      apiKeyPrefix,
		"webhook_url":         webhookURL,
		"webhook_secret":      webhookSecret,
		"smtp_host":           smtpHost,
		"smtp_port":           smtpPort,
		"smtp_user":           smtpUser,
		"smtp_from":           smtpFrom,
		"smtp_has_password":   smtpPass != "",
		"onramp_provider":     onRampProvider,
		"onramp_api_key":      onRampAPIKey,
		"onramp_has_secret":   onRampSecret != "",
		"telegram_has_token":  tgToken != "",
		"telegram_chat_id":    tgChatID,
		"discord_webhook_url": discordURL,
		"tron_address":        tronAddr,
		"solana_address":      solanaAddr,
		"receive_mode":        receiveMode,
		"static_address":      staticAddr,
		"xpub_masked":           maskedXPub,
		"usdc_discount_percent": usdcDiscountPct,
		"show_landing":          s.ShowLanding,
		"flags":               s.Pro.Flags(),
	})
}

func (s *Server) handleAdminUpdateSettings(w http.ResponseWriter, r *http.Request) {
	var req struct {
		BrandName         *string `json:"brand_name"`
		BrandLogoURL      *string `json:"brand_logo_url"`
		BrandPrimaryColor *string `json:"brand_primary_color"`
		SupportURL        *string `json:"support_url"`
		WebhookURL        *string `json:"webhook_url"`
		SMTPHost          *string `json:"smtp_host"`
		SMTPPort          *string `json:"smtp_port"`
		SMTPUser          *string `json:"smtp_user"`
		SMTPPass          *string `json:"smtp_pass"`
		SMTPFrom          *string `json:"smtp_from"`
		OnRampProvider    *string `json:"onramp_provider"`
		OnRampAPIKey      *string `json:"onramp_api_key"`
		OnRampSecretKey   *string `json:"onramp_secret_key"`
		TelegramBotToken  *string `json:"telegram_bot_token"`
		TelegramChatID    *string `json:"telegram_chat_id"`
		DiscordWebhookURL *string `json:"discord_webhook_url"`
		TronAddress         *string `json:"tron_address"`
		SolanaAddress       *string `json:"solana_address"`
		USDCDiscountPercent *string `json:"usdc_discount_percent"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}

	updates := make(map[string]string)
	if req.BrandName != nil {
		updates[storage.SettingBrandName] = strings.TrimSpace(*req.BrandName)
	}
	if req.BrandLogoURL != nil {
		updates[storage.SettingBrandLogoURL] = strings.TrimSpace(*req.BrandLogoURL)
	}
	if req.BrandPrimaryColor != nil {
		updates[storage.SettingBrandPrimaryColor] = strings.TrimSpace(*req.BrandPrimaryColor)
	}
	if req.SupportURL != nil {
		su := strings.TrimSpace(*req.SupportURL)
		if su != "" && !strings.HasPrefix(su, "https://") && !strings.HasPrefix(su, "http://") && !strings.HasPrefix(su, "mailto:") {
			writeError(w, http.StatusBadRequest, "support_url must start with https://, http://, or mailto:")
			return
		}
		updates[storage.SettingSupportURL] = su
	}
	if req.WebhookURL != nil {
		updates[storage.SettingWebhookURL] = strings.TrimSpace(*req.WebhookURL)
	}
	if req.SMTPHost != nil {
		updates[storage.SettingSMTPHost] = strings.TrimSpace(*req.SMTPHost)
	}
	if req.SMTPPort != nil {
		updates[storage.SettingSMTPPort] = strings.TrimSpace(*req.SMTPPort)
	}
	if req.SMTPUser != nil {
		updates[storage.SettingSMTPUser] = strings.TrimSpace(*req.SMTPUser)
	}
	if req.SMTPPass != nil && *req.SMTPPass != "" {
		updates[storage.SettingSMTPPass] = *req.SMTPPass
	}
	if req.SMTPFrom != nil {
		updates[storage.SettingSMTPFrom] = strings.TrimSpace(*req.SMTPFrom)
	}
	if req.OnRampProvider != nil {
		updates[storage.SettingOnRampProvider] = strings.ToLower(strings.TrimSpace(*req.OnRampProvider))
	}
	if req.OnRampAPIKey != nil {
		updates[storage.SettingOnRampAPIKey] = strings.TrimSpace(*req.OnRampAPIKey)
	}
	if req.OnRampSecretKey != nil && *req.OnRampSecretKey != "" {
		updates[storage.SettingOnRampSecretKey] = strings.TrimSpace(*req.OnRampSecretKey)
	}
	if req.TelegramBotToken != nil && *req.TelegramBotToken != "" {
		updates[storage.SettingTelegramBotToken] = strings.TrimSpace(*req.TelegramBotToken)
	}
	if req.TelegramChatID != nil {
		updates[storage.SettingTelegramChatID] = strings.TrimSpace(*req.TelegramChatID)
	}
	if req.DiscordWebhookURL != nil {
		updates[storage.SettingDiscordWebhookURL] = strings.TrimSpace(*req.DiscordWebhookURL)
	}
	reloadNonEVM := false
	if req.TronAddress != nil {
		updates[storage.SettingTronAddress] = strings.TrimSpace(*req.TronAddress)
		reloadNonEVM = true
	}
	if req.SolanaAddress != nil {
		updates[storage.SettingSolanaAddress] = strings.TrimSpace(*req.SolanaAddress)
		reloadNonEVM = true
	}
	if req.USDCDiscountPercent != nil {
		pct := order.ParseDiscountPercent(*req.USDCDiscountPercent)
		updates[storage.SettingUSDCDiscountPercent] = fmt.Sprintf("%.2f", pct)
	}

	if len(updates) > 0 {
		if err := s.DB.SetSettings(r.Context(), updates); err != nil {
			writeError(w, http.StatusInternalServerError, err.Error())
			return
		}
		if reloadNonEVM && s.ReloadWatchers != nil {
			_ = s.ReloadWatchers(r.Context())
		}
	}
	s.handleAdminGetSettings(w, r)
}

func (s *Server) handleAdminRotateAPIKey(w http.ResponseWriter, r *http.Request) {
	plain, hash, prefix, err := auth.GenerateAPIKey()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to generate API key")
		return
	}
	if err := s.DB.SetSettings(r.Context(), map[string]string{
		storage.SettingAPIKeyHash:   hash,
		storage.SettingAPIKeyPrefix: prefix,
	}); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{
		"api_key":        plain,
		"api_key_prefix": prefix,
	})
}

func (s *Server) handleAdminTestWebhook(w http.ResponseWriter, r *http.Request) {
	if s.Webhooks == nil {
		writeError(w, http.StatusServiceUnavailable, "webhook dispatcher unavailable")
		return
	}
	var req struct {
		URL string `json:"url"`
	}
	_ = decodeJSON(r, &req)

	res, err := s.Webhooks.SendTestWebhook(r.Context(), req.URL)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleAdminListWebhookDeliveries(w http.ResponseWriter, r *http.Request) {
	list, err := s.DB.ListRecentWebhookDeliveries(r.Context(), 30)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"deliveries": list})
}

func (s *Server) handleAdminTestNotification(w http.ResponseWriter, r *http.Request) {
	if s.Notifier == nil {
		writeError(w, http.StatusServiceUnavailable, "notifier unavailable")
		return
	}
	if err := s.Notifier.SendTest(r.Context()); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Server) handleAdminUpdateXPub(w http.ResponseWriter, r *http.Request) {
	var req struct {
		XPub string `json:"xpub"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}
	trimmed := strings.TrimSpace(req.XPub)
	preview, err := hdwallet.PreviewAddresses(trimmed, 3)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	current, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingXPub, "")
	if current == trimmed {
		writeError(w, http.StatusBadRequest, "新的 xPub 與目前使用中的相同")
		return
	}
	gen, err := s.DB.RotateXPub(r.Context(), trimmed)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	_ = s.DB.SetSetting(r.Context(), storage.SettingReceiveMode, storage.ReceiveModeXPub)

	masked := trimmed
	if len(trimmed) > 20 {
		masked = trimmed[:12] + "..." + trimmed[len(trimmed)-8:]
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"receive_mode":      storage.ReceiveModeXPub,
		"xpub_masked":       masked,
		"generation":        gen,
		"preview_addresses": preview,
	})
}

func (s *Server) handleAdminUpdateStaticAddress(w http.ResponseWriter, r *http.Request) {
	var req struct {
		StaticAddress string `json:"static_address"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}
	trimmed := strings.TrimSpace(req.StaticAddress)
	if !common.IsHexAddress(trimmed) {
		writeError(w, http.StatusBadRequest, "請輸入有效的 EVM 收款地址（0x 開頭 42 字元）")
		return
	}
	normalized := strings.ToLower(common.HexToAddress(trimmed).Hex())
	if err := s.DB.SetSettings(r.Context(), map[string]string{
		storage.SettingReceiveMode:   storage.ReceiveModeAddress,
		storage.SettingStaticAddress: normalized,
	}); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"receive_mode":   storage.ReceiveModeAddress,
		"static_address": normalized,
	})
}

func (s *Server) handleAdminUpdatePassword(w http.ResponseWriter, r *http.Request) {
	var req struct {
		CurrentPassword string `json:"current_password"`
		NewPassword     string `json:"new_password"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}
	storedHash, err := s.DB.GetSetting(r.Context(), storage.SettingAdminPasswordHash)
	if err != nil || !auth.VerifyPassword(storedHash, req.CurrentPassword) {
		writeError(w, http.StatusUnauthorized, "目前密碼不正確")
		return
	}
	newHash, err := auth.HashPassword(req.NewPassword)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	newSessionSecret, err := auth.GenerateRandomHex(32)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to rotate session secret")
		return
	}
	if err := s.DB.SetSettings(r.Context(), map[string]string{
		storage.SettingAdminPasswordHash: newHash,
		storage.SettingSessionSecret:     newSessionSecret,
	}); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	// Issue a fresh session cookie for the current device; all other old sessions are immediately invalidated.
	token := auth.IssueSessionToken(newSessionSecret, time.Now())
	http.SetCookie(w, &http.Cookie{
		Name:     auth.SessionCookieName,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   s.isHTTPS(r),
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int(auth.SessionTTL.Seconds()),
	})
	writeJSON(w, http.StatusOK, map[string]bool{"updated": true})
}

func (s *Server) handleAdminExportOrdersCSV(w http.ResponseWriter, r *http.Request) {
	orders, err := s.DB.ListOrders(r.Context(), 200)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="mintrail-orders-%s.csv"`, time.Now().UTC().Format("20060102")))
	cw := csv.NewWriter(w)
	_ = cw.Write([]string{
		"id", "external_id", "title", "amount_usd", "received_usd", "status",
		"paid_chain_id", "paid_token", "paid_tx_hash", "receive_address", "created_at", "paid_at",
	})
	for _, o := range orders {
		amt, _ := amount.ParseRawUnits(o.AmountUnits)
		rec, _ := amount.ParseRawUnits(o.ReceivedUnits)
		paidAt := ""
		if o.PaidAt != nil {
			paidAt = o.PaidAt.UTC().Format(time.RFC3339)
		}
		_ = cw.Write([]string{
			o.ID,
			o.ExternalID,
			o.Title,
			amount.FormatUnits(amt, amount.StablecoinDecimals),
			amount.FormatUnits(rec, amount.StablecoinDecimals),
			o.Status,
			o.PaidChainID,
			o.PaidToken,
			o.PaidTxHash,
			o.ReceiveAddress,
			o.CreatedAt.UTC().Format(time.RFC3339),
			paidAt,
		})
	}
	cw.Flush()
}

func (s *Server) handleAdminBackupDB(w http.ResponseWriter, r *http.Request) {
	tmpDir, err := os.MkdirTemp("", "mintrail-backup-*")
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer func() { _ = os.RemoveAll(tmpDir) }()

	snapPath := filepath.Join(tmpDir, "mintrail-backup.db")
	// SQLite VACUUM INTO creates a consistent, WAL-safe hot snapshot without blocking reads.
	if _, err := s.DB.ExecContext(r.Context(), "VACUUM INTO ?", snapPath); err != nil {
		writeError(w, http.StatusInternalServerError, fmt.Sprintf("backup failed: %v", err))
		return
	}

	f, err := os.Open(snapPath)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer func() { _ = f.Close() }()

	w.Header().Set("Content-Type", "application/x-sqlite3")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="mintrail-backup-%s.db"`, time.Now().UTC().Format("20060102-150405")))
	_, _ = io.Copy(w, f)
}

func (s *Server) handleAdminTestSMTP(w http.ResponseWriter, r *http.Request) {
	var req struct {
		To string `json:"to"`
	}
	if err := decodeJSON(r, &req); err != nil || strings.TrimSpace(req.To) == "" {
		writeError(w, http.StatusBadRequest, "請輸入收件者 Email")
		return
	}
	ctx := r.Context()
	host, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingSMTPHost, "")
	port, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingSMTPPort, "587")
	user, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingSMTPUser, "")
	pass, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingSMTPPass, "")
	from, _ := s.DB.GetSettingOrDefault(ctx, storage.SettingSMTPFrom, "")

	if err := mailer.Send(
		mailer.Config{Host: host, Port: port, User: user, Pass: pass, From: from},
		strings.TrimSpace(req.To),
		"Mintrail SMTP 測試信",
		"這是一封來自您自架 Mintrail 收款閘道的測試信件，代表 SMTP 設定正常。",
	); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"sent": true})
}

func (s *Server) handleAdminUpdateCheck(w http.ResponseWriter, r *http.Request) {
	if s.Updater == nil {
		writeJSON(w, http.StatusOK, updater.Info{
			CurrentVersion: version.Version,
			Disabled:       true,
		})
		return
	}
	force := r.URL.Query().Get("refresh") == "1" || r.URL.Query().Get("refresh") == "true"
	info := s.Updater.Check(r.Context(), force)
	writeJSON(w, http.StatusOK, info)
}
