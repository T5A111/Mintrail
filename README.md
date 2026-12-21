# Mintrail

**Self-Hosted, Zero-Private-Key, Single-Binary Stablecoin Payment Gateway** — accept **USDC & USDT** across **Base, Arbitrum, Polygon, BNB Smart Chain (BSC), TRON (TRC-20), and Solana (SPL)** with **0% platform fees**.

- 🌐 **Official Website & Live Docs:** https://mintrail.app · https://mintrail.app/docs
- 📦 **Pre-built Binaries (Linux / macOS / Windows):** https://github.com/T5A111/Mintrail/releases
- 🤖 **AI Integration Spec:** `https://your-domain/llms.txt`

---

## Why Mintrail?

- **Zero Private Keys on Server:** Funds go straight from the buyer's wallet to your personal wallet or exchange. Supports both **Single-Address Mode** (exact micro-amount matching) and **xPub HD Mode** (unique derived address per order; `xprv` is strictly rejected), plus a **100% browser-local sweep tool** with one-click auto-gas top-up.
- **6-Network Multi-Chain Native:** Concurrent watchers for **Base**, **Arbitrum One**, **Polygon PoS**, **BNB Smart Chain (BSC)**, **TRON (TRC-20)**, and **Solana (SPL)** with automatic multi-RPC failover and on-demand TxHash verification.
- **Single Binary, Zero External DB:** Pure-Go binary (~17 MB, ~30 MB RAM) with embedded React UI and SQLite WAL storage. Runs smoothly on a free Oracle Cloud / $4 VPS.
- **Complete Checkout & Operations:** Wallet one-click pay (`wagmi`/`viem`), QR transfer, multi-currency pricing (USD / TWD / JPY / KRW / CNY / EUR), optional Card On-Ramp, one-line drop-in modal (`<script src="/embed.js">`), EPay compatibility, 2FA (TOTP), online `.db` snapshots, Telegram/Discord alerts + bot commands (`/today`, `/stats`, `/order`), and full 5-language UI (`EN / 繁中 / 简中 / 日本語 / 한국어`).
- **Reliable Webhooks:** HMAC-SHA256 signed (`X-Mintrail-Signature`) with exponential backoff retries, delivery logs, and one-click retry.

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
chmod +x mintrail-pro-linux-amd64
./mintrail-pro-linux-amd64
```

On Windows, run `mintrail-pro-windows-amd64.exe` and open `http://localhost:8080`.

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
