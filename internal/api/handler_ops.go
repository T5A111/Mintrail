package api

import (
	"errors"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/core/auth"
	"github.com/mintrail/mintrail/internal/storage"
)

// handlePublicVerifyTx lets a buyer paste their on-chain transaction hash (TxHash) on the
// checkout page to trigger an immediate on-demand RPC verification and credit the order
// without waiting for background RPC polling.
func (s *Server) handlePublicVerifyTx(w http.ResponseWriter, r *http.Request) {
	orderID := chi.URLParam(r, "id")
	var req struct {
		ChainID string `json:"chain_id"`
		TxHash  string `json:"tx_hash"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}
	req.ChainID = strings.TrimSpace(req.ChainID)
	req.TxHash = strings.TrimSpace(req.TxHash)
	if req.ChainID == "" || req.TxHash == "" {
		writeError(w, http.StatusBadRequest, "chain_id and tx_hash are required")
		return
	}

	ord, err := s.DB.GetOrderByID(r.Context(), orderID)
	if err != nil {
		if errors.Is(err, storage.ErrNotFound) {
			writeError(w, http.StatusNotFound, "order not found")
			return
		}
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if ord.Status == storage.OrderStatusPaid {
		writeJSON(w, http.StatusOK, map[string]any{
			"verified": true,
			"message":  "此訂單已確認收款完成",
			"order":    s.toOrderResponse(ord),
		})
		return
	}
	if ord.Status == storage.OrderStatusExpired {
		writeError(w, http.StatusConflict, "訂單已過期，請聯絡商家提供交易雜湊手動補單")
		return
	}

	spec, ok := chain.FindSpec(req.ChainID)
	if !ok {
		writeError(w, http.StatusBadRequest, "不支援的區塊鏈網路")
		return
	}

	var rpcURLs []string
	if cfgs, err := s.DB.ListChainConfigs(r.Context(), false); err == nil {
		for _, c := range cfgs {
			if c.ChainID == req.ChainID {
				rpcURLs = append(rpcURLs, c.RPCURLs...)
			}
		}
	}
	rpcURLs = append(rpcURLs, spec.DefaultRPCURLs...)

	expectedAddr := ord.ReceiveAddress
	if spec.Family == chain.FamilyTron {
		expectedAddr, _ = s.DB.GetSettingOrDefault(r.Context(), storage.SettingTronAddress, "")
	} else if spec.Family == chain.FamilySolana {
		expectedAddr, _ = s.DB.GetSettingOrDefault(r.Context(), storage.SettingSolanaAddress, "")
	}

	transfers, err := chain.VerifyTransaction(r.Context(), spec, rpcURLs, req.TxHash, expectedAddr)
	if err != nil {
		writeError(w, http.StatusBadRequest, "鏈上查詢失敗："+err.Error())
		return
	}
	if len(transfers) == 0 {
		writeError(w, http.StatusBadRequest, "該交易內未偵測到官方 USDC/USDT 轉帳紀錄")
		return
	}

	for _, tr := range transfers {
		if spec.Family == chain.FamilyEVM {
			_ = s.Orders.HandleIncomingTransfer(r.Context(), tr)
		} else {
			_ = s.Orders.HandleIncomingNonEVMTransfer(r.Context(), tr)
		}
	}

	updated, err := s.DB.GetOrderByID(r.Context(), orderID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	verified := updated.Status == storage.OrderStatusPaid || updated.Status == storage.OrderStatusConfirming
	msg := "已查詢交易，但收款地址或金額與此訂單不符（若您從交易所提幣導致手續費被扣除，請聯絡商家處理）"
	if updated.Status == storage.OrderStatusPaid {
		msg = "交易核驗成功！訂單已標記為已付款"
	} else if updated.Status == storage.OrderStatusConfirming {
		msg = "已偵測到您的付款，等待區塊確認中"
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"verified": verified,
		"message":  msg,
		"order":    s.toOrderResponse(updated),
	})
}

func (s *Server) handleAdminOrderWebhooks(w http.ResponseWriter, r *http.Request) {
	orderID := chi.URLParam(r, "id")
	deliveries, err := s.DB.ListWebhookDeliveriesByOrder(r.Context(), orderID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if deliveries == nil {
		deliveries = []storage.WebhookDelivery{}
	}
	writeJSON(w, http.StatusOK, map[string]any{"deliveries": deliveries})
}

func (s *Server) handleAdminRetryWebhook(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := s.DB.ResetWebhookDeliveryForRetry(r.Context(), id); err != nil {
		if errors.Is(err, storage.ErrNotFound) {
			writeError(w, http.StatusNotFound, "webhook delivery not found")
			return
		}
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"status": "queued"})
}

func (s *Server) handleAdminRPCHealth(w http.ResponseWriter, r *http.Request) {
	cfgs, err := s.DB.ListChainConfigs(r.Context(), true)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	type target struct {
		spec   chain.ChainSpec
		rpcURL string
	}
	var targets []target
	for _, c := range cfgs {
		spec, ok := chain.FindSpec(c.ChainID)
		if !ok {
			continue
		}
		primaryRPC := ""
		if len(c.RPCURLs) > 0 {
			primaryRPC = c.RPCURLs[0]
		}
		targets = append(targets, target{spec: spec, rpcURL: primaryRPC})
	}
	// Include TRON / Solana if configured with a receiving address
	if tronAddr, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingTronAddress, ""); strings.TrimSpace(tronAddr) != "" {
		if spec, ok := chain.FindSpec("tron"); ok {
			targets = append(targets, target{spec: spec})
		}
	}
	if solAddr, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingSolanaAddress, ""); strings.TrimSpace(solAddr) != "" {
		if spec, ok := chain.FindSpec("solana"); ok {
			targets = append(targets, target{spec: spec})
		}
	}

	results := make([]chain.RPCHealthResult, len(targets))
	var wg sync.WaitGroup
	for i, t := range targets {
		wg.Add(1)
		go func(idx int, tgt target) {
			defer wg.Done()
			results[idx] = chain.ProbeRPCHealth(r.Context(), tgt.spec, tgt.rpcURL)
		}(i, t)
	}
	wg.Wait()

	writeJSON(w, http.StatusOK, map[string]any{"results": results})
}

func (s *Server) handleAdmin2FAStatus(w http.ResponseWriter, r *http.Request) {
	enabled, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingTOTPEnabled, "false")
	writeJSON(w, http.StatusOK, map[string]bool{"enabled": enabled == "true"})
}

func (s *Server) handleAdmin2FASetup(w http.ResponseWriter, r *http.Request) {
	secret, err := auth.GenerateTOTPSecret()
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if err := s.DB.SetSettings(r.Context(), map[string]string{
		storage.SettingTOTPSecret:  secret,
		storage.SettingTOTPEnabled: "false",
	}); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	brand, _ := s.DB.GetSettingOrDefault(r.Context(), storage.SettingBrandName, "Mintrail")
	uri := auth.BuildTOTPURI(brand, "Admin", secret)
	writeJSON(w, http.StatusOK, map[string]string{
		"secret":      secret,
		"otpauth_uri": uri,
	})
}

func (s *Server) handleAdmin2FAEnable(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Code string `json:"code"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}
	secret, err := s.DB.GetSetting(r.Context(), storage.SettingTOTPSecret)
	if err != nil || secret == "" {
		writeError(w, http.StatusBadRequest, "請先點擊「產生 2FA 金鑰」")
		return
	}
	if !auth.VerifyTOTP(secret, req.Code, time.Now()) {
		writeError(w, http.StatusBadRequest, "6 位數驗證碼錯誤，請確認手機時間已同步並重試")
		return
	}
	if err := s.DB.SetSetting(r.Context(), storage.SettingTOTPEnabled, "true"); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"enabled": true})
}

func (s *Server) handleAdmin2FADisable(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Password string `json:"password"`
		Code     string `json:"code"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}
	verified := false
	if req.Password != "" {
		if hash, err := s.DB.GetSetting(r.Context(), storage.SettingAdminPasswordHash); err == nil && auth.VerifyPassword(hash, req.Password) {
			verified = true
		}
	}
	if !verified && req.Code != "" {
		if secret, err := s.DB.GetSetting(r.Context(), storage.SettingTOTPSecret); err == nil && auth.VerifyTOTP(secret, req.Code, time.Now()) {
			verified = true
		}
	}
	if !verified {
		writeError(w, http.StatusUnauthorized, "請輸入正確的管理員密碼或 2FA 驗證碼以關閉 2FA")
		return
	}
	if err := s.DB.SetSettings(r.Context(), map[string]string{
		storage.SettingTOTPEnabled: "false",
		storage.SettingTOTPSecret:  "",
	}); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"enabled": false})
}
