package seo

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestRenderRobotsTxt(t *testing.T) {
	txt := RenderRobotsTxt("https://mintrail.app")

	for _, bot := range []string{
		"User-agent: Googlebot",
		"User-agent: Bingbot",
		"User-agent: OAI-SearchBot",
		"User-agent: PerplexityBot",
		"User-agent: Google-Extended",
		"User-agent: ClaudeBot",
	} {
		if !strings.Contains(txt, bot) {
			t.Errorf("robots.txt missing %q", bot)
		}
	}

	for _, dis := range []string{
		"Disallow: /admin",
		"Disallow: /dashboard",
		"Disallow: /pay/",
		"Disallow: /checkout/",
		"Disallow: /api/",
	} {
		if !strings.Contains(txt, dis) {
			t.Errorf("robots.txt missing %q", dis)
		}
	}

	if !strings.Contains(txt, "Sitemap: https://mintrail.app/sitemap.xml") {
		t.Errorf("robots.txt missing Sitemap directive: %s", txt)
	}
}

func TestRenderSitemapXML(t *testing.T) {
	xml := RenderSitemapXML("https://mintrail.app")
	if !strings.Contains(xml, `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"`) || !strings.Contains(xml, `xmlns:xhtml="http://www.w3.org/1999/xhtml"`) {
		t.Fatal("missing urlset or xhtml namespace")
	}

	pages := AllPages()
	if len(pages) < 10 {
		t.Fatalf("expected at least 10 SEO pages, got %d", len(pages))
	}
	for _, p := range pages {
		want := "<loc>https://mintrail.app" + p.Path + "</loc>"
		if !strings.Contains(xml, want) {
			t.Errorf("sitemap missing %s", want)
		}
	}
}

func TestInjectHTMLAndJSONLD(t *testing.T) {
	baseHTML := []byte(`<!doctype html><html lang="en"><head><title>Old</title><meta property="og:title" content="Mintrail — Self-Hosted Stablecoin Payments" /><meta property="og:image" content="/logo.png" /></head><body><div id="root"></div></body></html>`)

	home, ok := FindPage("/")
	if !ok {
		t.Fatal("home page not found")
	}
	outHome := string(InjectHTML(baseHTML, home, "https://mintrail.app", "v1.0.0"))
	for _, want := range []string{
		"<title>" + home.Title + "</title>",
		`<meta name="description" content="` + home.Description + `"`,
		`<link rel="canonical" href="https://mintrail.app/"`,
		`"@type":"SoftwareApplication"`,
		home.Headline,
	} {
		if !strings.Contains(outHome, want) {
			t.Errorf("home HTML missing %q", want)
		}
	}

	vsPage, ok := FindPage("/vs/btcpay-server")
	if !ok {
		t.Fatal("/vs/btcpay-server not found")
	}
	outVS := string(InjectHTML(baseHTML, vsPage, "https://mintrail.app", "v1.0.0"))
	if !strings.Contains(outVS, `"@type":"TechArticle"`) {
		t.Errorf("/vs/btcpay-server missing TechArticle JSON-LD")
	}
	if !strings.Contains(outVS, `<link rel="canonical" href="https://mintrail.app/vs/btcpay-server"`) {
		t.Errorf("/vs/btcpay-server missing canonical URL")
	}
	if !strings.Contains(outVS, "BTCPay Server") {
		t.Errorf("/vs/btcpay-server missing semantic body content")
	}

	// Ensure BuildJSONLD produces valid JSON
	rawLD := BuildJSONLD(vsPage, "https://mintrail.app", "v1.0.0")
	var parsed map[string]any
	if err := json.Unmarshal([]byte(rawLD), &parsed); err != nil {
		t.Fatalf("invalid JSON-LD: %v", err)
	}
	if !strings.Contains(rawLD, `"@type":"BreadcrumbList"`) || !strings.Contains(rawLD, `"@type":"FAQPage"`) {
		t.Errorf("expected BreadcrumbList and FAQPage in /vs/btcpay-server JSON-LD: %s", rawLD)
	}

	// Verify 5-language blog article + hreflang + og-image + GSC verification
	twBlog, ok := FindPage("/zh-tw/blog/why-go-sqlite-stablecoin-gateway")
	if !ok {
		t.Fatal("zh-TW blog article not found")
	}
	outBlog := string(InjectHTML(baseHTML, twBlog, "https://mintrail.app", "v1.0.0", "test-gsc-token"))
	for _, want := range []string{
		`<html lang="zh-Hant">`,
		`hreflang="zh-Hant"`,
		`hreflang="zh-Hans"`,
		`hreflang="ja"`,
		`hreflang="ko"`,
		`hreflang="x-default"`,
		`https://mintrail.app/og-image.png`,
		`summary_large_image`,
		`google-site-verification`,
		`"@type":"BlogPosting"`,
	} {
		if !strings.Contains(outBlog, want) {
			t.Errorf("multilingual blog HTML missing %q", want)
		}
	}

	// Verify RSS 2.0 feed
	rss := RenderRSSXML("https://mintrail.app")
	if !strings.Contains(rss, `<rss version="2.0"`) || !strings.Contains(rss, "why-go-sqlite-stablecoin-gateway") {
		t.Errorf("unexpected RSS output: %s", rss)
	}
}
