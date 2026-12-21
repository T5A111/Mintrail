package mcp

import (
	"bufio"
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"math/big"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/mintrail/mintrail/internal/core/amount"
	"github.com/mintrail/mintrail/internal/core/fx"
	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/storage"
	"github.com/mintrail/mintrail/internal/version"
	"github.com/mintrail/mintrail/internal/webhook"
)

const ProtocolVersion = "2024-11-05"

var mcpSlugPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{1,62}$`)

// Server implements a Model Context Protocol (MCP) JSON-RPC 2.0 server backed by Mintrail's
// SQLite database and Order service. It can be served directly over Streamable HTTP (POST /mcp).
type Server struct {
	DB       *storage.DB
	Orders   *order.Service
	Webhooks *webhook.Dispatcher
	BaseURL  string
}

type rpcRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type rpcResponse struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

type toolSpec struct {
	Name        string         `json:"name"`
	Description string         `json:"description"`
	InputSchema map[string]any `json:"inputSchema"`
}

// ServeHTTP handles MCP Streamable HTTP JSON-RPC 2.0 requests on POST /mcp.
func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, 2<<20))
	if err != nil {
		writeRPC(w, rpcResponse{JSONRPC: "2.0", Error: &rpcError{Code: -32700, Message: "failed to read body"}})
		return
	}
	resp, isNotification := s.HandleJSON(r.Context(), raw)
	if isNotification {
		w.WriteHeader(http.StatusAccepted)
		return
	}
	writeRPC(w, resp)
}

func writeRPC(w http.ResponseWriter, resp rpcResponse) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(resp)
}

// HandleJSON processes a single JSON-RPC 2.0 MCP message and returns the response envelope.
func (s *Server) HandleJSON(ctx context.Context, raw []byte) (rpcResponse, bool) {
	var req rpcRequest
	if err := json.Unmarshal(raw, &req); err != nil {
		return rpcResponse{JSONRPC: "2.0", Error: &rpcError{Code: -32700, Message: "parse error"}}, false
	}
	if req.JSONRPC == "" {
		req.JSONRPC = "2.0"
	}

	// JSON-RPC notifications have no id and expect no response payload.
	isNotification := len(bytes.TrimSpace(req.ID)) == 0 && strings.HasPrefix(req.Method, "notifications/")
	if isNotification {
		return rpcResponse{}, true
	}

	switch req.Method {
	case "initialize":
		return rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"protocolVersion": ProtocolVersion,
				"capabilities": map[string]any{
					"tools": map[string]any{"listChanged": false},
				},
				"serverInfo": map[string]any{
					"name":    "mintrail-mcp",
					"version": version.Version,
				},
			},
		}, false

	case "ping":
		return rpcResponse{JSONRPC: "2.0", ID: req.ID, Result: map[string]any{}}, false

	case "tools/list":
		return rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"tools": s.listTools(),
			},
		}, false

	case "tools/call":
		var call struct {
			Name      string          `json:"name"`
			Arguments json.RawMessage `json:"arguments"`
		}
		if err := json.Unmarshal(req.Params, &call); err != nil {
			return rpcResponse{JSONRPC: "2.0", ID: req.ID, Error: &rpcError{Code: -32602, Message: "invalid tools/call params"}}, false
		}
		out, isErr := s.callTool(ctx, call.Name, call.Arguments)
		rawOut, _ := json.MarshalIndent(out, "", "  ")
		return rpcResponse{
			JSONRPC: "2.0",
			ID:      req.ID,
			Result: map[string]any{
				"content": []map[string]any{
					{"type": "text", "text": string(rawOut)},
				},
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

func (s *Server) listTools() []toolSpec {
	return []toolSpec{
		{
			Name:        "create_order",
			Description: "Create a new Mintrail payment order (zero-private-key USDC/USDT + enabled fiat channels) and return the hosted checkout URL and receiving address.",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"title":                 map[string]any{"type": "string", "description": "Order or product title"},
					"amount_usd":            map[string]any{"type": "string", "description": "Decimal amount string, e.g. '29.00'"},
					"currency":              map[string]any{"type": "string", "description": "Optional ISO currency (USD, TWD, CNY, JPY, EUR, etc.). Defaults to USD."},
					"usdc_discount_percent": map[string]any{"type": "number", "description": "Optional USDC exclusive discount percentage (0-99)."},
					"external_id":           map[string]any{"type": "string", "description": "Optional merchant invoice or user ID."},
					"redirect_url":          map[string]any{"type": "string", "description": "Optional URL to redirect buyer after payment."},
					"ttl_minutes":           map[string]any{"type": "integer", "description": "Order expiration window in minutes (default 30)."},
				},
				"required": []string{"title", "amount_usd"},
			},
		},
		{
			Name:        "get_order",
			Description: "Fetch live status, payment method (e.g. usdc_base, linepay, stripe, wechat_native), transaction hash, and amounts for a Mintrail order.",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"order_id": map[string]any{"type": "string", "description": "Mintrail order ID (e.g. ord_...)"},
				},
				"required": []string{"order_id"},
			},
		},
		{
			Name:        "list_orders",
			Description: "List recent Mintrail orders with optional status filter (pending, confirming, paid, expired).",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"status": map[string]any{"type": "string", "description": "Optional filter: pending | confirming | paid | expired"},
					"limit":  map[string]any{"type": "integer", "description": "Max orders to return (1-100, default 20)"},
				},
			},
		},
		{
			Name:        "create_payment_link",
			Description: "Create a reusable shareable Mintrail payment link (/p/{slug}) for a product or subscription.",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"slug":         map[string]any{"type": "string", "description": "URL slug (lowercase letters, digits, hyphens, e.g. 'pro-plan')"},
					"title":        map[string]any{"type": "string", "description": "Product title"},
					"amount_usd":   map[string]any{"type": "string", "description": "Decimal price string, e.g. '29.00'"},
					"currency":     map[string]any{"type": "string", "description": "Optional ISO currency (defaults to USD)"},
					"description":  map[string]any{"type": "string", "description": "Optional short description"},
					"redirect_url": map[string]any{"type": "string", "description": "Optional post-payment redirect URL"},
				},
				"required": []string{"slug", "title", "amount_usd"},
			},
		},
		{
			Name:        "list_payment_links",
			Description: "List all reusable Mintrail payment links and their public /p/{slug} URLs.",
			InputSchema: map[string]any{
				"type":       "object",
				"properties": map[string]any{},
			},
		},
		{
			Name:        "get_revenue_summary",
			Description: "Calculate paid order count and total USD revenue over the past N days (default 30).",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"days": map[string]any{"type": "integer", "description": "Lookback window in days (default 30, 1 for today)"},
				},
			},
		},
		{
			Name:        "toggle_payment_link",
			Description: "Enable or disable a reusable payment link by ID or slug.",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"id":     map[string]any{"type": "string", "description": "Payment link ID (optional if slug is provided)"},
					"slug":   map[string]any{"type": "string", "description": "Payment link slug (optional if id is provided)"},
					"active": map[string]any{"type": "boolean", "description": "true to activate, false to disable"},
				},
				"required": []string{"active"},
			},
		},
		{
			Name:        "mark_order_paid",
			Description: "Manually mark a pending, confirming, or expired order as paid (e.g. after verifying an underpaid exchange withdrawal) and trigger fulfillment webhooks.",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"order_id": map[string]any{"type": "string", "description": "Mintrail order ID"},
					"tx_hash":  map[string]any{"type": "string", "description": "Optional on-chain tx hash or reference note"},
				},
				"required": []string{"order_id"},
			},
		},
		{
			Name:        "list_webhook_deliveries",
			Description: "Inspect recent outgoing webhook delivery logs (status, HTTP code, last error) globally or for a specific order.",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"order_id": map[string]any{"type": "string", "description": "Optional order ID to filter deliveries"},
					"limit":    map[string]any{"type": "integer", "description": "Max records to return (default 20)"},
				},
			},
		},
		{
			Name:        "retry_webhook",
			Description: "Immediately retry a failed or pending webhook delivery by delivery_id.",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"delivery_id": map[string]any{"type": "string", "description": "Webhook delivery ID (e.g. whd_...)"},
				},
				"required": []string{"delivery_id"},
			},
		},
		{
			Name:        "update_usdc_discount",
			Description: "Update the global USDC exclusive auto-discount percentage (0 to 99) displayed on checkout.",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"discount_percent": map[string]any{"type": "number", "description": "Discount percentage, e.g. 5 for 5% off (0 disables discount)"},
				},
				"required": []string{"discount_percent"},
			},
		},
	}
}

func (s *Server) callTool(ctx context.Context, name string, rawArgs json.RawMessage) (any, bool) {
	base := strings.TrimRight(s.BaseURL, "/")
	switch name {
	case "create_order":
		var args struct {
			Title               string   `json:"title"`
			AmountUSD           string   `json:"amount_usd"`
			Currency            string   `json:"currency"`
			USDCDiscountPercent *float64 `json:"usdc_discount_percent"`
			ExternalID          string   `json:"external_id"`
			RedirectURL         string   `json:"redirect_url"`
			TTLMinutes          int      `json:"ttl_minutes"`
		}
		if err := json.Unmarshal(rawArgs, &args); err != nil {
			return map[string]string{"error": "invalid arguments: " + err.Error()}, true
		}
		cur := strings.ToUpper(strings.TrimSpace(args.Currency))
		if cur == "" {
			cur = "USD"
		}
		var amountUnits string
		amountUSD := strings.TrimSpace(args.AmountUSD)
		fiatAmt := amountUSD
		if cur != "USD" {
			units, err := fx.ConvertToUSDUnits(ctx, amountUSD, cur)
			if err != nil {
				return map[string]string{"error": err.Error()}, true
			}
			amountUnits = units.String()
			amountUSD = ""
		}
		ttl := order.DefaultOrderTTL
		if args.TTLMinutes > 0 && args.TTLMinutes <= 24*60 {
			ttl = time.Duration(args.TTLMinutes) * time.Minute
		}
		ord, err := s.Orders.CreateOrder(ctx, order.CreateOrderInput{
			ExternalID:          args.ExternalID,
			Title:               args.Title,
			AmountUSD:           amountUSD,
			AmountUnits:         amountUnits,
			FiatAmount:          fiatAmt,
			FiatCurrency:        cur,
			USDCDiscountPercent: args.USDCDiscountPercent,
			RedirectURL:         args.RedirectURL,
			TTL:                 ttl,
		})
		if err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		amt, _ := amount.ParseRawUnits(ord.AmountUnits)
		return map[string]any{
			"order_id":        ord.ID,
			"title":           ord.Title,
			"status":          ord.Status,
			"amount_usd":      amount.FormatUnits(amt, amount.StablecoinDecimals),
			"fiat_amount":     fiatAmt,
			"fiat_currency":   cur,
			"receive_address": ord.ReceiveAddress,
			"checkout_url":    fmt.Sprintf("%s/checkout/%s", base, ord.ID),
			"expires_at":      ord.ExpiresAt.UTC().Format(time.RFC3339),
		}, false

	case "get_order":
		var args struct {
			OrderID string `json:"order_id"`
		}
		if err := json.Unmarshal(rawArgs, &args); err != nil || strings.TrimSpace(args.OrderID) == "" {
			return map[string]string{"error": "order_id is required"}, true
		}
		ord, err := s.DB.GetOrderByID(ctx, strings.TrimSpace(args.OrderID))
		if err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		amt, _ := amount.ParseRawUnits(ord.AmountUnits)
		rec, _ := amount.ParseRawUnits(ord.ReceivedUnits)
		fiatAmt, fiatCur, discountPct, pm := s.DB.GetOrderPricingMetadata(ctx, ord.ID)
		return map[string]any{
			"order_id":              ord.ID,
			"external_id":           ord.ExternalID,
			"title":                 ord.Title,
			"status":                ord.Status,
			"amount_usd":            amount.FormatUnits(amt, amount.StablecoinDecimals),
			"received_usd":          amount.FormatUnits(rec, amount.StablecoinDecimals),
			"fiat_amount":           fiatAmt,
			"fiat_currency":         fiatCur,
			"usdc_discount_percent": discountPct,
			"payment_method":        pm,
			"paid_chain_id":         ord.PaidChainID,
			"paid_token":            ord.PaidToken,
			"paid_tx_hash":          ord.PaidTxHash,
			"receive_address":       ord.ReceiveAddress,
			"checkout_url":          fmt.Sprintf("%s/checkout/%s", base, ord.ID),
			"created_at":            ord.CreatedAt.UTC().Format(time.RFC3339),
		}, false

	case "list_orders":
		var args struct {
			Status string `json:"status"`
			Limit  int    `json:"limit"`
		}
		_ = json.Unmarshal(rawArgs, &args)
		limit := args.Limit
		if limit <= 0 || limit > 100 {
			limit = 20
		}
		rows, err := s.DB.ListOrders(ctx, limit)
		if err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		wantStatus := strings.ToLower(strings.TrimSpace(args.Status))
		out := make([]map[string]any, 0, len(rows))
		for _, ord := range rows {
			if wantStatus != "" && strings.ToLower(ord.Status) != wantStatus {
				continue
			}
			amt, _ := amount.ParseRawUnits(ord.AmountUnits)
			_, _, _, pm := s.DB.GetOrderPricingMetadata(ctx, ord.ID)
			out = append(out, map[string]any{
				"order_id":       ord.ID,
				"title":          ord.Title,
				"status":         ord.Status,
				"amount_usd":     amount.FormatUnits(amt, amount.StablecoinDecimals),
				"payment_method": pm,
				"checkout_url":   fmt.Sprintf("%s/checkout/%s", base, ord.ID),
				"created_at":     ord.CreatedAt.UTC().Format(time.RFC3339),
			})
		}
		return map[string]any{"count": len(out), "orders": out}, false

	case "create_payment_link":
		var args struct {
			Slug        string `json:"slug"`
			Title       string `json:"title"`
			AmountUSD   string `json:"amount_usd"`
			Currency    string `json:"currency"`
			Description string `json:"description"`
			RedirectURL string `json:"redirect_url"`
		}
		if err := json.Unmarshal(rawArgs, &args); err != nil {
			return map[string]string{"error": "invalid arguments: " + err.Error()}, true
		}
		slug := strings.ToLower(strings.TrimSpace(args.Slug))
		if !mcpSlugPattern.MatchString(slug) {
			return map[string]string{"error": "slug must be 2-63 lowercase letters, digits, or hyphens"}, true
		}
		cur := strings.ToUpper(strings.TrimSpace(args.Currency))
		if cur == "" {
			cur = "USD"
		}
		var unitsStr string
		if cur != "USD" {
			u, err := fx.ConvertToUSDUnits(ctx, args.AmountUSD, cur)
			if err != nil {
				return map[string]string{"error": err.Error()}, true
			}
			unitsStr = u.String()
		} else {
			u, err := amount.ParsePositiveUnits(args.AmountUSD, amount.StablecoinDecimals)
			if err != nil {
				return map[string]string{"error": err.Error()}, true
			}
			unitsStr = u.String()
		}
		idBytes := make([]byte, 8)
		_, _ = rand.Read(idBytes)
		link := storage.PaymentLink{
			ID:          "lnk_" + hex.EncodeToString(idBytes),
			Slug:        slug,
			Title:       strings.TrimSpace(args.Title),
			Description: strings.TrimSpace(args.Description),
			AmountUnits: unitsStr,
			Currency:    cur,
			FiatAmount:  strings.TrimSpace(args.AmountUSD),
			RedirectURL: strings.TrimSpace(args.RedirectURL),
			Active:      true,
		}
		if err := s.DB.CreatePaymentLink(ctx, link); err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		return map[string]any{
			"id":    link.ID,
			"slug":  link.Slug,
			"title": link.Title,
			"url":   fmt.Sprintf("%s/p/%s", base, link.Slug),
		}, false

	case "list_payment_links":
		links, err := s.DB.ListPaymentLinks(ctx)
		if err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		out := make([]map[string]any, 0, len(links))
		for _, l := range links {
			u, _ := amount.ParseRawUnits(l.AmountUnits)
			out = append(out, map[string]any{
				"id":         l.ID,
				"slug":       l.Slug,
				"title":      l.Title,
				"amount_usd": amount.FormatUnits(u, amount.StablecoinDecimals),
				"active":     l.Active,
				"url":        fmt.Sprintf("%s/p/%s", base, l.Slug),
			})
		}
		return map[string]any{"count": len(out), "links": out}, false

	case "get_revenue_summary":
		var args struct {
			Days int `json:"days"`
		}
		_ = json.Unmarshal(rawArgs, &args)
		days := args.Days
		if days <= 0 {
			days = 30
		}
		since := time.Now().UTC().Add(-time.Duration(days) * 24 * time.Hour)
		orders, err := s.DB.ListOrders(ctx, 500)
		if err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		var paidCount int
		totalUnits := big.NewInt(0)
		byMethod := make(map[string]int)
		for _, ord := range orders {
			if ord.Status != storage.OrderStatusPaid {
				continue
			}
			ts := ord.CreatedAt
			if ord.PaidAt != nil {
				ts = *ord.PaidAt
			}
			if ts.Before(since) {
				continue
			}
			paidCount++
			if u, pErr := amount.ParseRawUnits(ord.AmountUnits); pErr == nil {
				totalUnits.Add(totalUnits, u)
			}
			_, _, _, pm := s.DB.GetOrderPricingMetadata(ctx, ord.ID)
			if pm == "" {
				pm = ord.PaidChainID
			}
			byMethod[pm]++
		}
		return map[string]any{
			"days":              days,
			"paid_orders":       paidCount,
			"total_revenue_usd": amount.FormatUnits(totalUnits, amount.StablecoinDecimals),
			"by_payment_method": byMethod,
		}, false

	case "toggle_payment_link":
		var args struct {
			ID     string `json:"id"`
			Slug   string `json:"slug"`
			Active bool   `json:"active"`
		}
		if err := json.Unmarshal(rawArgs, &args); err != nil {
			return map[string]string{"error": "invalid arguments: " + err.Error()}, true
		}
		var link storage.PaymentLink
		var err error
		if strings.TrimSpace(args.ID) != "" {
			link, err = s.DB.GetPaymentLinkByID(ctx, strings.TrimSpace(args.ID))
		} else if strings.TrimSpace(args.Slug) != "" {
			link, err = s.DB.GetPaymentLinkBySlug(ctx, strings.ToLower(strings.TrimSpace(args.Slug)))
		} else {
			return map[string]string{"error": "id or slug is required"}, true
		}
		if err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		link.Active = args.Active
		if err := s.DB.UpdatePaymentLink(ctx, link); err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		return map[string]any{
			"id":     link.ID,
			"slug":   link.Slug,
			"active": link.Active,
			"url":    fmt.Sprintf("%s/p/%s", base, link.Slug),
		}, false

	case "mark_order_paid":
		var args struct {
			OrderID string `json:"order_id"`
			TxHash  string `json:"tx_hash"`
		}
		if err := json.Unmarshal(rawArgs, &args); err != nil || strings.TrimSpace(args.OrderID) == "" {
			return map[string]string{"error": "order_id is required"}, true
		}
		ord, err := s.Orders.ManualMarkPaid(ctx, strings.TrimSpace(args.OrderID), strings.TrimSpace(args.TxHash))
		if err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		return map[string]any{
			"order_id":     ord.ID,
			"status":       ord.Status,
			"paid_tx_hash": ord.PaidTxHash,
		}, false

	case "list_webhook_deliveries":
		var args struct {
			OrderID string `json:"order_id"`
			Limit   int    `json:"limit"`
		}
		_ = json.Unmarshal(rawArgs, &args)
		var rows []storage.WebhookDelivery
		var err error
		if strings.TrimSpace(args.OrderID) != "" {
			rows, err = s.DB.ListWebhookDeliveriesByOrder(ctx, strings.TrimSpace(args.OrderID))
		} else {
			limit := args.Limit
			if limit <= 0 || limit > 100 {
				limit = 20
			}
			rows, err = s.DB.ListRecentWebhookDeliveries(ctx, limit)
		}
		if err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		out := make([]map[string]any, 0, len(rows))
		for _, d := range rows {
			out = append(out, map[string]any{
				"delivery_id":    d.ID,
				"order_id":       d.OrderID,
				"event_type":     d.EventType,
				"target_url":     d.TargetURL,
				"status":         d.Status,
				"attempt_count":  d.AttemptCount,
				"last_http_code": d.LastHTTPCode,
				"last_error":     d.LastError,
				"created_at":     d.CreatedAt.UTC().Format(time.RFC3339),
			})
		}
		return map[string]any{"count": len(out), "deliveries": out}, false

	case "retry_webhook":
		var args struct {
			DeliveryID string `json:"delivery_id"`
		}
		if err := json.Unmarshal(rawArgs, &args); err != nil || strings.TrimSpace(args.DeliveryID) == "" {
			return map[string]string{"error": "delivery_id is required"}, true
		}
		if err := s.DB.ResetWebhookDeliveryForRetry(ctx, strings.TrimSpace(args.DeliveryID)); err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		if s.Webhooks != nil {
			go s.Webhooks.ProcessDue(context.Background())
		}
		return map[string]any{
			"delivery_id": strings.TrimSpace(args.DeliveryID),
			"queued":      true,
		}, false

	case "update_usdc_discount":
		var args struct {
			DiscountPercent float64 `json:"discount_percent"`
		}
		if err := json.Unmarshal(rawArgs, &args); err != nil {
			return map[string]string{"error": "invalid arguments: " + err.Error()}, true
		}
		pct := args.DiscountPercent
		if pct < 0 || pct > 99 {
			return map[string]string{"error": "discount_percent must be between 0 and 99"}, true
		}
		val := fmt.Sprintf("%.2f", pct)
		if err := s.DB.SetSetting(ctx, storage.SettingUSDCDiscountPercent, val); err != nil {
			return map[string]string{"error": err.Error()}, true
		}
		return map[string]any{"usdc_discount_percent": val}, false

	default:
		return map[string]string{"error": "unknown tool: " + name}, true
	}
}

// RunStdioBridge runs a local MCP stdio server (`mintrail mcp`) that forwards JSON-RPC 2.0
// messages over stdin/stdout to a remote Mintrail instance's POST /mcp endpoint.
func RunStdioBridge(ctx context.Context, baseURL, apiKey string, stdin io.Reader, stdout io.Writer) error {
	endpoint := strings.TrimRight(strings.TrimSpace(baseURL), "/") + "/mcp"
	client := &http.Client{Timeout: 20 * time.Second}
	scanner := bufio.NewScanner(stdin)
	scanner.Buffer(make([]byte, 64*1024), 4*1024*1024)

	for scanner.Scan() {
		line := bytes.TrimSpace(scanner.Bytes())
		if len(line) == 0 {
			continue
		}
		req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(line))
		if err != nil {
			return err
		}
		req.Header.Set("Content-Type", "application/json")
		if strings.TrimSpace(apiKey) != "" {
			req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(apiKey))
		}
		resp, err := client.Do(req)
		if err != nil {
			errJSON, _ := json.Marshal(rpcResponse{
				JSONRPC: "2.0",
				Error:   &rpcError{Code: -32000, Message: "upstream mcp error: " + err.Error()},
			})
			_, _ = fmt.Fprintln(stdout, string(errJSON))
			continue
		}
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
		_ = resp.Body.Close()
		trimmed := bytes.TrimSpace(body)
		if len(trimmed) > 0 {
			_, _ = fmt.Fprintln(stdout, string(trimmed))
		}
	}
	return scanner.Err()
}
