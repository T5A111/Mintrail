package api

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/mintrail/mintrail/internal/core/amount"
	"github.com/mintrail/mintrail/internal/core/fx"
	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/storage"
)

var slugPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{1,62}$`)

type paymentLinkResponse struct {
	ID          string    `json:"id"`
	Slug        string    `json:"slug"`
	Title       string    `json:"title"`
	Description string    `json:"description"`
	AmountUSD   string    `json:"amount_usd"`
	AmountUnits           string    `json:"amount_units"`
	RedirectURL           string    `json:"redirect_url"`
	StoreID               string    `json:"store_id,omitempty"`
	StoreName             string    `json:"store_name,omitempty"`
	StoreLogoURL          string    `json:"store_logo_url,omitempty"`
	StorePrimaryColor     string    `json:"store_primary_color,omitempty"`
	BillingIntervalDays   int       `json:"billing_interval_days,omitempty"`
	Currency              string    `json:"currency,omitempty"`
	FiatAmount            string    `json:"fiat_amount,omitempty"`
	Active                bool      `json:"active"`
	URL                   string    `json:"url"`
	RequiresLicenseDomain bool      `json:"requires_license_domain,omitempty"`
	RequiresEmail         bool      `json:"requires_email,omitempty"`
	CreatedAt             time.Time `json:"created_at"`
}

func (s *Server) isVendorProSlug(slug string) bool {
	return s.VendorProSlug != "" && strings.EqualFold(strings.TrimSpace(slug), strings.TrimSpace(s.VendorProSlug))
}

func (s *Server) linkHasLicenseKeys(ctx context.Context, linkID string) bool {
	if s.Pro == nil || !s.Pro.Flags().LicenseKeys || s.DB == nil {
		return false
	}
	var count int
	err := s.DB.QueryRowContext(ctx, `
		SELECT COUNT(*) FROM pro_license_keys
		WHERE order_id = '' AND (payment_link_id = ? OR payment_link_id = '*')
	`, linkID).Scan(&count)
	return err == nil && count > 0
}

func normalizeBuyerEmail(raw string) (string, error) {
	v := strings.TrimSpace(raw)
	if v == "" || len(v) > 254 || strings.ContainsAny(v, " \t\r\n") {
		return "", errors.New("請輸入有效的電子信箱以接收授權碼")
	}
	at := strings.IndexByte(v, '@')
	if at <= 0 || at == len(v)-1 {
		return "", errors.New("電子信箱格式不正確，請重新確認")
	}
	domainPart := v[at+1:]
	if !strings.Contains(domainPart, ".") || strings.HasPrefix(domainPart, ".") || strings.HasSuffix(domainPart, ".") {
		return "", errors.New("電子信箱格式不正確，請重新確認")
	}
	return v, nil
}

func normalizeLicenseDomain(raw string) (string, error) {
	v := strings.TrimSpace(raw)
	if v == "" {
		return "", errors.New("請輸入您要部署 Mintrail 的網域（例如 pay.yourdomain.com）")
	}
	if v == "*" {
		return "", errors.New("請輸入具體網域名稱（例如 pay.yourdomain.com）")
	}
	if strings.Contains(v, "://") {
		if u, err := url.Parse(v); err == nil && u.Hostname() != "" {
			v = u.Hostname()
		}
	} else {
		v = strings.Split(v, "/")[0]
		v = strings.Split(v, ":")[0]
	}
	v = strings.ToLower(strings.TrimSpace(v))
	if !strings.Contains(v, ".") || strings.ContainsAny(v, " \t\r\n") || len(v) > 253 {
		return "", errors.New("網域格式不正確，請輸入例如 pay.yourdomain.com")
	}
	return v, nil
}

func (s *Server) toLinkResponse(l storage.PaymentLink) paymentLinkResponse {
	units, _ := amount.ParseRawUnits(l.AmountUnits)
	base := strings.TrimRight(s.BaseURL, "/")
	var storeName, storeLogoURL, storePrimaryColor string
	if strings.TrimSpace(l.StoreID) != "" && s.DB != nil {
		_ = s.DB.QueryRowContext(
			context.Background(),
			`SELECT name, logo_url, primary_color FROM pro_stores WHERE id = ?`,
			strings.TrimSpace(l.StoreID),
		).Scan(&storeName, &storeLogoURL, &storePrimaryColor)
	}
	return paymentLinkResponse{
		ID:                    l.ID,
		Slug:                  l.Slug,
		Title:                 l.Title,
		Description:           l.Description,
		AmountUSD:             amount.FormatUnits(units, amount.StablecoinDecimals),
		AmountUnits:           l.AmountUnits,
		RedirectURL:           l.RedirectURL,
		StoreID:               l.StoreID,
		StoreName:             storeName,
		StoreLogoURL:          storeLogoURL,
		StorePrimaryColor:     storePrimaryColor,
		BillingIntervalDays:   l.BillingIntervalDays,
		Currency:              l.Currency,
		FiatAmount:            l.FiatAmount,
		Active:                l.Active,
		URL:                   base + "/p/" + l.Slug,
		RequiresLicenseDomain: s.isVendorProSlug(l.Slug),
		CreatedAt:             l.CreatedAt,
	}
}

func (s *Server) handlePublicGetLink(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	link, err := s.DB.GetPaymentLinkBySlug(r.Context(), chi.URLParam(r, "slug"))
	if err != nil {
		mapStorageError(w, err)
		return
	}
	if !link.Active {
		writeError(w, http.StatusForbidden, "this payment link is no longer active")
		return
	}
	resp := s.toLinkResponse(link)
	resp.RequiresEmail = resp.RequiresLicenseDomain || s.linkHasLicenseKeys(r.Context(), link.ID)
	writeJSON(w, http.StatusOK, resp)
}

func (s *Server) handlePublicLinkCheckout(w http.ResponseWriter, r *http.Request) {
	slug := chi.URLParam(r, "slug")
	var req struct {
		Email  string `json:"email"`
		Domain string `json:"domain"`
		Locale string `json:"locale"`
	}
	_ = decodeJSON(r, &req)
	buyerLocale := strings.TrimSpace(req.Locale)
	switch buyerLocale {
	case "en", "zh-TW", "zh-CN", "ja", "ko":
	default:
		buyerLocale = "en"
	}

	var metadataJSON string
	isVendor := s.isVendorProSlug(slug)
	needsEmail := isVendor
	if !needsEmail {
		if link, err := s.DB.GetPaymentLinkBySlug(r.Context(), slug); err == nil {
			needsEmail = s.linkHasLicenseKeys(r.Context(), link.ID)
		}
	}

	if isVendor {
		domain, err := normalizeLicenseDomain(req.Domain)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		email, err := normalizeBuyerEmail(req.Email)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		metaBytes, _ := json.Marshal(map[string]string{
			"license_domain": domain,
			"license_email":  email,
			"locale":         buyerLocale,
		})
		metadataJSON = string(metaBytes)
	} else if needsEmail || strings.TrimSpace(req.Email) != "" {
		email, err := normalizeBuyerEmail(req.Email)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		metaBytes, _ := json.Marshal(map[string]string{
			"license_email": email,
			"locale":        buyerLocale,
		})
		metadataJSON = string(metaBytes)
	}

	ord, err := s.Orders.CreateOrderFromLinkWithMetadata(r.Context(), slug, metadataJSON)
	if err != nil {
		if errors.Is(err, storage.ErrNotFound) {
			writeError(w, http.StatusNotFound, "payment link not found")
			return
		}
		if errors.Is(err, order.ErrLinkInactive) {
			writeError(w, http.StatusForbidden, err.Error())
			return
		}
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, s.toOrderResponse(ord))
}

func (s *Server) handleAdminListLinks(w http.ResponseWriter, r *http.Request) {
	links, err := s.DB.ListPaymentLinks(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	out := make([]paymentLinkResponse, 0, len(links))
	for _, l := range links {
		out = append(out, s.toLinkResponse(l))
	}
	writeJSON(w, http.StatusOK, map[string]any{"links": out})
}

func (s *Server) handleAdminCreateLink(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Slug                string `json:"slug"`
		Title               string `json:"title"`
		Description         string `json:"description"`
		AmountUSD           string `json:"amount_usd"`
		RedirectURL         string `json:"redirect_url"`
		StoreID             string `json:"store_id"`
		BillingIntervalDays int    `json:"billing_interval_days"`
		Currency            string `json:"currency"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}

	slug := strings.ToLower(strings.TrimSpace(req.Slug))
	if !slugPattern.MatchString(slug) {
		writeError(w, http.StatusBadRequest, "slug must be 2-63 lowercase letters, digits, or hyphens")
		return
	}
	if strings.TrimSpace(req.Title) == "" {
		writeError(w, http.StatusBadRequest, "title is required")
		return
	}
	currency := strings.ToUpper(strings.TrimSpace(req.Currency))
	if currency == "" {
		currency = "USD"
	}
	units, err := fx.ConvertToUSDUnits(r.Context(), req.AmountUSD, currency)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	idBytes := make([]byte, 8)
	_, _ = rand.Read(idBytes)
	intervalDays := req.BillingIntervalDays
	if intervalDays < 0 || intervalDays > 3650 {
		intervalDays = 0
	}
	link := storage.PaymentLink{
		ID:                  "lnk_" + hex.EncodeToString(idBytes),
		Slug:                slug,
		Title:               strings.TrimSpace(req.Title),
		Description:         strings.TrimSpace(req.Description),
		AmountUnits:         units.String(),
		RedirectURL:         strings.TrimSpace(req.RedirectURL),
		StoreID:             strings.TrimSpace(req.StoreID),
		BillingIntervalDays: intervalDays,
		Currency:            currency,
		FiatAmount:          strings.TrimSpace(req.AmountUSD),
		Active:              true,
	}
	if err := s.DB.CreatePaymentLink(r.Context(), link); err != nil {
		writeError(w, http.StatusConflict, "failed to create payment link (slug may already exist)")
		return
	}
	created, err := s.DB.GetPaymentLinkByID(r.Context(), link.ID)
	if err != nil {
		mapStorageError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, s.toLinkResponse(created))
}

func (s *Server) handleAdminUpdateLink(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	existing, err := s.DB.GetPaymentLinkByID(r.Context(), id)
	if err != nil {
		mapStorageError(w, err)
		return
	}

	var req struct {
		Title               *string `json:"title"`
		Description         *string `json:"description"`
		AmountUSD           *string `json:"amount_usd"`
		Currency            *string `json:"currency"`
		RedirectURL         *string `json:"redirect_url"`
		StoreID             *string `json:"store_id"`
		BillingIntervalDays *int    `json:"billing_interval_days"`
		Active              *bool   `json:"active"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}

	if req.Title != nil && strings.TrimSpace(*req.Title) != "" {
		existing.Title = strings.TrimSpace(*req.Title)
	}
	if req.Description != nil {
		existing.Description = strings.TrimSpace(*req.Description)
	}
	if req.Currency != nil && strings.TrimSpace(*req.Currency) != "" {
		existing.Currency = strings.ToUpper(strings.TrimSpace(*req.Currency))
	}
	if req.AmountUSD != nil {
		cur := existing.Currency
		if cur == "" {
			cur = "USD"
		}
		units, err := fx.ConvertToUSDUnits(r.Context(), *req.AmountUSD, cur)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		existing.AmountUnits = units.String()
		existing.FiatAmount = strings.TrimSpace(*req.AmountUSD)
	}
	if req.RedirectURL != nil {
		existing.RedirectURL = strings.TrimSpace(*req.RedirectURL)
	}
	if req.StoreID != nil {
		existing.StoreID = strings.TrimSpace(*req.StoreID)
	}
	if req.BillingIntervalDays != nil {
		d := *req.BillingIntervalDays
		if d < 0 || d > 3650 {
			d = 0
		}
		existing.BillingIntervalDays = d
	}
	if req.Active != nil {
		existing.Active = *req.Active
	}

	if err := s.DB.UpdatePaymentLink(r.Context(), existing); err != nil {
		mapStorageError(w, err)
		return
	}
	updated, _ := s.DB.GetPaymentLinkByID(r.Context(), id)
	writeJSON(w, http.StatusOK, s.toLinkResponse(updated))
}

func (s *Server) handleAdminDeleteLink(w http.ResponseWriter, r *http.Request) {
	if err := s.DB.DeletePaymentLink(r.Context(), chi.URLParam(r, "id")); err != nil {
		mapStorageError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
