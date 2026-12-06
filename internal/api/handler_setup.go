package api

import (
	"net/http"
	"strings"
	"time"

	"github.com/ethereum/go-ethereum/common"
	"github.com/mintrail/mintrail/internal/core/auth"
	"github.com/mintrail/mintrail/internal/core/hdwallet"
	"github.com/mintrail/mintrail/internal/storage"
)

func (s *Server) handleSetupStatus(w http.ResponseWriter, r *http.Request) {
	done, err := s.DB.IsSetupCompleted(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	chains, err := s.DB.ListChainConfigs(r.Context(), false)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"setup_completed": done,
		"flags":           s.Pro.Flags(),
		"chains":          chains,
	})
}

func (s *Server) handleValidateXPub(w http.ResponseWriter, r *http.Request) {
	var req struct {
		XPub string `json:"xpub"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	preview, err := hdwallet.PreviewAddresses(req.XPub, 3)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"valid":             true,
		"preview_addresses": preview,
	})
}

func (s *Server) handleSetupComplete(w http.ResponseWriter, r *http.Request) {
	done, err := s.DB.IsSetupCompleted(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if done {
		writeError(w, http.StatusConflict, "setup already completed")
		return
	}

	var req struct {
		AdminPassword string `json:"admin_password"`
		ReceiveMode   string `json:"receive_mode"`   // "xpub" (default) | "address"
		StaticAddress string `json:"static_address"` // used when receive_mode == "address"
		XPub          string `json:"xpub"`           // used when receive_mode == "xpub"
		BrandName     string `json:"brand_name"`
		Chains        []struct {
			ChainID string   `json:"chain_id"`
			Enabled bool     `json:"enabled"`
			RPCURLs []string `json:"rpc_urls,omitempty"`
		} `json:"chains"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}

	passHash, err := auth.HashPassword(req.AdminPassword)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	mode := strings.ToLower(strings.TrimSpace(req.ReceiveMode))
	if mode == "" {
		mode = storage.ReceiveModeXPub
	}
	if mode != storage.ReceiveModeXPub && mode != storage.ReceiveModeAddress {
		writeError(w, http.StatusBadRequest, "receive_mode must be 'xpub' or 'address'")
		return
	}

	cleanStaticAddr := ""
	cleanXPub := ""
	if mode == storage.ReceiveModeAddress {
		trimmed := strings.TrimSpace(req.StaticAddress)
		if !common.IsHexAddress(trimmed) {
			writeError(w, http.StatusBadRequest, "請輸入正確的 EVM 收款地址（0x 開頭 42 字元）")
			return
		}
		cleanStaticAddr = strings.ToLower(common.HexToAddress(trimmed).Hex())
	} else {
		cleanXPub = strings.TrimSpace(req.XPub)
		if _, err := hdwallet.ParseXPub(cleanXPub); err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
	}

	enabledCount := 0
	for _, c := range req.Chains {
		if c.Enabled {
			enabledCount++
		}
	}
	if enabledCount == 0 {
		writeError(w, http.StatusBadRequest, "please enable at least one EVM chain")
		return
	}

	sessionSecret, err := auth.GenerateRandomHex(32)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to generate session secret")
		return
	}
	plainAPIKey, apiKeyHash, apiKeyPrefix, err := auth.GenerateAPIKey()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to generate API key")
		return
	}
	webhookSecret, err := auth.GenerateRandomHex(24)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to generate webhook secret")
		return
	}

	brandName := strings.TrimSpace(req.BrandName)
	if brandName == "" {
		brandName = "Mintrail Store"
	}

	if err := s.DB.SetSettings(r.Context(), map[string]string{
		storage.SettingAdminPasswordHash: passHash,
		storage.SettingReceiveMode:       mode,
		storage.SettingStaticAddress:     cleanStaticAddr,
		storage.SettingXPub:              cleanXPub,
		storage.SettingXPubNextIndex:     "0",
		storage.SettingXPubGeneration:    "1",
		storage.SettingSessionSecret:     sessionSecret,
		storage.SettingAPIKeyHash:        apiKeyHash,
		storage.SettingAPIKeyPrefix:      apiKeyPrefix,
		storage.SettingWebhookSecret:     "whsec_" + webhookSecret,
		storage.SettingBrandName:         brandName,
		storage.SettingBrandPrimaryColor: "#10b981",
		storage.SettingSetupCompleted:    "true",
	}); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	for _, c := range req.Chains {
		existing, err := s.DB.GetChainConfig(r.Context(), c.ChainID)
		if err != nil {
			continue
		}
		rpcs := existing.RPCURLs
		if len(c.RPCURLs) > 0 {
			rpcs = c.RPCURLs
		}
		_ = s.DB.UpdateChainConfig(r.Context(), c.ChainID, c.Enabled, rpcs, existing.RequiredConfirmations)
	}

	if s.ReloadWatchers != nil {
		if err := s.ReloadWatchers(r.Context()); err != nil && s.Logger != nil {
			s.Logger.Warn("reload watchers after setup failed", "error", err)
		}
	}

	// Automatically sign in the newly created admin.
	token := auth.IssueSessionToken(sessionSecret, time.Now())
	http.SetCookie(w, &http.Cookie{
		Name:     auth.SessionCookieName,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   s.isHTTPS(r),
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int(auth.SessionTTL.Seconds()),
	})

	writeJSON(w, http.StatusOK, map[string]any{
		"setup_completed": true,
		"api_key":         plainAPIKey, // Shown once so merchant can copy it if desired
		"webhook_secret":  "whsec_" + webhookSecret,
	})
}
