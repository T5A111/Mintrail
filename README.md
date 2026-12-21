# Mintrail

**Self-Hosted, Zero-Private-Key Multi-Channel & Stablecoin Payment Gateway** — accept **0%-fee USDC & USDT** across **Base, Arbitrum, Polygon, BNB Smart Chain (BSC), TRON (TRC-20), and Solana (SPL)** alongside optional **Stripe, PayPal, LINE Pay, ECPay, NewebPay, WeChat Pay, and Alipay**, with a **built-in MCP Server** and **HTTP 402 (`x402`)** AI micropayments.

- 🌐 **Official Website & Live Docs:** https://mintrail.app · https://mintrail.app/docs
- 📦 **Pre-built Binaries (Linux / macOS / Windows):** https://github.com/T5A111/Mintrail/releases
- 🤖 **Built-in MCP Server & AI Spec:** `POST /mcp` · `./mintrail mcp` · `https://your-domain/llms.txt`

---

## Why Mintrail?

- **Zero Private Keys on Server:** Funds go straight from the buyer's wallet to your personal wallet or exchange. Supports both **Single-Address Mode** (exact micro-amount matching) and **xPub HD Mode** (unique derived address per order; `xprv` is strictly rejected), plus a **100% browser-local sweep tool** with one-click auto-gas top-up.
- **6-Network Multi-Chain Native:** Concurrent watchers for **Base**, **Arbitrum One**, **Polygon PoS**, **BNB Smart Chain (BSC)**, **TRON (TRC-20)**, and **Solana (SPL)** with automatic multi-RPC failover and on-demand TxHash verification.
- **Single Binary, Zero External DB:** Pure-Go binary (~17 MB, ~30 MB RAM) with embedded React UI and SQLite WAL storage. Runs smoothly on a free Oracle Cloud / $4 VPS.
- **Complete Checkout & Operations:** Wallet one-click pay (`wagmi`/`viem`), QR transfer, multi-currency pricing (USD / TWD / JPY / KRW / CNY / EUR), optional Card On-Ramp, one-line drop-in modal (`<script src="/embed.js">`), EPay compatibility, 2FA (TOTP), online `.db` snapshots, Telegram/Discord alerts + bot commands (`/today`, `/stats`, `/order`), and full 5-language UI (`EN / 繁中 / 简中 / 日本語 / 한국어`).
- **Built-in Dual MCP Server & HTTP 402 (`x402`):** Native Model Context Protocol support (`POST /mcp` + `./mintrail mcp` stdio + self-locking `POST /api/setup/mcp`) so Claude, Cursor, or autonomous AI agents can set up your server, create orders, manage payment links, retry webhooks, and query revenue — plus standard `HTTP 402 (x402)` USDC micropayments.
- **Multi-Channel Fiat + USDC Auto-Discount:** Optionally connect direct Stripe, PayPal, Polar.sh, Creem, LINE Pay, ECPay, NewebPay, WeChat Pay, or Alipay (credentials encrypted with AES-256-GCM) alongside an automatic USDC checkout discount (`Save X%`).
- **Reliable Webhooks:** Unified HMAC-SHA256 signed `checkout.completed` events (`X-Mintrail-Signature`) with exponential backoff retries, delivery logs, and one-click retry.

---

## Built-in MCP Server

Mintrail ships with a native **Model Context Protocol (MCP)** server compiled directly into the binary — no separate wrapper or hosted proxy needed.

### Remote HTTP Transport (`Claude Desktop` / `Cursor` / `Windsurf`)

Add your self-hosted Mintrail endpoint to `mcp.json` or Claude Desktop config:

```json
{
  "mcpServers": {
    "mintrail": {
      "url": "https://pay.yourdomain.com/mcp",
      "headers": {
        "Authorization": "Bearer mtr_live_YOUR_API_KEY"
      }
    }
  }
}
```

### Local Stdio Transport

```bash
./mintrail mcp
```

### Available MCP Tools (11 Operations + 4 Zero-Touch Setup)

| Tool | Description |
| :--- | :--- |
| `create_order` | Create a new checkout order with custom title, amount, currency, and optional USDC discount |
| `get_order` | Inspect full status, payment method, chain, and transaction hash of an order |
| `list_orders` | Filter and paginate recent orders by status, network, or search query |
| `mark_order_paid` | Manually fulfill an order (e.g. after exchange withdrawal fee underpayment) |
| `create_payment_link` | Create a shareable no-code checkout link (`/p/<slug>`) |
| `list_payment_links` | List all configured payment links and their active status |
| `toggle_payment_link` | Enable or disable an existing payment link |
| `list_webhook_deliveries` | Inspect recent webhook HTTP status codes and failure payloads |
| `retry_webhook` | Immediately replay a failed webhook delivery |
| `update_usdc_discount` | Set or update the automatic USDC checkout discount percentage |
| `get_revenue_summary` | Retrieve today, 7-day, 30-day, and all-time settled revenue metrics |

> **Zero-Touch Setup MCP (`POST /api/setup/mcp`):** On a fresh unconfigured server, AI agents can also use `get_setup_status`, `validate_xpub`, `complete_setup`, and `generate_deploy_checklist` to initialize Mintrail end-to-end. Once setup completes, `/api/setup/mcp` permanently locks itself. Zero wallet private keys are ever stored on the server.

---

## Quickstart

### Option A: One-Command HTTPS Deployment with Docker Compose (Recommended)

Prerequisites: a server with Docker installed and a domain name pointing to your server IP.

```bash
git clone https://github.com/T5A111/Mintrail.git
cd Mintrail
cp .env.example .env
# Edit .env and set MINTRAIL_DOMAIN=pay.yourdomain.com
docker compose up -d
```

Caddy automatically provisions Let's Encrypt HTTPS certificates. Open `https://pay.yourdomain.com` to finish the 2-minute Setup Wizard.

### Option B: Pre-built Single Binary (No Docker / No Go Required)

Download the binary for your OS from **[GitHub Releases](https://github.com/T5A111/Mintrail/releases)**:

```bash
# Linux / macOS
chmod +x mintrail-linux-amd64
./mintrail-linux-amd64
```

On Windows, run `mintrail-windows-amd64.exe` and open `http://localhost:8080`.

### Option C: Build Open-Source Edition from Source

```bash
npm --prefix web ci
npm --prefix web run build
CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o bin/mintrail ./cmd/mintrail
./bin/mintrail
```

---

## Community Edition vs. Pro Edition

| Feature | Community (Free, ELv2) | Pro Edition (Lifetime License) |
| :--- | :---: | :---: |
| 6-Network USDC / USDT Watching & Failover | ✅ | ✅ |
| Single-Address & xPub HD Modes + Local Sweep | ✅ | ✅ |
| Payment Links, Drop-in Modal, REST API & EPay | ✅ | ✅ |
| Signed Webhooks, Telegram / Discord, 2FA & DB Backup | ✅ | ✅ |
| White-Label Checkout (Remove "Powered by Mintrail") | — | ✅ |
| Multi-Store Branding & Per-Store Webhook Routing | — | ✅ |
| Automated License Key Pool & Multi-Language Email Delivery | — | ✅ |
| PDF Commercial Receipts & Subscription Renewal Reminders | — | ✅ |

To unlock Pro: download the Pro binary from [GitHub Releases](https://github.com/T5A111/Mintrail/releases), purchase a lifetime license at [mintrail.app](https://mintrail.app), and paste your offline Ed25519 license key in **Admin → Settings → License**.

---

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `MINTRAIL_DOMAIN` | `localhost` | Domain for automatic HTTPS in `docker-compose.yml` |
| `MINTRAIL_ADDR` | `:8080` | HTTP listen address |
| `MINTRAIL_DB` | `./data/mintrail.db` | SQLite (WAL) database path |
| `MINTRAIL_BASE_URL` | `http://localhost:8080` | Public base URL for checkout & payment links |
| `MINTRAIL_TRUST_PROXY` | `false` | Set `true` behind Caddy / Nginx / Cloudflare |

---

## Password Reset Rescue

If you ever forget your admin password, reset it directly on your server without losing data:

```bash
./mintrail --reset-password "YourNewStrongPassword"
```

## Running Tests

```bash
go test -race -count=1 ./...
```

## License

**Elastic License 2.0 (ELv2)** — Source-Available. Free to self-host and use for your own stores and websites; you may not resell Mintrail as a hosted/managed payment service or circumvent license checks. See [LICENSE](./LICENSE) for full terms.
