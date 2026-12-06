package api

import (
	"fmt"
	"net/http"
	"strings"
)

// handleLLMsTxt serves a concise, machine-readable integration guide at /llms.txt
// so AI coding assistants (Cursor, Claude Code, Antigravity, Codex) can integrate
// Mintrail into any merchant's app in seconds without hallucinating endpoints.
func (s *Server) handleLLMsTxt(w http.ResponseWriter, r *http.Request) {
	base := strings.TrimRight(s.BaseURL, "/")
	if base == "" {
		scheme := "https"
		if r.TLS == nil && strings.HasPrefix(r.Host, "localhost") {
			scheme = "http"
		}
		base = scheme + "://" + r.Host
	}

	content := fmt.Sprintf(`# Mintrail — AI Integration Guide (llms.txt)
> Self-hosted, zero-private-key stablecoin payment gateway (USDC / USDT on Base, Arbitrum, Polygon).
> Base URL: %s

## 1. Environment Variables (Merchant App)
Store these in the merchant's backend environment (never expose in frontend code):
- MINTRAIL_BASE_URL=%s
- MINTRAIL_API_KEY=mtr_live_...
- MINTRAIL_WEBHOOK_SECRET=whsec_...

## 2. Create a Payment Order (Backend REST API)
POST %s/api/v1/orders
Headers:
  Authorization: Bearer $MINTRAIL_API_KEY
  Content-Type: application/json
Body (JSON):
{
  "external_id": "user_or_invoice_id",
  "title": "Product or Plan Name",
  "amount_usd": "29.99",
  "redirect_url": "https://merchant.example/thanks",
  "metadata_json": "{\"plan\":\"pro\"}",
  "ttl_minutes": 30
}
Response (201 Created):
{
  "id": "ord_...",
  "status": "pending",
  "amount_usd": "29.99",
  "amount_units": "29990000",
  "receive_address": "0x...",
  "checkout_url": "%s/checkout/ord_...",
  "expires_at": "2026-12-04T12:00:00Z"
}
Note: Always pass amount_usd as a decimal string (never float). Redirect the buyer to checkout_url or open the Drop-in Modal.

## 3. Drop-in Modal (Frontend, Optional)
Include once:
  <script src="%s/embed.js" defer></script>
Declarative (Payment Link):
  <button data-mintrail-slug="pro-plan">Pay Now</button>
Programmatic (Dynamic Order):
  window.Mintrail.open({
    orderId: "ord_...",
    onPaid: (ev) => { /* ev: { orderId, txHash, chainId, token } */ }
  });

## 4. Verify Webhook Signature (Backend)
Mintrail sends HTTP POST to the merchant's configured Webhook URL on:
  - order.created
  - order.paid
  - order.expired
  - webhook.test

Headers:
  X-Mintrail-Event: order.paid
  X-Mintrail-Signature: t=<unix_timestamp>,v1=<hex_hmac_sha256>

Verification algorithm (MUST use raw request body bytes and constant-time compare):
  1. Parse t and v1 from X-Mintrail-Signature.
  2. Reject if |now - t| > 300 seconds.
  3. Compute expected = HMAC-SHA256(key=MINTRAIL_WEBHOOK_SECRET, msg="<t>.<rawBody>") as lowercase hex.
  4. Compare expected and v1 with constant-time equality.
  5. Only fulfill/upgrade when payload.event === "order.paid". Use payload.data.external_id to identify the merchant's user/order.
  6. Return HTTP 200 OK quickly; non-2xx responses are retried automatically with exponential backoff.

## 5. Check Order Status (Optional Polling)
GET %s/api/v1/orders/{id}
Header: Authorization: Bearer $MINTRAIL_API_KEY
`, base, base, base, base, base, base)

	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(content))
}
