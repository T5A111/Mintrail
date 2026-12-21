package provider

import (
	"context"
	"fmt"
	"net/http"
	"strings"
)

// CheckoutRequest carries normalized order data for creating an upstream fiat checkout session.
type CheckoutRequest struct {
	OrderID     string
	Title       string
	AmountFiat  string // Decimal string e.g. "29.00" or "950"
	Currency    string // ISO-4217 e.g. "USD", "TWD", "CNY"
	NotifyURL   string // Mintrail's webhook endpoint for this provider
	ReturnURL   string // Buyer redirect URL after checkout
	CancelURL   string
	BuyerEmail  string
	Preferred   string // Optional sub-method hint e.g. "linepay" | "credit"
}

// CheckoutResult is returned to the Mintrail dual-track checkout page (/pay/:id).
type CheckoutResult struct {
	ProviderID    string `json:"provider_id"`
	PaymentMethod string `json:"payment_method"`        // e.g. "wechat_native", "alipay_qr", "linepay", "ecpay", "stripe"
	ActionType    string `json:"action_type"`           // "qr" | "redirect" | "form_html"
	QRCodeURL     string `json:"qr_code_url,omitempty"` // Rendered directly as QR code on /pay/:id
	RedirectURL   string `json:"redirect_url,omitempty"`
	FormHTML      string `json:"form_html,omitempty"` // Auto-submitting POST form (ECPay / NewebPay)
	ProviderRef   string `json:"provider_ref,omitempty"`
}

// WebhookResult is the verified outcome of an asynchronous provider notification.
type WebhookResult struct {
	OrderID       string
	PaymentMethod string // Standardized method e.g. "wechat_native", "alipay_qr", "linepay", "ecpay_linepay", "stripe"
	ProviderTxID  string
	Paid          bool
	AckBody       string // Provider-required HTTP response body (e.g. "1|OK" for ECPay, "success" for Alipay)
	AckContent    string // Content-Type for ack response
}

// Config holds decrypted provider credentials + sandbox mode.
type Config struct {
	Sandbox bool
	Fields  map[string]string
}

func (c Config) Get(k string) string {
	if c.Fields == nil {
		return ""
	}
	return strings.TrimSpace(c.Fields[k])
}

// CheckoutProvider is the unified interface implemented by all fiat payment gateways.
type CheckoutProvider interface {
	ID() string
	DisplayName() string
	SecretFields() []string
	CreateCheckout(ctx context.Context, cfg Config, req CheckoutRequest) (CheckoutResult, error)
	VerifyWebhook(ctx context.Context, cfg Config, r *http.Request) (WebhookResult, error)
}

// Registry stores all registered CheckoutProvider adapters.
type Registry struct {
	providers map[string]CheckoutProvider
}

// NewDefaultRegistry registers all built-in Mintrail fiat payment adapters.
func NewDefaultRegistry() *Registry {
	r := &Registry{providers: make(map[string]CheckoutProvider)}
	for _, p := range []CheckoutProvider{
		NewWeChatProvider(),
		NewAlipayProvider(),
		NewLinePayProvider(),
		NewECPayProvider(),
		NewNewebPayProvider(),
		NewStripeProvider(),
		NewPolarProvider(),
		NewCreemProvider(),
		NewPayPalProvider(),
	} {
		r.providers[p.ID()] = p
	}
	return r
}

func (r *Registry) Get(id string) (CheckoutProvider, bool) {
	p, ok := r.providers[strings.ToLower(strings.TrimSpace(id))]
	return p, ok
}

func (r *Registry) All() []CheckoutProvider {
	order := []string{"wechat", "alipay", "linepay", "ecpay", "newebpay", "stripe", "polar", "creem", "paypal"}
	out := make([]CheckoutProvider, 0, len(order))
	for _, id := range order {
		if p, ok := r.providers[id]; ok {
			out = append(out, p)
		}
	}
	return out
}

func parseAmountCents(raw string) (int64, error) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return 0, fmt.Errorf("empty amount")
	}
	parts := strings.SplitN(s, ".", 2)
	var whole int64
	if _, err := fmt.Sscanf(parts[0], "%d", &whole); err != nil {
		return 0, fmt.Errorf("invalid amount %q", raw)
	}
	var frac int64
	if len(parts) == 2 {
		f := parts[1]
		if len(f) == 1 {
			f += "0"
		} else if len(f) > 2 {
			f = f[:2]
		}
		_, _ = fmt.Sscanf(f, "%d", &frac)
	}
	return whole*100 + frac, nil
}
