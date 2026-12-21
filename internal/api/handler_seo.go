package api

import (
	"net/http"
	"strings"

	"github.com/mintrail/mintrail/internal/seo"
)

func (s *Server) seoOrigin() string {
	trimmed := strings.TrimRight(strings.TrimSpace(s.BaseURL), "/")
	if trimmed == "" || strings.HasPrefix(trimmed, "http://localhost") || strings.HasPrefix(trimmed, "http://127.0.0.1") {
		return seo.DefaultCanonicalOrigin
	}
	return trimmed
}

func (s *Server) handleRobotsTxt(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=3600")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(seo.RenderRobotsTxt(s.seoOrigin())))
}

func (s *Server) handleSitemapXML(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/xml; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=3600")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(seo.RenderSitemapXML(s.seoOrigin())))
}

func (s *Server) handleRSSXML(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/rss+xml; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=3600")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(seo.RenderRSSXML(s.seoOrigin())))
}

func (s *Server) handlePublicSEOPage(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimSpace(r.URL.Query().Get("path"))
	page, ok := seo.FindPage(path)
	if !ok {
		writeError(w, http.StatusNotFound, "seo page not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"page":  page,
		"pages": seo.AllPages(),
	})
}
