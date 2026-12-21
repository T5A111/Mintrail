package seo

import "strings"

// ComparisonRow represents one row in a /vs/ comparison table.
type ComparisonRow struct {
	Feature  string `json:"feature"`
	Mintrail string `json:"mintrail"`
	Other    string `json:"other"`
}

// Section represents a structured content section for /vs/ and /guides/ pages.
type Section struct {
	Heading    string   `json:"heading"`
	Paragraphs []string `json:"paragraphs"`
	Bullets    []string `json:"bullets,omitempty"`
	CodeTitle  string   `json:"code_title,omitempty"`
	Code       string   `json:"code,omitempty"`
}

// FAQItem represents a question/answer pair rendered on the page.
type FAQItem struct {
	Question string `json:"question"`
	Answer   string `json:"answer"`
}

// Page defines complete metadata and semantic content for a public SEO route.
type Page struct {
	Path            string          `json:"path"`
	Slug            string          `json:"slug,omitempty"`
	Category        string          `json:"category"` // "home", "docs", "vs", "guides", "blog", "hub-blog", "hub-guides", "hub-vs"
	Lang            string          `json:"lang,omitempty"`
	Hreflang        string          `json:"hreflang,omitempty"`
	Title           string          `json:"title"`
	Description     string          `json:"description"`
	OGType          string          `json:"og_type"`     // "website" or "article"
	SchemaType      string          `json:"schema_type"` // "SoftwareApplication", "TechArticle", "BlogPosting", "CollectionPage"
	Badge           string          `json:"badge"`
	Headline        string          `json:"headline"`
	Subtitle        string          `json:"subtitle"`
	PublishedAt     string          `json:"published_at"`
	UpdatedAt       string          `json:"updated_at"`
	Priority        string          `json:"priority"`
	ChangeFreq      string          `json:"changefreq"`
	Tags            []string        `json:"tags,omitempty"`
	Alternates      []AlternateLink `json:"alternates,omitempty"`
	CompetitorName  string          `json:"competitor_name,omitempty"`
	ComparisonRows  []ComparisonRow `json:"comparison_rows,omitempty"`
	Sections        []Section       `json:"sections"`
	FAQs            []FAQItem       `json:"faqs,omitempty"`
}

const defaultLastMod = "2026-12-16"

// AllPages returns the ordered catalog of all indexable public SEO pages (core, hubs, 5-lang /vs/, 5-lang /guides/, and 5-lang /blog/).
func AllPages() []Page {
	base := expandLocalizedVSAndGuides(corePages())
	base = append(base, buildHubPages()...)
	base = append(base, loadBlogPages()...)
	return base
}

func corePages() []Page {
	return []Page{
		{
			Path:        "/",
			Category:    "home",
			Title:       "Mintrail — Self-Hosted Multi-Channel and Zero-Private-Key Stablecoin Payment Gateway",
			Description: "Self-hosted 17MB Go + SQLite payment gateway combining zero-private-key USDC/USDT (Base, Arbitrum, Polygon, TRON, Solana), 9 direct fiat rails (WeChat Pay, Alipay, LINE Pay, ECPay, NewebPay, Stripe, PayPal), USDC auto-discounts, EPay drop-in, and HTTP 402 (x402).",
			OGType:      "website",
			SchemaType:  "SoftwareApplication",
			Badge:       "Self-Hosted · Multi-Channel · Zero Private Keys · 0% Fee",
			Headline:    "Self-Hosted Multi-Channel Cashier and Zero-Fee Stablecoin Payment Gateway",
			Subtitle:    "Single 17MB Go binary with embedded SQLite WAL: accept USDC/USDT with BIP-32 xPub derivation, direct WeChat Pay / Alipay / LINE Pay / ECPay / NewebPay / Stripe, USDC auto-discounts, EPay compatibility, and HTTP 402 (x402) AI micropayments.",
			PublishedAt: defaultLastMod,
			UpdatedAt:   defaultLastMod,
			Priority:    "1.0",
			ChangeFreq:  "weekly",
			Sections: []Section{
				{
					Heading: "Why Developers Self-Host Mintrail",
					Paragraphs: []string{
						"Traditional payment processors charge 2.9% to 5% per transaction, enforce multi-week payout holds, and block indie developers outside the US/EU. Custodial crypto gateways reintroduce counterparty risk and KYC friction.",
						"Mintrail combines a zero-private-key stablecoin gateway with 9 direct fiat payment rails in a single 17MB Go executable. Offer buyers local payments (LINE Pay, ECPay, NewebPay, WeChat Pay, Alipay, Stripe, PayPal) alongside an automatic USDC discount on one checkout page, with unified HMAC-SHA256 checkout.completed webhooks.",
					},
					Bullets: []string{
						"Zero Private Keys on Server: Uses read-only BIP-32 xPub keys to derive a fresh deposit address per order.",
						"9 Direct Fiat Channels + Smart Geo Routing: WeChat Pay v3, Alipay RSA2, LINE Pay v3, Taiwan ECPay & NewebPay, Stripe, Polar.sh, Creem, PayPal with AES-256-GCM encrypted key storage.",
						"USDC Auto-Discount: Automatically display a 'Save 5%' badge on checkout to shift card volume to 0% fee stablecoins.",
						"Drop-In EPay & HTTP 402 (x402): Compatible with NewAPI, OneAPI, Dujiaoka, and AI Agent per-request USDC micropayments.",
					},
					CodeTitle: "Quick Start (Docker Compose)",
					Code:      "git clone https://github.com/T5A111/Mintrail.git && cd Mintrail && docker compose up -d",
				},
			},
			FAQs: []FAQItem{
				{
					Question: "What payment methods does Mintrail support?",
					Answer:   "Mintrail supports non-custodial USDC and USDT across Base, Arbitrum, Polygon, BNB Smart Chain, TRON, and Solana, plus 9 direct fiat payment channels: WeChat Pay (API v3 Native), Alipay (RSA2), LINE Pay (API v3), Taiwan ECPay and NewebPay, Stripe, Polar.sh, Creem, and PayPal, as well as drop-in EPay compatibility.",
				},
				{
					Question: "Does Mintrail store my crypto wallet private key?",
					Answer:   "No. Mintrail uses read-only BIP-32 xPub derivation so every order gets a unique receiving address while funds go straight to your own wallet. Third-party fiat API keys are encrypted at rest with AES-256-GCM.",
				},
				{
					Question: "Can AI agents pay via HTTP 402 (x402) with Mintrail?",
					Answer:   "Yes. Mintrail includes a built-in HTTP 402 (x402) middleware that issues xPub-derived Base USDC payment challenges via X-PAYMENT-REQUIRED and unlocks API resources upon X-PAYMENT verification.",
				},
			},
		},
		{
			Path:        "/docs",
			Category:    "docs",
			Title:       "Mintrail Documentation — REST API, Webhooks, EPay & Deployment Guide",
			Description: "Complete developer documentation for Mintrail: REST API v1 order creation, HMAC-SHA256 webhook signature verification, NewAPI/OneAPI EPay integration, xPub setup, and /llms.txt.",
			OGType:      "article",
			SchemaType:  "TechArticle",
			Badge:       "Developer Documentation",
			Headline:    "Mintrail Developer Documentation & Integration Playbooks",
			Subtitle:    "Integrate non-custodial USDC/USDT checkout into Next.js, Go, Python, NewAPI, OneAPI, or AI coding agents in 3 minutes.",
			PublishedAt: defaultLastMod,
			UpdatedAt: defaultLastMod,
			Priority:    "0.9",
			ChangeFreq:  "weekly",
			Sections: []Section{
				{
					Heading: "REST API & Webhook Integration",
					Paragraphs: []string{
						"Create orders via POST /api/v1/orders with your Bearer API key, redirect buyers to the hosted checkout URL or embed the modal with /embed.js, and verify payment.succeeded events using HMAC-SHA256.",
					},
					CodeTitle: "Create Order via REST API",
					Code: `curl -X POST https://mintrail.app/api/v1/orders \
  -H "Authorization: Bearer mtr_live_xxx" \
  -H "Content-Type: application/json" \
  -d '{"title":"Pro Plan","amount_usd":"29.00","external_id":"ord_1001"}'`,
				},
			},
		},
		// --- /vs/ Comparison Pages ---
		{
			Path:           "/vs/btcpay-server",
			Category:       "vs",
			CompetitorName: "BTCPay Server",
			Title:          "Mintrail vs BTCPay Server — Lightweight 17MB Go Stablecoin Gateway Comparison",
			Description:    "Compare Mintrail and BTCPay Server: 17MB single Go binary + SQLite vs .NET + PostgreSQL + full nodes. Why developers choose Mintrail for fast L2 USDC/USDT checkout.",
			OGType:         "article",
			SchemaType:     "TechArticle",
			Badge:          "Comparison · Self-Hosted Gateways",
			Headline:       "Mintrail vs BTCPay Server: Which Self-Hosted Payment Gateway Fits Your Stack?",
			Subtitle:       "Both are non-custodial and open-source with 0% gateway fees—but they solve very different infrastructure and stablecoin workflows.",
			PublishedAt:    defaultLastMod,
			UpdatedAt:      defaultLastMod,
			Priority:       "0.85",
			ChangeFreq:     "monthly",
			ComparisonRows: []ComparisonRow{
				{Feature: "Runtime & Footprint", Mintrail: "Single 17MB Go binary (~30MB RAM)", Other: ".NET + PostgreSQL + NBXplorer + Node (~2GB+ RAM)"},
				{Feature: "Primary Assets", Mintrail: "USDC & USDT native (Base, Arbitrum, Polygon, BSC, TRON, Solana)", Other: "Bitcoin & Lightning first; altcoins via plugins"},
				{Feature: "Key Custody", Mintrail: "Zero private keys (read-only xPub derivation)", Other: "Zero private keys (xPub / watch-only)"},
				{Feature: "Database", Mintrail: "Embedded pure-Go SQLite (WAL mode)", Other: "External PostgreSQL required"},
				{Feature: "Setup Time", Mintrail: "< 2 minutes on a 1C1G VPS", Other: "15–60 minutes + node sync or pruned node setup"},
				{Feature: "EPay / NewAPI Support", Mintrail: "Built-in (/epay/submit.php & mapi.php)", Other: "Not included"},
			},
			Sections: []Section{
				{
					Heading: "Architecture & Resource Footprint",
					Paragraphs: []string{
						"BTCPay Server is the gold standard for self-hosted Bitcoin and Lightning payments. However, running its Docker stack requires PostgreSQL, NBXplorer, and blockchain nodes or pruned storage, typically needing 2GB–4GB of RAM.",
						"Mintrail is built specifically for indie developers and SaaS teams who primarily want instant USD-denominated USDC/USDT checkout on low-fee networks like Base, Arbitrum, Polygon, BSC, TRON, and Solana. Everything compiles into a single 17MB Go binary with embedded SQLite, running comfortably on a $4/month 1C1G VPS.",
					},
				},
				{
					Heading: "When to Choose Mintrail vs BTCPay Server",
					Paragraphs: []string{
						"Choose BTCPay Server if your business revolves around Bitcoin, Lightning Network, and Point-of-Sale BTC retail.",
						"Choose Mintrail if you want USD-pegged stablecoins (USDC/USDT) without volatility, instant L2 settlement, built-in EPay compatibility for AI API relays (NewAPI/OneAPI), and zero external database maintenance.",
					},
					CodeTitle: "Deploy Mintrail on Any 1C1G VPS",
					Code:      "git clone https://github.com/T5A111/Mintrail.git && cd Mintrail && docker compose up -d",
				},
			},
			FAQs: []FAQItem{
				{Question: "Does Mintrail store private keys on the server?", Answer: "No. Like BTCPay Server, Mintrail only stores your read-only extended public key (xPub) to derive unique deposit addresses per order."},
				{Question: "Can I run Mintrail alongside existing web apps?", Answer: "Yes. Because it uses a single binary and embedded SQLite, it uses minimal RAM and sits cleanly behind Caddy or Nginx."},
			},
		},
		{
			Path:           "/vs/nowpayments",
			Category:       "vs",
			CompetitorName: "NOWPayments",
			Title:          "Mintrail vs NOWPayments — 0% Fee Self-Hosted vs Custodial Crypto API",
			Description:    "Compare Mintrail and NOWPayments: keep 100% of every USDC/USDT payment with zero KYC and zero platform fees versus 0.5%–1% custodial API fees.",
			OGType:         "article",
			SchemaType:     "TechArticle",
			Badge:          "Comparison · Non-Custodial vs SaaS",
			Headline:       "Mintrail vs NOWPayments: Stop Paying 0.5%–1% Forever on Stablecoin Revenue",
			Subtitle:       "Why self-hosting your own xPub-based payment gateway beats custodial crypto payment APIs on fees, privacy, and uptime control.",
			PublishedAt:    defaultLastMod,
			UpdatedAt:      defaultLastMod,
			Priority:       "0.85",
			ChangeFreq:     "monthly",
			ComparisonRows: []ComparisonRow{
				{Feature: "Transaction Fee", Mintrail: "0% forever", Other: "0.5% – 1.0% + network conversion spread"},
				{Feature: "KYB / Account Approval", Mintrail: "None — permissionless self-hosted", Other: "Account registration & compliance review"},
				{Feature: "Fund Custody", Mintrail: "Direct P2P to your own wallet", Other: "Routed through third-party custody/forwarding"},
				{Feature: "Server Private Keys", Mintrail: "Zero (read-only xPub)", Other: "Relies on external API vendor"},
				{Feature: "Local Data Ownership", Mintrail: "100% yours in SQLite (mintrail.db)", Other: "Stored on vendor servers"},
			},
			Sections: []Section{
				{
					Heading: "Eliminating Counterparty Risk & Percentage Fees",
					Paragraphs: []string{
						"Hosted crypto gateways like NOWPayments are convenient for accepting hundreds of exotic altcoins, but if 95% of your customers pay in USDC or USDT, paying 0.5%–1% on every invoice adds up quickly as your SaaS or API platform scales.",
						"With Mintrail, buyers send USDC or USDT directly to a fresh BIP-32 address derived from your wallet's xPub. There is no intermediary custody, no payout batching delay, and zero gateway commission.",
					},
				},
				{
					Heading: "Drop-In Developer Experience",
					Paragraphs: []string{
						"Mintrail provides a clean REST API, real-time SSE checkout status, HMAC-SHA256 signed webhooks, and even an /llms.txt spec so AI coding assistants like Cursor or Claude can wire up checkout in minutes.",
					},
				},
			},
			FAQs: []FAQItem{
				{Question: "How do I sweep funds from derived xPub addresses?", Answer: "Since your mnemonic/hardware wallet owns the xPub, all derived addresses belong to your wallet automatically. Mintrail Pro also includes a local browser-side sweep tool using your connected wallet."},
			},
		},
		{
			Path:           "/vs/stripe",
			Category:       "vs",
			CompetitorName: "Stripe",
			Title:          "Mintrail vs Stripe — Global USDC/USDT Payments Without Entity Restrictions",
			Description:    "Compare Mintrail and Stripe for indie hackers and global SaaS: 0% gateway fee, zero chargebacks, and no country/entity barriers using self-hosted USDC/USDT.",
			OGType:         "article",
			SchemaType:     "TechArticle",
			Badge:          "Comparison · Global Indie SaaS",
			Headline:       "Mintrail vs Stripe: Global Borderless Payments Without 2.9% Fees or Chargebacks",
			Subtitle:       "How indie developers in unsupported Stripe regions accept global payments in USDC/USDT with a 17MB self-hosted gateway.",
			PublishedAt:    defaultLastMod,
			UpdatedAt:      defaultLastMod,
			Priority:       "0.85",
			ChangeFreq:     "monthly",
			ComparisonRows: []ComparisonRow{
				{Feature: "Platform Fee", Mintrail: "0% gateway fee (buyer pays ~$0.01 L2 gas)", Other: "2.9% + $0.30 (higher for international cards)"},
				{Feature: "Geographic Availability", Mintrail: "Available worldwide, no entity required", Other: "Restricted to supported countries / requires US LLC"},
				{Feature: "Chargeback Risk", Mintrail: "Zero — final onchain settlement", Other: "Dispute fees ($15+) & chargeback losses"},
				{Feature: "Settlement Speed", Mintrail: "1.8 – 5 seconds directly to your wallet", Other: "2 – 7 business days payout delay"},
				{Feature: "Card Onramp Option", Mintrail: "Optional Coinbase Onramp built-in", Other: "Native cards, Apple Pay, Google Pay"},
			},
			Sections: []Section{
				{
					Heading: "Built for Global Indie Developers",
					Paragraphs: []string{
						"For developers outside Stripe's supported countries—or builders selling AI tools, API credits, and digital licenses globally—incorporating a foreign company just to accept $29 payments creates massive friction.",
						"Mintrail gives you a Stripe-like hosted checkout page (/checkout/{id}), Payment Links (/p/{slug}), PDF receipts, and signed webhooks—settled in USD-pegged USDC and USDT in seconds.",
					},
				},
			},
		},
		{
			Path:           "/vs/epay",
			Category:       "vs",
			CompetitorName: "EPay / EPUSDT",
			Title:          "Mintrail vs 傳統易支付 / EPUSDT — 更安全的無私鑰 Go 單文件替代方案",
			Description:    "Compare Mintrail with legacy EPay and EPUSDT gateways: drop-in /epay/submit.php & mapi.php compatibility for NewAPI, OneAPI, and Dujiaoka with zero private keys and Base/Arbitrum/Polygon support.",
			OGType:         "article",
			SchemaType:     "TechArticle",
			Badge:          "Comparison · EPay Compatible",
			Headline:       "Mintrail vs Traditional EPay & EPUSDT: Drop-In Compatible, Zero Private Keys",
			Subtitle:       "Keep your existing NewAPI, OneAPI, or Dujiaoka integration while upgrading to a 17MB Go binary with BIP-32 xPub security and EVM L2 chains.",
			PublishedAt:    defaultLastMod,
			UpdatedAt:      defaultLastMod,
			Priority:       "0.85",
			ChangeFreq:     "monthly",
			ComparisonRows: []ComparisonRow{
				{Feature: "EPay Protocol Compatibility", Mintrail: "Built-in /epay/submit.php & /epay/mapi.php (MD5)", Other: "Native EPay"},
				{Feature: "Supported Networks", Mintrail: "Base, Arbitrum, Polygon, BSC, TRON TRC-20, Solana", Other: "Mostly TRON TRC-20 only"},
				{Feature: "Address Allocation", Mintrail: "xPub unique address per order (no amount collisions)", Other: "Static address + random decimal offset"},
				{Feature: "Dependencies", Mintrail: "Single 17MB binary (embedded SQLite)", Other: "PHP/Go + MySQL + Redis"},
				{Feature: "Transaction Fees", Mintrail: "0% self-hosted", Other: "Often 1%–5% on hosted EPay aggregators"},
			},
			Sections: []Section{
				{
					Heading: "Zero-Friction Migration from EPay / EPUSDT",
					Paragraphs: []string{
						"Most AI API relays (NewAPI, OneAPI) and digital storefronts (Dujiaoka) already ship with EPay (彩虹易支付) plugins. Mintrail implements the exact /epay/submit.php and /epay/mapi.php MD5-signed protocol out of the box.",
						"Simply point your upstream EPay URL to your Mintrail domain, paste your Merchant ID (pid) and Key from the Mintrail Admin Console, and start accepting Base/Arbitrum USDC and TRON USDT with zero commission.",
					},
				},
			},
		},
		// --- /guides/ Developer Guides ---
		{
			Path:        "/guides/self-hosted-usdc-payment-gateway",
			Category:    "guides",
			Title:       "How to Deploy a Self-Hosted USDC/USDT Payment Gateway in 2 Minutes | Mintrail",
			Description: "Step-by-step guide to self-hosting Mintrail on a 1C1G VPS with Docker Compose, automatic Caddy HTTPS, xPub wallet setup, and multi-chain USDC/USDT watchers.",
			OGType:      "article",
			SchemaType:  "TechArticle",
			Badge:       "Guide · Self-Hosting",
			Headline:    "How to Deploy a Self-Hosted USDC/USDT Payment Gateway in 2 Minutes",
			Subtitle:    "Run Mintrail with automatic Let's Encrypt HTTPS on any Linux VPS or single binary—no MySQL or Redis required.",
			PublishedAt: defaultLastMod,
			UpdatedAt: defaultLastMod,
			Priority:    "0.85",
			ChangeFreq:  "monthly",
			Sections: []Section{
				{
					Heading: "1. Clone and Launch with Docker Compose",
					Paragraphs: []string{
						"Mintrail bundles Caddy for automatic TLS certificates alongside the 17MB Go backend and embedded SQLite WAL database.",
					},
					CodeTitle: "Deploy with Automatic HTTPS",
					Code: `git clone https://github.com/T5A111/Mintrail.git
cd Mintrail
echo "MINTRAIL_DOMAIN=pay.yourdomain.com" > .env
docker compose up -d`,
				},
				{
					Heading: "2. Complete the 60-Second Setup Wizard",
					Paragraphs: []string{
						"Open https://pay.yourdomain.com/setup in your browser. Set an admin password and paste your extended public key (xPub) from Ledger, MetaMask, Trust Wallet, or Mintrail's built-in offline generator.",
						"Mintrail immediately begins monitoring Base, Arbitrum, Polygon, and BSC via resilient public RPC failover endpoints.",
					},
				},
				{
					Heading: "3. Verify Upgrades Safely with SHA-256",
					Paragraphs: []string{
						"Single-binary deployments include a built-in self-updater that downloads the latest GitHub Release and verifies checksums-sha256.txt before replacing the binary.",
					},
					CodeTitle: "Check Version & Upgrade",
					Code:      "./mintrail version\n./mintrail upgrade",
				},
			},
		},
		{
			Path:        "/guides/zero-private-key-xpub-payments",
			Category:    "guides",
			Title:       "Zero-Private-Key Crypto Payments: BIP-32 xPub Architecture Explained",
			Description: "Learn how Mintrail uses BIP-32 extended public keys (xPub) and atomic SQLite transactions to assign a unique deposit address per order without ever storing private keys.",
			OGType:      "article",
			SchemaType:  "TechArticle",
			Badge:       "Guide · Security Architecture",
			Headline:    "Zero-Private-Key Crypto Payments: How BIP-32 xPub Derivation Protects Your Server",
			Subtitle:    "Why storing hot-wallet private keys on your payment server is an unnecessary risk—and how deterministic address derivation eliminates it.",
			PublishedAt: defaultLastMod,
			UpdatedAt: defaultLastMod,
			Priority:    "0.8",
			ChangeFreq:  "monthly",
			Sections: []Section{
				{
					Heading: "How xPub Address Derivation Works",
					Paragraphs: []string{
						"In BIP-32 / BIP-44 hierarchical deterministic wallets, an extended public key (xPub) allows a server to deterministically compute an unlimited sequence of child receiving addresses along m/44'/60'/0'/0/{index}, while remaining mathematically incapable of deriving any private key.",
						"When a new order is created in Mintrail, an atomic SQLite transaction increments xpub_next_index, derives the next unique 0x address, and binds it permanently to that order.",
					},
					Bullets: []string{
						"Zero Private Keys on Disk or in Memory: Even full root server compromise cannot move funds.",
						"Exact Order Attribution: Every order has a dedicated address, eliminating amount-collision hacks.",
						"BigInt Accounting: All ERC-20 Transfer(from, to, value) logs are compared in math/big.Int atomic units, never float64.",
					},
				},
				{
					Heading: "Atomic Index Allocation in Go + SQLite",
					Paragraphs: []string{
						"Concurrency bugs during checkout could assign two customers the same address if index increments aren't serialized. Mintrail wraps index reading, address derivation, and order insertion inside a single SQLite IMMEDIATE transaction.",
					},
				},
			},
		},
		{
			Path:        "/guides/newapi-oneapi-usdt-payment",
			Category:    "guides",
			Title:       "How to Accept USDC/USDT in NewAPI, OneAPI & Dujiaoka (EPay Guide)",
			Description: "Connect Mintrail to NewAPI, OneAPI, or Dujiaoka in 3 minutes using the built-in EPay (/epay/submit.php) protocol—0% fees and automatic top-up.",
			OGType:      "article",
			SchemaType:  "TechArticle",
			Badge:       "Guide · AI Relay & Storefronts",
			Headline:    "Accepting USDC & USDT in NewAPI, OneAPI & Dujiaoka with Zero Commission",
			Subtitle:    "Use Mintrail's drop-in EPay compatibility layer to replace high-fee payment aggregators in 3 minutes.",
			PublishedAt: defaultLastMod,
			UpdatedAt: defaultLastMod,
			Priority:    "0.85",
			ChangeFreq:  "monthly",
			Sections: []Section{
				{
					Heading: "Configure NewAPI / OneAPI Payment Settings",
					Paragraphs: []string{
						"In your Mintrail Admin Console, open Developer Integration to copy your EPay Gateway URL, Merchant ID (pid), and Merchant Secret Key.",
						"In NewAPI / OneAPI System Settings -> Payment, paste those three values and enable Alipay/Wxpay/Crypto channels—Mintrail handles USD/CNY conversion automatically via live FX rates.",
					},
					CodeTitle: "EPay Endpoint Configuration",
					Code: `Pay Address: https://pay.yourdomain.com/epay/submit.php
API Address: https://pay.yourdomain.com/epay/mapi.php
Merchant ID: mintrail
Merchant Key: <your-epay-secret-from-admin>`,
				},
			},
		},
		{
			Path:        "/guides/nextjs-ai-agent-crypto-checkout",
			Category:    "guides",
			Title:       "Integrating Stablecoin Checkout in Next.js & AI Coding Agents (/llms.txt)",
			Description: "Integrate Mintrail into Next.js App Router and verify HMAC-SHA256 webhooks, or paste https://mintrail.app/llms.txt into Cursor or Claude Code for one-prompt integration.",
			OGType:      "article",
			SchemaType:  "TechArticle",
			Badge:       "Guide · Next.js & AI Agents",
			Headline:    "Integrating USDC/USDT Checkout in Next.js & AI Agents via /llms.txt",
			Subtitle:    "Give Cursor, Claude Code, or your Next.js backend a machine-readable payment spec with real-time SSE updates and HMAC-SHA256 webhook verification.",
			PublishedAt: defaultLastMod,
			UpdatedAt: defaultLastMod,
			Priority:    "0.8",
			ChangeFreq:  "monthly",
			Sections: []Section{
				{
					Heading: "1. One-Prompt AI Integration with /llms.txt",
					Paragraphs: []string{
						"Mintrail serves a concise technical specification at /llms.txt. Point Cursor, Claude Code, or Antigravity to https://mintrail.app/llms.txt to generate typed API clients and webhook handlers automatically.",
					},
				},
				{
					Heading: "2. Verify Webhook Signatures in Next.js App Router",
					Paragraphs: []string{
						"Every Mintrail webhook includes X-Mintrail-Timestamp and X-Mintrail-Signature (HMAC-SHA256 over timestamp + '.' + rawBody).",
					},
					CodeTitle: "app/api/webhooks/mintrail/route.ts",
					Code: `import crypto from 'node:crypto';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const rawBody = await req.text();
  const ts = req.headers.get('x-mintrail-timestamp') ?? '';
  const sig = req.headers.get('x-mintrail-signature') ?? '';
  const expected = crypto
    .createHmac('sha256', process.env.MINTRAIL_WEBHOOK_SECRET!)
    .update(ts + '.' + rawBody)
    .digest('hex');

  if (!sig || sig !== expected) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 401 });
  }
  const event = JSON.parse(rawBody);
  if (event.type === 'payment.succeeded') {
    // Fulfill order idempotently using event.data.order_id
  }
  return NextResponse.json({ received: true });
}`,
				},
			},
		},
	}
}

// FindPage looks up an SEO page by exact normalized URL path.
func FindPage(path string) (Page, bool) {
	if path == "" || path == "/landing" {
		path = "/"
	}
	if len(path) > 1 && path[len(path)-1] == '/' {
		path = path[:len(path)-1]
	}
	for _, p := range AllPages() {
		if p.Path == path {
			return p, true
		}
	}
	return Page{}, false
}

// IsSEOSubRoute reports whether a URL path belongs to the public SEO content tree (/vs, /guides, /blog, or localized /<lang>/...).
func IsSEOSubRoute(path string) bool {
	if path == "/vs" || path == "/guides" || path == "/blog" {
		return true
	}
	if strings.HasPrefix(path, "/vs/") || strings.HasPrefix(path, "/guides/") || strings.HasPrefix(path, "/blog/") {
		return true
	}
	return isLocalizedSEOPrefix(path)
}
