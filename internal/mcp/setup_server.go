package mcp

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"

	"github.com/ethereum/go-ethereum/common"
	"github.com/mintrail/mintrail/internal/core/auth"
	"github.com/mintrail/mintrail/internal/core/hdwallet"
	"github.com/mintrail/mintrail/internal/storage"
	"github.com/mintrail/mintrail/internal/version"
)

// SetupServer exposes a zero-touch initial deployment MCP server at POST /api/setup/mcp.
// SECURITY: Once Mintrail setup is completed, all mutating setup tools permanently lock
// themselves so no unauthenticated caller can ever modify a live Mintrail instance.
type SetupServer struct {
	DB             *storage.DB
	BaseURL        string
	ReloadWatchers func(ctx context.Context) error
}

func (s *SetupServer) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if err != nil {
		writeRPC(w, rpcResponse{JSONRPC: "2.0", Error: &rpcError{Code: -32700, Message: "failed to read body"}})
		return
	}
	resp, isNotif := s.HandleJSON(r.Context(), raw)
	if isNotif {
		w.WriteHeader(http.StatusAccepted)
		return
	}
	writeRPC(w, resp)
}

func (s *SetupServer) HandleJSON(ctx context.Context, raw []byte) (rpcResponse, bool) {
	var req rpcRequest
	if err := json.Unmarshal(raw, &req); err != nil {
		return rpcResponse{JSONRPC: "2.0", Error: &rpcError{Code: -32700, Message: "parse error"}}, false
	}
	if req.JSONRPC == "" {
		req.JSONRPC = "2.0"
	}
	if len(bytes.TrimSpace(req.ID)) == 0 && strings.HasPrefix(req.Method, "notifications/") {
		return rpcResponse{}, true
	}

	switch req.Method {
	case "initialize":
		return rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"protocolVersion": ProtocolVersion,
				"capabilities":    map[string]any{"tools": map[string]any{"listChanged": false}},
				"serverInfo":      map[string]any{"name": "mintrail-setup-mcp", "version": version.Version},
			},
		}, false

	case "ping":
		return rpcResponse{JSONRPC: "2.0", ID: req.ID, Result: map[string]any{}}, false

	case "tools/list":
		return rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result:  map[string]any{"tools": s.listSetupTools()},
		}, false

	case "tools/call":
		var call struct {
			Name      string          `json:"name"`
			Arguments json.RawMessage `json:"arguments"`
		}
		if err := json.Unmarshal(req.Params, &call); err != nil {
			return rpcResponse{JSONRPC: "2.0", ID: req.ID, Error: &rpcError{Code: -32602, Message: "invalid params"}}, false
		}
		out, isErr := s.callSetupTool(ctx, call.Name, call.Arguments)
		rawOut, _ := json.MarshalIndent(out, "", "  ")
		return rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"content": []map[string]any{{"type": "text", "text": string(rawOut)}},
				"isError": isErr,
			},
		}, false

	default:
		return rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Error:   &rpcError{Code: -32601, Message: fmt.Sprintf("method not found: %s", req.Method)},
		}, false
	}
}

func (s *SetupServer) listSetupTools() []toolSpec {
	return []toolSpec{
		{
			Name:        "get_setup_status",
			Description: "Check if this Mintrail instance is initialized and list available blockchain networks.",
			InputSchema: map[string]any{"type": "object", "properties": map[string]any{}},
		},
		{
			Name:        "validate_xpub",
			Description: "Validate a read-only BIP-32 xPub key and preview the first 3 derived 0x deposit addresses.",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"xpub": map[string]any{"type": "string", "description": "BIP-32 xpub string (never a private key or seed phrase)"},
				},
				"required": []string{"xpub"},
			},
		},
		{
			Name:        "complete_setup",
			Description: "Initialize a fresh Mintrail instance (admin password, brand name, xPub or 0x address, enabled chains, optional USDC discount) and return the generated api_key and webhook_secret. Permanently locks /api/setup/mcp once completed.",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"admin_password":        map[string]any{"type": "string", "description": "Admin login password (minimum 8 characters)"},
					"brand_name":            map[string]any{"type": "string", "description": "Merchant or store brand name"},
					"receive_mode":          map[string]any{"type": "string", "description": "'xpub' (recommended) or 'address'"},
					"xpub":                  map[string]any{"type": "string", "description": "Read-only BIP-32 xPub (when receive_mode is 'xpub')"},
					"static_address":        map[string]any{"type": "string", "description": "0x EVM wallet address (when receive_mode is 'address')"},
					"enabled_chains":        map[string]any{"type": "array", "items": map[string]any{"type": "string"}, "description": "EVM chain IDs to enable, e.g. ['base', 'arbitrum', 'polygon']"},
					"usdc_discount_percent": map[string]any{"type": "number", "description": "Optional USDC checkout discount percent (0-99)"},
				},
				"required": []string{"admin_password", "brand_name"},
			},
		},
		{
			Name:        "generate_deploy_checklist",
			Description: "Generate a ready-to-use .env template, Docker Compose command, DNS A-record instructions, and MCP client config for deploying Mintrail.",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"domain": map[string]any{"type": "string", "description": "Public domain name, e.g. pay.yourdomain.com"},
					"stack":  map[string]any{"type": "string", "description": "Deployment stack: docker | binary | railway (default docker)"},
				},
				"required": []string{"domain"},
			},
		},
	}
}

func (s *SetupServer) callSetupTool(ctx context.Context, name string, rawArgs json.RawMessage) (any, bool) {
	done, _ := s.DB.IsSetupCompleted(ctx)

	switch name {
	case "get_setup_status":
		chains, _ := s.DB.ListChainConfigs(ctx, false)
		chainIDs := make([]string, 0, len(chains))
		for _, c := range chains {
			chainIDs = append(chainIDs, c.ChainID)
		}
		return map[string]any{
			"setup_completed":  done,
			"available_chains": chainIDs,
			"mcp_endpoint":     strings.TrimRight(s.BaseURL, "/") + "/mcp",
		}, false

	case "generate_deploy_checklist":
		var args struct {
			Domain string `json:"domain"`
			Stack  string `json:"stack"`
		}
		_ = json.Unmarshal(rawArgs, &args)
		dom := strings.TrimSpace(args.Domain)
		if dom == "" {
			dom = "pay.yourdomain.com"
		}
		stack := strings.ToLower(strings.TrimSpace(args.Stack))
		if stack == "" {
			stack = "docker"
		}
		masterKey, _ := auth.GenerateRandomHex(32)
		envTemplate := fmt.Sprintf("MINTRAIL_DOMAIN=%s\nMINTRAIL_BASE_URL=https://%s\nMINTRAIL_TRUST_PROXY=true\nMINTRAIL_MASTER_KEY=%s\nMINTRAIL_X402_PRICE_USD=0.10\n", dom, dom, masterKey)
		cmd := "git clone https://github.com/T5A111/Mintrail.git && cd Mintrail && docker compose up -d"
		if stack == "binary" {
			cmd = "MINTRAIL_ADDR=:8080 MINTRAIL_BASE_URL=https://" + dom + " ./mintrail"
		}
		return map[string]any{
			"domain":           dom,
			"stack":            stack,
			"dns_instruction":  fmt.Sprintf("Create an A record for %s pointing to your VPS public IPv4 address.", dom),
			"env_file_content": envTemplate,
			"start_command":    cmd,
			"setup_mcp_url":    fmt.Sprintf("https://%s/api/setup/mcp", dom),
			"prod_mcp_url":     fmt.Sprintf("https://%s/mcp", dom),
		}, false

	case "validate_xpub":
		if done {
			return map[string]string{"error": "setup already completed; /api/setup/mcp is permanently locked"}, true
		}
		var args struct {
			XPub string `json:"xpub"`
		}
		if err := json.Unmarshal(rawArgs, &args); err != nil || strings.TrimSpace(args.XPub) == "" {
			return map[string]string{"error": "xpub is required"}, true
		}
		if _, err := hdwallet.ParseXPub(strings.TrimSpace(args.XPub)); err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		previews := make([]string, 0, 3)
		for i := uint32(0); i < 3; i++ {
			addr, err := hdwallet.DeriveEVMAddress(strings.TrimSpace(args.XPub), i)
			if err != nil {
				return map[string]string{"error": err.Error()}, true
			}
			previews = append(previews, addr)
		}
		return map[string]any{"valid": true, "preview_addresses": previews}, false

	case "complete_setup":
		if done {
			return map[string]string{"error": "setup already completed; /api/setup/mcp is permanently locked. Use POST /mcp with Bearer API Key."}, true
		}
		var args struct {
			AdminPassword       string   `json:"admin_password"`
			BrandName           string   `json:"brand_name"`
			ReceiveMode         string   `json:"receive_mode"`
			XPub                string   `json:"xpub"`
			StaticAddress       string   `json:"static_address"`
			EnabledChains       []string `json:"enabled_chains"`
			USDCDiscountPercent float64  `json:"usdc_discount_percent"`
		}
		if err := json.Unmarshal(rawArgs, &args); err != nil {
			return map[string]string{"error": "invalid arguments: " + err.Error()}, true
		}
		passHash, err := auth.HashPassword(args.AdminPassword)
		if err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		mode := strings.ToLower(strings.TrimSpace(args.ReceiveMode))
		if mode == "" {
			if strings.TrimSpace(args.XPub) != "" {
				mode = storage.ReceiveModeXPub
			} else {
				mode = storage.ReceiveModeAddress
			}
		}
		var cleanXPub, cleanAddr string
		if mode == storage.ReceiveModeAddress {
			trimmed := strings.TrimSpace(args.StaticAddress)
			if !common.IsHexAddress(trimmed) {
				return map[string]string{"error": "valid 0x EVM static_address is required for address mode"}, true
			}
			cleanAddr = strings.ToLower(common.HexToAddress(trimmed).Hex())
		} else {
			cleanXPub = strings.TrimSpace(args.XPub)
			if _, err := hdwallet.ParseXPub(cleanXPub); err != nil {
				return map[string]string{"error": "invalid xpub: " + err.Error()}, true
			}
		}

		enabledSet := make(map[string]bool)
		for _, id := range args.EnabledChains {
			if t := strings.ToLower(strings.TrimSpace(id)); t != "" {
				enabledSet[t] = true
			}
		}
		if len(enabledSet) == 0 {
			enabledSet["base"] = true
			enabledSet["arbitrum"] = true
			enabledSet["polygon"] = true
		}

		sessionSecret, err := auth.GenerateRandomHex(32)
		if err != nil {
			return map[string]string{"error": "failed to generate session secret"}, true
		}
		plainAPIKey, apiKeyHash, apiKeyPrefix, err := auth.GenerateAPIKey()
		if err != nil {
			return map[string]string{"error": "failed to generate API key"}, true
		}
		webhookSecret, err := auth.GenerateRandomHex(24)
		if err != nil {
			return map[string]string{"error": "failed to generate webhook secret"}, true
		}

		brandName := strings.TrimSpace(args.BrandName)
		if brandName == "" {
			brandName = "Mintrail"
		}
		discountPct := args.USDCDiscountPercent
		if discountPct < 0 {
			discountPct = 0
		}
		if discountPct > 99 {
			discountPct = 99
		}

		allChains, _ := s.DB.ListChainConfigs(ctx, false)
		for _, c := range allChains {
			_ = s.DB.UpdateChainConfig(ctx, c.ChainID, enabledSet[c.ChainID], c.RPCURLs, c.RequiredConfirmations)
		}

		if err := s.DB.SetSettings(ctx, map[string]string{
			storage.SettingAdminPasswordHash:   passHash,
			storage.SettingReceiveMode:         mode,
			storage.SettingStaticAddress:       cleanAddr,
			storage.SettingXPub:                cleanXPub,
			storage.SettingBrandName:           brandName,
			storage.SettingSessionSecret:       sessionSecret,
			storage.SettingAPIKeyHash:          apiKeyHash,
			storage.SettingAPIKeyPrefix:        apiKeyPrefix,
			storage.SettingWebhookSecret:       webhookSecret,
			storage.SettingUSDCDiscountPercent: fmt.Sprintf("%.2f", discountPct),
			storage.SettingSetupCompleted:      "true",
		}); err != nil {
			return map[string]string{"error": err.Error()}, true
		}

		if s.ReloadWatchers != nil {
			_ = s.ReloadWatchers(ctx)
		}

		base := strings.TrimRight(s.BaseURL, "/")
		return map[string]any{
			"setup_completed": true,
			"setup_mcp_locked": true,
			"api_key":         plainAPIKey,
			"webhook_secret":  webhookSecret,
			"admin_url":       base + "/admin",
			"next_mcp_config": map[string]any{
				"url": base + "/mcp",
				"headers": map[string]string{
					"Authorization": "Bearer " + plainAPIKey,
				},
			},
		}, false

	default:
		return map[string]string{"error": "unknown setup tool: " + name}, true
	}
}
