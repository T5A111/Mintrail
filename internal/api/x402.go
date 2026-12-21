package api

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/storage"
)

const (
	// X402PaymentHeader is sent by AI agents or HTTP clients to prove USDC payment.
	X402PaymentHeader = "X-PAYMENT"
	// X402PaymentRequiredHeader carries base64-encoded JSON payment requirements on HTTP 402 responses.
	X402PaymentRequiredHeader = "X-PAYMENT-REQUIRED"
	// X402PaymentResponseHeader confirms settled payment details on successful responses.
	X402PaymentResponseHeader = "X-PAYMENT-RESPONSE"
)

// X402Requirement describes one accepted USDC payment rail per the HTTP 402 (x402) protocol.
type X402Requirement struct {
	Scheme            string            `json:"scheme"`
	Network           string            `json:"network"`
	MaxAmountRequired string            `json:"maxAmountRequired"`
	Resource          string            `json:"resource"`
	Description       string            `json:"description"`
	MimeType          string            `json:"mimeType"`
	PayTo             string            `json:"payTo"`
	MaxTimeoutSeconds int               `json:"maxTimeoutSeconds"`
	Asset             string            `json:"asset"`
	Extra             map[string]string `json:"extra,omitempty"`
}

// X402PaymentRequiredResponse is the standard HTTP 402 response body.
type X402PaymentRequiredResponse struct {
	X402Version int               `json:"x402Version"`
	Error       string            `json:"error,omitempty"`
	Accepts     []X402Requirement `json:"accepts"`
}

// X402PaymentProof is decoded from the base64 X-PAYMENT request header.
type X402PaymentProof struct {
	X402Version int    `json:"x402Version"`
	Scheme      string `json:"scheme"`
	Network     string `json:"network"`
	Payload     struct {
		OrderID string `json:"orderId"`
		TxHash  string `json:"txHash"`
		Payer   string `json:"payer,omitempty"`
	} `json:"payload"`
}

// X402Middleware protects an HTTP endpoint with standard HTTP 402 (x402) USDC micropayments.
// Every payment address is derived strictly from the merchant's xPub (zero server private keys).
func (s *Server) X402Middleware(priceUSD, description string) func(http.Handler) http.Handler {
	if strings.TrimSpace(priceUSD) == "" {
		priceUSD = "0.10"
	}
	if strings.TrimSpace(description) == "" {
		description = "Mintrail x402 API Micropayment"
	}

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			rawProof := strings.TrimSpace(r.Header.Get(X402PaymentHeader))
			if rawProof != "" {
				proof, err := decodeX402Proof(rawProof)
				if err == nil && proof.Payload.OrderID != "" {
					ord, dbErr := s.DB.GetOrderByID(r.Context(), proof.Payload.OrderID)
					if dbErr == nil && ord.Status == storage.OrderStatusPaid {
						// Optionally validate txHash matches if supplied.
						if proof.Payload.TxHash == "" || strings.EqualFold(ord.PaidTxHash, proof.Payload.TxHash) {
							respMeta, _ := json.Marshal(map[string]any{
								"success":     true,
								"orderId":     ord.ID,
								"transaction": ord.PaidTxHash,
								"network":     ord.PaidChainID,
							})
							w.Header().Set(X402PaymentResponseHeader, base64.StdEncoding.EncodeToString(respMeta))
							next.ServeHTTP(w, r)
							return
						}
					}
				}
				s.writeX402Challenge(w, r, priceUSD, description, "invalid or unpaid X-PAYMENT proof")
				return
			}

			s.writeX402Challenge(w, r, priceUSD, description, "payment required")
		})
	}
}

func (s *Server) writeX402Challenge(w http.ResponseWriter, r *http.Request, priceUSD, description, reason string) {
	zeroDiscount := 0.0
	ord, err := s.Orders.CreateOrder(r.Context(), order.CreateOrderInput{
		Title:               description,
		AmountUSD:           priceUSD,
		FiatAmount:          priceUSD,
		FiatCurrency:        "USD",
		USDCDiscountPercent: &zeroDiscount,
		TTL:                 15 * time.Minute,
	})
	if err != nil {
		writeError(w, http.StatusServiceUnavailable, fmt.Sprintf("x402 unavailable: %v", err))
		return
	}

	reqBody := X402PaymentRequiredResponse{
		X402Version: 1,
		Error:       reason,
		Accepts: []X402Requirement{
			{
				Scheme:            "exact",
				Network:           "base",
				MaxAmountRequired: ord.AmountUnits,
				Resource:          r.URL.Path,
				Description:       description,
				MimeType:          "application/json",
				PayTo:             ord.ReceiveAddress,
				MaxTimeoutSeconds: 900,
				Asset:             "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", // Base USDC
				Extra: map[string]string{
					"orderId":     ord.ID,
					"checkoutUrl": fmt.Sprintf("%s/pay/%s", strings.TrimRight(s.BaseURL, "/"), ord.ID),
				},
			},
		},
	}

	raw, _ := json.Marshal(reqBody)
	w.Header().Set(X402PaymentRequiredHeader, base64.StdEncoding.EncodeToString(raw))
	writeJSON(w, http.StatusPaymentRequired, reqBody)
}

func decodeX402Proof(headerVal string) (X402PaymentProof, error) {
	var proof X402PaymentProof
	decoded, err := base64.StdEncoding.DecodeString(headerVal)
	if err != nil {
		// Also accept raw JSON for developer convenience.
		if jErr := json.Unmarshal([]byte(headerVal), &proof); jErr != nil {
			return proof, err
		}
		return proof, nil
	}
	if err := json.Unmarshal(decoded, &proof); err != nil {
		return proof, err
	}
	return proof, nil
}

// handleX402Resource is a built-in x402-protected endpoint for AI agents and integration testing.
func (s *Server) handleX402Resource(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"ok":      true,
		"message": "x402 USDC micropayment verified",
		"time":    time.Now().UTC().Format(time.RFC3339),
	})
}
