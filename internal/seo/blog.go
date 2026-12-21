package seo

import (
	"embed"
	"io/fs"
	"path"
	"sort"
	"strings"
	"sync"
)

//go:embed content/blog/*/*.md
var blogContentFS embed.FS

// SupportedLang describes a site language and its URL prefix / BCP-47 hreflang code.
type SupportedLang struct {
	Code      string // "en", "zh-TW", "zh-CN", "ja", "ko"
	URLPrefix string // "", "/zh-tw", "/zh-cn", "/ja", "/ko"
	Hreflang  string // "en", "zh-Hant", "zh-Hans", "ja", "ko"
	Label     string // "English", "繁體中文", "简体中文", "日本語", "한국어"
}

var SupportedLangs = []SupportedLang{
	{Code: "en", URLPrefix: "", Hreflang: "en", Label: "English"},
	{Code: "zh-TW", URLPrefix: "/zh-tw", Hreflang: "zh-Hant", Label: "繁體中文"},
	{Code: "zh-CN", URLPrefix: "/zh-cn", Hreflang: "zh-Hans", Label: "简体中文"},
	{Code: "ja", URLPrefix: "/ja", Hreflang: "ja", Label: "日本語"},
	{Code: "ko", URLPrefix: "/ko", Hreflang: "ko", Label: "한국어"},
}

// AlternateLink represents a language alternate for hreflang tags and sitemaps.
type AlternateLink struct {
	Lang     string `json:"lang"`     // UI code e.g. "zh-TW"
	Hreflang string `json:"hreflang"` // BCP-47 e.g. "zh-Hant" or "x-default"
	Label    string `json:"label"`
	Path     string `json:"path"`
}

var (
	blogOnce  sync.Once
	blogPages []Page
)

func loadBlogPages() []Page {
	blogOnce.Do(func() {
		entries, err := fs.ReadDir(blogContentFS, "content/blog")
		if err != nil {
			return
		}
		var slugs []string
		for _, e := range entries {
			if e.IsDir() {
				slugs = append(slugs, e.Name())
			}
		}
		sort.Strings(slugs)

		for _, slug := range slugs {
			// First discover available languages for this slug so alternates are complete.
			var alts []AlternateLink
			var defaultPath string
			for _, lang := range SupportedLangs {
				fp := path.Join("content/blog", slug, lang.Code+".md")
				if _, err := fs.Stat(blogContentFS, fp); err == nil {
					p := lang.URLPrefix + "/blog/" + slug
					if lang.Code == "en" {
						defaultPath = p
					}
					alts = append(alts, AlternateLink{
						Lang:     lang.Code,
						Hreflang: lang.Hreflang,
						Label:    lang.Label,
						Path:     p,
					})
				}
			}
			if defaultPath != "" {
				alts = append(alts, AlternateLink{
					Lang:     "x-default",
					Hreflang: "x-default",
					Label:    "Default",
					Path:     defaultPath,
				})
			}

			for _, lang := range SupportedLangs {
				fp := path.Join("content/blog", slug, lang.Code+".md")
				raw, err := fs.ReadFile(blogContentFS, fp)
				if err != nil {
					continue
				}
				page := parseMarkdownArticle(slug, lang, string(raw), alts)
				blogPages = append(blogPages, page)
			}
		}
	})
	return blogPages
}

func parseMarkdownArticle(slug string, lang SupportedLang, raw string, alts []AlternateLink) Page {
	meta, body := splitFrontmatter(raw)
	date := meta["date"]
	if date == "" {
		date = defaultLastMod
	}
	title := meta["title"]
	headline := meta["headline"]
	if headline == "" {
		headline = title
	}
	if title == "" {
		title = headline
	}
	badge := meta["badge"]
	if badge == "" {
		badge = "Blog"
	}

	var tags []string
	if rawTags := strings.TrimSpace(meta["tags"]); rawTags != "" {
		for _, t := range strings.Split(rawTags, ",") {
			if s := strings.TrimSpace(t); s != "" {
				tags = append(tags, s)
			}
		}
	}

	sections := parseMarkdownSections(body)
	subtitle := meta["description"]

	return Page{
		Path:        lang.URLPrefix + "/blog/" + slug,
		Slug:        slug,
		Category:    "blog",
		Lang:        lang.Code,
		Hreflang:    lang.Hreflang,
		Title:       title + " | Mintrail",
		Description: meta["description"],
		OGType:      "article",
		SchemaType:  "BlogPosting",
		Badge:       badge,
		Headline:    headline,
		Subtitle:    subtitle,
		PublishedAt: date,
		UpdatedAt:   date,
		Priority:    "0.85",
		ChangeFreq:  "monthly",
		Tags:        tags,
		Alternates:  alts,
		Sections:    sections,
	}
}

func splitFrontmatter(raw string) (map[string]string, string) {
	meta := make(map[string]string)
	normalized := strings.ReplaceAll(raw, "\r\n", "\n")
	if !strings.HasPrefix(normalized, "---\n") {
		return meta, normalized
	}
	rest := normalized[4:]
	idx := strings.Index(rest, "\n---\n")
	if idx < 0 {
		return meta, normalized
	}
	header := rest[:idx]
	body := rest[idx+5:]
	for _, line := range strings.Split(header, "\n") {
		colon := strings.IndexByte(line, ':')
		if colon <= 0 {
			continue
		}
		k := strings.ToLower(strings.TrimSpace(line[:colon]))
		v := strings.TrimSpace(line[colon+1:])
		v = strings.Trim(v, `"'`)
		meta[k] = v
	}
	return meta, strings.TrimSpace(body)
}

func parseMarkdownSections(body string) []Section {
	lines := strings.Split(body, "\n")
	var sections []Section
	cur := Section{}
	hasContent := false
	inCode := false
	var codeLang string
	var codeBuf []string

	flush := func() {
		if cur.Heading != "" || len(cur.Paragraphs) > 0 || len(cur.Bullets) > 0 || cur.Code != "" {
			sections = append(sections, cur)
			cur = Section{}
			hasContent = false
		}
	}

	for _, rawLine := range lines {
		line := strings.TrimRight(rawLine, " \t")
		trimmed := strings.TrimSpace(line)

		if strings.HasPrefix(trimmed, "```") {
			if !inCode {
				inCode = true
				codeLang = strings.TrimSpace(strings.TrimPrefix(trimmed, "```"))
				codeBuf = nil
			} else {
				inCode = false
				if cur.Code != "" {
					// Start a continuation section if multiple code blocks appear in one section.
					flush()
				}
				cur.CodeTitle = codeLang
				cur.Code = strings.Join(codeBuf, "\n")
				hasContent = true
			}
			continue
		}
		if inCode {
			codeBuf = append(codeBuf, line)
			continue
		}

		if trimmed == "" {
			continue
		}

		if strings.HasPrefix(trimmed, "## ") || strings.HasPrefix(trimmed, "### ") {
			if hasContent || cur.Heading != "" {
				flush()
			}
			cur.Heading = strings.TrimSpace(strings.TrimLeft(trimmed, "#"))
			hasContent = true
			continue
		}

		if strings.HasPrefix(trimmed, "- ") || strings.HasPrefix(trimmed, "* ") {
			item := strings.TrimSpace(trimmed[2:])
			cur.Bullets = append(cur.Bullets, cleanInlineMarkdown(item))
			hasContent = true
			continue
		}

		cur.Paragraphs = append(cur.Paragraphs, cleanInlineMarkdown(trimmed))
		hasContent = true
	}
	flush()
	return sections
}

func cleanInlineMarkdown(s string) string {
	s = strings.ReplaceAll(s, "**", "")
	s = strings.ReplaceAll(s, `\$`, "$")
	return s
}

func buildHubPages() []Page {
	var hubs []Page

	var blogHubAlts []AlternateLink
	for _, lang := range SupportedLangs {
		blogHubAlts = append(blogHubAlts, AlternateLink{
			Lang:     lang.Code,
			Hreflang: lang.Hreflang,
			Label:    lang.Label,
			Path:     lang.URLPrefix + "/blog",
		})
	}
	blogHubAlts = append(blogHubAlts, AlternateLink{
		Lang:     "x-default",
		Hreflang: "x-default",
		Label:    "Default",
		Path:     "/blog",
	})

	blogHubCopy := map[string][3]string{
		"en":    {"Mintrail Engineering Blog — Stablecoin Payments, Go & Self-Hosting", "Deep-dive engineering articles, architecture notes, and global stablecoin payment guides for indie developers.", "Engineering Blog & Payment Guides"},
		"zh-TW": {"Mintrail 技術部落格 — 穩定幣收款、Go 單執行檔與自架實戰", "深入探討零私鑰穩定幣收款架構、Go + SQLite 工程實戰、AI 中轉站與獨立開發者出海金流方案。", "技術部落格與實戰文章"},
		"zh-CN": {"Mintrail 技术博客 — 稳定币收款、Go 单文件与自建实战", "深入探讨零私钥稳定币收款架构、Go + SQLite 工程实战、AI 中转站与独立开发者出海支付方案。", "技术博客与实战文章"},
		"ja":    {"Mintrail 技術ブログ — ステーブルコイン決済・Go・セルフホスト実践", "秘密鍵ゼロのステーブルコイン決済設計、Go + SQLite 実装、個人開発者向けグローバル決済ガイド。", "エンジニアリングブログ"},
		"ko":    {"Mintrail 기술 블로그 — 스테이블코인 결제·Go·셀프호스팅 실전", "제로-프라이빗키 스테이블코인 결제 아키텍처, Go + SQLite 구현 및 글로벌 인디 개발자 결제 가이드.", "기술 블로그 & 실전 가이드"},
	}

	for _, lang := range SupportedLangs {
		copySet := blogHubCopy[lang.Code]
		hubs = append(hubs, Page{
			Path:        lang.URLPrefix + "/blog",
			Category:    "hub-blog",
			Lang:        lang.Code,
			Hreflang:    lang.Hreflang,
			Title:       copySet[0],
			Description: copySet[1],
			OGType:      "website",
			SchemaType:  "CollectionPage",
			Badge:       "Blog · " + lang.Label,
			Headline:    copySet[2],
			Subtitle:    copySet[1],
			PublishedAt: defaultLastMod,
			UpdatedAt:   defaultLastMod,
			Priority:    "0.9",
			ChangeFreq:  "weekly",
			Alternates:  blogHubAlts,
		})
	}

	hubs = append(hubs,
		Page{
			Path:        "/guides",
			Category:    "hub-guides",
			Lang:        "en",
			Hreflang:    "en",
			Title:       "Mintrail Developer Guides — Deployment, xPub Security, EPay & Next.js",
			Description: "Step-by-step developer guides for self-hosting Mintrail, BIP-32 xPub zero-private-key security, NewAPI/OneAPI EPay integration, and Next.js webhooks.",
			OGType:      "website",
			SchemaType:  "CollectionPage",
			Badge:       "Developer Guides",
			Headline:    "Mintrail Developer Guides",
			Subtitle:    "Practical, copy-paste playbooks for deploying and integrating self-hosted USDC/USDT payments.",
			PublishedAt: defaultLastMod,
			UpdatedAt:   defaultLastMod,
			Priority:    "0.85",
			ChangeFreq:  "weekly",
		},
		Page{
			Path:        "/vs",
			Category:    "hub-vs",
			Lang:        "en",
			Hreflang:    "en",
			Title:       "Mintrail Comparisons — vs BTCPay Server, NOWPayments, Stripe & EPay",
			Description: "Honest technical comparisons between Mintrail and BTCPay Server, NOWPayments, Stripe, and traditional EPay gateways.",
			OGType:      "website",
			SchemaType:  "CollectionPage",
			Badge:       "Comparisons",
			Headline:    "Compare Mintrail With Other Payment Gateways",
			Subtitle:    "Side-by-side architecture, fees, custody model, and setup comparisons.",
			PublishedAt: defaultLastMod,
			UpdatedAt:   defaultLastMod,
			Priority:    "0.85",
			ChangeFreq:  "monthly",
		},
	)
	return hubs
}
