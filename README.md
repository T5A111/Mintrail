# Mintrail

**Self-Hosted, Zero-Private-Key, Single-Binary Stablecoin Payment Gateway** for indie hackers and micro-SaaS builders — accept USDC & USDT with **0% fees**, instant wallet pay, QR transfer, and optional Card On-Ramp.

## Highlights

* **Zero Private Keys on Server:** Supports both **Quick Mode** (single `0x` address with exact micro-amount matching) and **xPub HD Mode** (unique EVM address per order; private keys `xprv` are strictly rejected).
* **Multi-Chain EVM Native:** Concurrent watchers for **Base**, **Arbitrum One**, and **Polygon PoS** (plus Sepolia/Amoy testnets) supporting **USDC** and **USDT**.
* **Zero Missed Orders & RPC Failover:** Per-chain SQLite WAL checkpoints with confirmation-window catch-up and automatic multi-RPC failover on HTTP 429 / timeouts.
* **5-Minute Setup Wizard:** Boot the single binary (~30MB RAM, zero external DB), open `/setup`, set your admin password, paste your wallet address or `xPub`, pick your chains, and start accepting payments.
* **Modern Checkout & Drop-in Modal:** Buyer-controlled chain/token switcher, one-click wallet pay (`wagmi`/`viem`), QR code, optional **Card / Apple Pay On-Ramp** (Coinbase Onramp, Transak, MoonPay, or custom), real-time SSE updates, and a one-line `<script src="/embed.js">` modal.
* **AI-Ready & Reliable Webhooks:** Built-in `/llms.txt` + one-click AI integration prompt, HMAC-SHA256 signed webhooks (`X-Mintrail-Signature`) with SQLite exponential-backoff retries, and a **Send Test Webhook** button.
* **Single-Binary Instant Pro Unlock:** Upgrade anytime by pasting an offline Pro license key in Admin Settings — unlocks white-label checkout, Multi-Store branding & webhook routing, automatic License Key fulfillment, automated recurring subscription reminders, and PDF receipts.

## Quickstart

### Option A: Single Binary (Linux amd64/arm64, macOS, Windows)
```bash
npm --prefix web install
npm --prefix web run build
CGO_ENABLED=0 go build -tags pro -trimpath -ldflags="-s -w" -o bin/mintrail ./cmd/mintrail
./bin/mintrail
```
Open `http://localhost:8080` — Mintrail automatically redirects you to `/setup`.

### Option B: Docker (Railway / Zeabur / Fly.io / Render / Oracle Cloud Free Tier)
```bash
docker build -t mintrail:latest .
docker run -d \
  -p 8080:8080 \
  -v mintrail_data:/data \
  -e MINTRAIL_BASE_URL=https://pay.yourdomain.com \
  mintrail:latest
```

## Optional Environment Variables
| Variable | Default | Description |
| :--- | :--- | :--- |
| `MINTRAIL_ADDR` | `:8080` | HTTP listen address |
| `MINTRAIL_DB` | `./data/mintrail.db` | Pure-Go SQLite (WAL) database path |
| `MINTRAIL_BASE_URL` | `http://localhost:8080` | Public base URL used for checkout & payment links |

## Password Reset Rescue
If you ever forget your admin password, reset it directly on the server without losing any data:
```bash
./mintrail --reset-password "YourNewStrongPassword"
```

## Testing
```bash
go test -race -v ./...
go test -tags pro -race -v ./internal/pro/...
```

## License
MIT License — see [LICENSE](./LICENSE).
