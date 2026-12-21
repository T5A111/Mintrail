package seo

import (
	"bytes"
	"encoding/json"
	"html"
	"strings"
	"time"
)

const DefaultCanonicalOrigin = "https://mintrail.app"

// NormalizeOrigin ensures a clean scheme+host origin without trailing slash.
// If raw is empty or localhost-like when generating public sitemaps/canonical URLs,
// callers can pass DefaultCanonicalOrigin or their configured BaseURL.
func NormalizeOrigin(raw string) string {
	trimmed := strings.TrimRight(strings.TrimSpace(raw), "/")
	if trimmed == "" {
		return DefaultCanonicalOrigin
	}
	return trimmed
}

// RenderRobotsTxt returns robots.txt explicitly permitting major search and AI retrieval crawlers
// while disallowing private/transactional routes and linking the XML sitemap.
func RenderRobotsTxt(baseURL string) string {
	origin := NormalizeOrigin(baseURL)
	disallows := []string{
		"Allow: /api/v1/public/seo/",
		"Disallow: /admin",
		"Disallow: /dashboard",
		"Disallow: /pay/",
		"Disallow: /checkout/",
		"Disallow: /api/",
	}
	disallowBlock := strings.Join(disallows, "\n")

	bots := []string{
		"Googlebot",
		"Bingbot",
		"OAI-SearchBot",
		"PerplexityBot",
		"Google-Extended",
		"ClaudeBot",
		"*",
	}

	var sb strings.Builder
	for i, bot := range bots {
		if i > 0 {
			sb.WriteByte('\n')
		}
		sb.WriteString("User-agent: ")
		sb.WriteString(bot)
		sb.WriteString("\nAllow: /\n")
		sb.WriteString(disallowBlock)
		sb.WriteByte('\n')
	}
	sb.WriteString("\nSitemap: ")
	sb.WriteString(origin)
	sb.WriteString("/sitemap.xml\n")
	return sb.String()
}

// RenderSitemapXML generates a valid XML sitemap with xhtml:link hreflang alternates
// covering the home page, /docs, hubs, /vs/*, /guides/*, and all 5-language /blog/* articles.
func RenderSitemapXML(baseURL string) string {
	origin := NormalizeOrigin(baseURL)
	var sb strings.Builder
	sb.WriteString(`<?xml version="1.0" encoding="UTF-8"?>` + "\n")
	sb.WriteString(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">` + "\n")
	for _, p := range AllPages() {
		loc := origin + p.Path
		sb.WriteString("  <url>\n")
		sb.WriteString("    <loc>" + html.EscapeString(loc) + "</loc>\n")
		for _, alt := range p.Alternates {
			sb.WriteString(`    <xhtml:link rel="alternate" hreflang="` + html.EscapeString(alt.Hreflang) + `" href="` + html.EscapeString(origin+alt.Path) + `" />` + "\n")
		}
		if p.UpdatedAt != "" {
			sb.WriteString("    <lastmod>" + html.EscapeString(p.UpdatedAt) + "</lastmod>\n")
		}
		if p.ChangeFreq != "" {
			sb.WriteString("    <changefreq>" + html.EscapeString(p.ChangeFreq) + "</changefreq>\n")
		}
		if p.Priority != "" {
			sb.WriteString("    <priority>" + html.EscapeString(p.Priority) + "</priority>\n")
		}
		sb.WriteString("  </url>\n")
	}
	sb.WriteString("</urlset>\n")
	return sb.String()
}

// RenderRSSXML generates a valid RSS 2.0 feed for Mintrail blog posts and developer guides.
func RenderRSSXML(baseURL string) string {
	origin := NormalizeOrigin(baseURL)
	var sb strings.Builder
	sb.WriteString(`<?xml version="1.0" encoding="UTF-8"?>` + "\n")
	sb.WriteString(`<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">` + "\n")
	sb.WriteString("  <channel>\n")
	sb.WriteString("    <title>Mintrail — Engineering Blog &amp; Developer Guides</title>\n")
	sb.WriteString("    <link>" + html.EscapeString(origin) + "/blog</link>\n")
	sb.WriteString("    <description>Self-hosted, zero-private-key stablecoin payment gateway engineering articles, comparisons, and integration guides.</description>\n")
	sb.WriteString(`    <atom:link href="` + html.EscapeString(origin) + `/rss.xml" rel="self" type="application/rss+xml" />` + "\n")
	for _, p := range AllPages() {
		if p.Category != "blog" && p.Category != "guides" {
			continue
		}
		if p.Category == "blog" && p.Lang != "en" && p.Lang != "" {
			continue
		}
		link := origin + p.Path
		sb.WriteString("    <item>\n")
		sb.WriteString("      <title>" + html.EscapeString(p.Headline) + "</title>\n")
		sb.WriteString("      <link>" + html.EscapeString(link) + "</link>\n")
		sb.WriteString("      <guid isPermaLink=\"true\">" + html.EscapeString(link) + "</guid>\n")
		sb.WriteString("      <description>" + html.EscapeString(p.Description) + "</description>\n")
		if p.PublishedAt != "" {
			if t, err := time.Parse("2006-01-02", p.PublishedAt); err == nil {
				sb.WriteString("      <pubDate>" + html.EscapeString(t.UTC().Format(time.RFC1123Z)) + "</pubDate>\n")
			}
		}
		sb.WriteString("    </item>\n")
	}
	sb.WriteString("  </channel>\n")
	sb.WriteString("</rss>\n")
	return sb.String()
}

// BuildJSONLD constructs the Schema.org @graph JSON-LD payload combining primary schema
// (SoftwareApplication / TechArticle / BlogPosting / CollectionPage) with BreadcrumbList and FAQPage.
func BuildJSONLD(p Page, baseURL, appVersion string) string {
	origin := NormalizeOrigin(baseURL)
	canonical := origin + p.Path
	if appVersion == "" {
		appVersion = "v1.0.0"
	}

	var graph []map[string]any

	switch p.SchemaType {
	case "SoftwareApplication":
		graph = append(graph, map[string]any{
			"@type":               "SoftwareApplication",
			"name":                "Mintrail",
			"applicationCategory": "FinanceApplication",
			"operatingSystem":     "Linux, macOS, Windows, Docker",
			"softwareVersion":     appVersion,
			"url":                 canonical,
			"description":         p.Description,
			"image":               origin + "/og-image.png",
			"license":             "https://github.com/T5A111/Mintrail/blob/main/LICENSE",
			"codeRepository":      "https://github.com/T5A111/Mintrail",
			"offers": map[string]any{
				"@type":         "Offer",
				"price":         "0",
				"priceCurrency": "USD",
			},
		})
	case "CollectionPage":
		graph = append(graph, map[string]any{
			"@type":       "CollectionPage",
			"name":        p.Headline,
			"description": p.Description,
			"url":         canonical,
			"inLanguage":  effectiveHreflang(p),
		})
	default:
		schemaType := p.SchemaType
		if schemaType == "" {
			schemaType = "TechArticle"
		}
		graph = append(graph, map[string]any{
			"@type":            schemaType,
			"headline":         p.Headline,
			"description":      p.Description,
			"url":              canonical,
			"inLanguage":       effectiveHreflang(p),
			"image":            origin + "/og-image.png",
			"datePublished":    p.PublishedAt,
			"dateModified":     p.UpdatedAt,
			"mainEntityOfPage": canonical,
			"author": map[string]any{
				"@type": "Organization",
				"name":  "Mintrail",
				"url":   origin,
			},
			"publisher": map[string]any{
				"@type": "Organization",
				"name":  "Mintrail",
				"url":   origin,
				"logo": map[string]any{
					"@type": "ImageObject",
					"url":   origin + "/logo.png",
				},
			},
		})
	}

	if p.Path != "/" {
		crumbs := []map[string]any{
			{"@type": "ListItem", "position": 1, "name": "Mintrail", "item": origin + "/"},
		}
		pos := 2
		switch p.Category {
		case "vs":
			crumbs = append(crumbs, map[string]any{"@type": "ListItem", "position": pos, "name": "Comparisons", "item": origin + "/vs"})
			pos++
		case "guides":
			crumbs = append(crumbs, map[string]any{"@type": "ListItem", "position": pos, "name": "Guides", "item": origin + "/guides"})
			pos++
		case "blog":
			hubPath := "/blog"
			for _, l := range SupportedLangs {
				if l.Code == p.Lang {
					hubPath = l.URLPrefix + "/blog"
					break
				}
			}
			crumbs = append(crumbs, map[string]any{"@type": "ListItem", "position": pos, "name": "Blog", "item": origin + hubPath})
			pos++
		}
		crumbs = append(crumbs, map[string]any{"@type": "ListItem", "position": pos, "name": p.Headline, "item": canonical})
		graph = append(graph, map[string]any{
			"@type":           "BreadcrumbList",
			"itemListElement": crumbs,
		})
	}

	if len(p.FAQs) > 0 {
		var mainEntity []map[string]any
		for _, faq := range p.FAQs {
			mainEntity = append(mainEntity, map[string]any{
				"@type": "Question",
				"name":  faq.Question,
				"acceptedAnswer": map[string]any{
					"@type": "Answer",
					"text":  faq.Answer,
				},
			})
		}
		graph = append(graph, map[string]any{
			"@type":      "FAQPage",
			"mainEntity": mainEntity,
		})
	}

	doc := map[string]any{
		"@context": "https://schema.org",
		"@graph":   graph,
	}
	raw, err := json.Marshal(doc)
	if err != nil {
		return "{}"
	}
	return string(raw)
}

func effectiveHreflang(p Page) string {
	if p.Hreflang != "" {
		return p.Hreflang
	}
	return "en"
}

// RenderSemanticBody renders complete, crawler-readable HTML for the given page inside #root.
// Real browsers hydrate/replace #root when React mounts, while non-JS crawlers read the full article.
func RenderSemanticBody(p Page, baseURL string) string {
	origin := NormalizeOrigin(baseURL)
	var sb strings.Builder

	sb.WriteString(`<div id="root"><main id="seo-ssr" class="mx-auto max-w-4xl px-6 py-12 font-sans">`)
	sb.WriteString(`<header class="mb-8">`)
	sb.WriteString(`<nav aria-label="Breadcrumb" class="mb-4 text-sm">`)
	sb.WriteString(`<a href="/">Mintrail</a>`)
	if p.Path != "/" {
		sb.WriteString(` / <a href="` + html.EscapeString(p.Path) + `">` + html.EscapeString(p.Title) + `</a>`)
	}
	sb.WriteString(`</nav>`)
	if p.Badge != "" {
		sb.WriteString(`<p class="text-xs font-semibold uppercase tracking-wide">` + html.EscapeString(p.Badge) + `</p>`)
	}
	sb.WriteString(`<h1 class="mt-2 text-3xl font-bold">` + html.EscapeString(p.Headline) + `</h1>`)
	sb.WriteString(`<p class="mt-3 text-base">` + html.EscapeString(p.Subtitle) + `</p>`)
	sb.WriteString(`</header>`)

	sb.WriteString(`<article>`)
	if len(p.ComparisonRows) > 0 {
		otherName := p.CompetitorName
		if otherName == "" {
			otherName = "Alternative"
		}
		sb.WriteString(`<section class="my-8"><h2>Feature Comparison</h2><table><thead><tr><th>Capability</th><th>Mintrail</th><th>` + html.EscapeString(otherName) + `</th></tr></thead><tbody>`)
		for _, row := range p.ComparisonRows {
			sb.WriteString(`<tr><td>` + html.EscapeString(row.Feature) + `</td><td>` + html.EscapeString(row.Mintrail) + `</td><td>` + html.EscapeString(row.Other) + `</td></tr>`)
		}
		sb.WriteString(`</tbody></table></section>`)
	}

	for _, sec := range p.Sections {
		sb.WriteString(`<section class="my-8">`)
		sb.WriteString(`<h2>` + html.EscapeString(sec.Heading) + `</h2>`)
		for _, para := range sec.Paragraphs {
			sb.WriteString(`<p>` + html.EscapeString(para) + `</p>`)
		}
		if len(sec.Bullets) > 0 {
			sb.WriteString(`<ul>`)
			for _, b := range sec.Bullets {
				sb.WriteString(`<li>` + html.EscapeString(b) + `</li>`)
			}
			sb.WriteString(`</ul>`)
		}
		if sec.Code != "" {
			if sec.CodeTitle != "" {
				sb.WriteString(`<p><strong>` + html.EscapeString(sec.CodeTitle) + `</strong></p>`)
			}
			sb.WriteString(`<pre><code>` + html.EscapeString(sec.Code) + `</code></pre>`)
		}
		sb.WriteString(`</section>`)
	}

	if len(p.FAQs) > 0 {
		sb.WriteString(`<section class="my-8"><h2>Frequently Asked Questions</h2>`)
		for _, faq := range p.FAQs {
			sb.WriteString(`<div><h3>` + html.EscapeString(faq.Question) + `</h3><p>` + html.EscapeString(faq.Answer) + `</p></div>`)
		}
		sb.WriteString(`</section>`)
	}
	sb.WriteString(`</article>`)

	sb.WriteString(`<footer class="mt-12 border-t pt-6 text-sm"><p>Explore more Mintrail resources:</p><ul>`)
	for _, linkPage := range AllPages() {
		sb.WriteString(`<li><a href="` + html.EscapeString(linkPage.Path) + `">` + html.EscapeString(linkPage.Title) + `</a></li>`)
	}
	sb.WriteString(`<li><a href="` + html.EscapeString(origin) + `/llms.txt">Mintrail /llms.txt AI Integration Spec</a></li>`)
	sb.WriteString(`<li><a href="https://github.com/T5A111/Mintrail">Mintrail on GitHub</a></li>`)
	sb.WriteString(`</ul></footer>`)
	sb.WriteString(`</main></div>`)

	return sb.String()
}

// InjectHTML injects per-page SEO meta tags, canonical URL, hreflang alternates, Open Graph large image,
// RSS autodiscovery, optional Google Search Console verification, JSON-LD, and full semantic HTML inside #root.
func InjectHTML(indexHTML []byte, p Page, baseURL, appVersion string, gscVerification ...string) []byte {
	origin := NormalizeOrigin(baseURL)
	canonical := origin + p.Path
	ogImage := origin + "/og-image.png"
	ogType := p.OGType
	if ogType == "" {
		ogType = "website"
	}

	var headExtra strings.Builder
	headExtra.WriteString("\n    <meta name=\"description\" content=\"" + html.EscapeString(p.Description) + "\" />")
	headExtra.WriteString("\n    <link rel=\"canonical\" href=\"" + html.EscapeString(canonical) + "\" />")
	headExtra.WriteString("\n    <link rel=\"alternate\" type=\"application/rss+xml\" title=\"Mintrail Engineering Blog &amp; Guides RSS\" href=\"" + html.EscapeString(origin) + "/rss.xml\" />")
	for _, alt := range p.Alternates {
		headExtra.WriteString("\n    <link rel=\"alternate\" hreflang=\"" + html.EscapeString(alt.Hreflang) + "\" href=\"" + html.EscapeString(origin+alt.Path) + "\" />")
	}
	if len(gscVerification) > 0 && strings.TrimSpace(gscVerification[0]) != "" {
		headExtra.WriteString("\n    <meta name=\"google-site-verification\" content=\"" + html.EscapeString(strings.TrimSpace(gscVerification[0])) + "\" />")
	}
	headExtra.WriteString("\n    <meta property=\"og:site_name\" content=\"Mintrail\" />")
	headExtra.WriteString("\n    <meta property=\"og:type\" content=\"" + html.EscapeString(ogType) + "\" />")
	headExtra.WriteString("\n    <meta property=\"og:title\" content=\"" + html.EscapeString(p.Title) + "\" />")
	headExtra.WriteString("\n    <meta property=\"og:description\" content=\"" + html.EscapeString(p.Description) + "\" />")
	headExtra.WriteString("\n    <meta property=\"og:url\" content=\"" + html.EscapeString(canonical) + "\" />")
	headExtra.WriteString("\n    <meta property=\"og:image\" content=\"" + html.EscapeString(ogImage) + "\" />")
	headExtra.WriteString("\n    <meta property=\"og:image:width\" content=\"1200\" />")
	headExtra.WriteString("\n    <meta property=\"og:image:height\" content=\"630\" />")
	headExtra.WriteString("\n    <meta name=\"twitter:card\" content=\"summary_large_image\" />")
	headExtra.WriteString("\n    <meta name=\"twitter:title\" content=\"" + html.EscapeString(p.Title) + "\" />")
	headExtra.WriteString("\n    <meta name=\"twitter:description\" content=\"" + html.EscapeString(p.Description) + "\" />")
	headExtra.WriteString("\n    <meta name=\"twitter:image\" content=\"" + html.EscapeString(ogImage) + "\" />")
	headExtra.WriteString("\n    <script type=\"application/ld+json\">" + BuildJSONLD(p, origin, appVersion) + "</script>")
	if p.Category != "home" && p.Category != "docs" {
		if bootJSON, err := json.Marshal(map[string]any{"page": p}); err == nil {
			safeJSON := strings.ReplaceAll(string(bootJSON), "</", "<\\/")
			headExtra.WriteString("\n    <script>window.__MINTRAIL_SEO_BOOTSTRAP__=" + safeJSON + ";</script>")
		}
	}
	headExtra.WriteString("\n    <style>.js-hydrating #seo-ssr{display:none}</style>")
	headExtra.WriteString("\n    <script>document.documentElement.classList.add('js-hydrating')</script>")

	out := string(indexHTML)
	out = strings.Replace(out, `<html lang="en">`, `<html lang="`+html.EscapeString(effectiveHreflang(p))+`">`, 1)
	out = replaceTitleTag(out, p.Title)
	out = stripDefaultOGMeta(out)
	out = strings.Replace(out, "</head>", headExtra.String()+"\n  </head>", 1)
	out = strings.Replace(out, `<div id="root"></div>`, RenderSemanticBody(p, origin), 1)
	return []byte(out)
}

// InjectNoIndex adds a noindex meta tag for private/transactional routes (/admin, /setup, /checkout, /p/).
func InjectNoIndex(indexHTML []byte) []byte {
	return bytes.Replace(
		indexHTML,
		[]byte("</head>"),
		[]byte("    <meta name=\"robots\" content=\"noindex, nofollow\" />\n  </head>"),
		1,
	)
}

func replaceTitleTag(htmlDoc, newTitle string) string {
	start := strings.Index(htmlDoc, "<title>")
	end := strings.Index(htmlDoc, "</title>")
	if start == -1 || end == -1 || end < start {
		return htmlDoc
	}
	return htmlDoc[:start] + "<title>" + html.EscapeString(newTitle) + "</title>" + htmlDoc[end+len("</title>"):]
}

func stripDefaultOGMeta(htmlDoc string) string {
	for _, needle := range []string{
		`<meta property="og:title" content="Mintrail — Self-Hosted Stablecoin Payments" />`,
		`<meta property="og:image" content="/logo.png" />`,
	} {
		htmlDoc = strings.ReplaceAll(htmlDoc, needle, "")
	}
	return htmlDoc
}
