---
title: How to Accept USDC & USDT Without Stripe or KYB (For Indie Hackers Worldwide)
description: A practical guide for global indie developers and SaaS founders to accept borderless USDC/USDT payments with 0% gateway fees, zero chargebacks, and no foreign LLC required.
headline: How to Accept USDC & USDT Without Stripe or KYB (For Indie Hackers Worldwide)
badge: Guide · Indie SaaS Payments
date: 2026-12-13
tags: stripe alternative, usdc, indie hackers, self-hosted, payments
---

## Why Global Indie Developers Get Blocked by Stripe

If you live outside the US, UK, or EU—or sell AI API credits, developer tools, or digital licenses—setting up Stripe often means incorporating a US LLC, paying $500+ in annual compliance fees, and still risking sudden account holds or 2.9%–5% cross-border card fees.

Stablecoins (`USDC` and `USDT`) solve cross-border settlement natively: they are pegged 1:1 to USD, settle in under 2 seconds on Base or Arbitrum for less than $0.01 in gas, and have **zero chargeback risk**.

## What You Need for a Stripe-Like Stablecoin Checkout

To give buyers a smooth checkout experience without relying on a custodial middleman, your payment gateway needs four things:

- **Hosted Checkout & Payment Links**: Shareable `/p/{slug}` links and `/checkout/{id}` pages with QR codes and 1-click browser wallet pay.
- **Zero Private Keys on Server**: Read-only `xPub` derivation so funds land straight in your own wallet.
- **Automatic Fulfillment**: Signed HMAC-SHA256 webhooks, automatic license key delivery, and PDF receipts.
- **Optional Card Onramp**: Let non-crypto buyers purchase USDC with a card via Coinbase Onramp directly from the checkout screen.

## Step-by-Step Setup (Under 2 Minutes)

```bash
git clone https://github.com/T5A111/Mintrail.git
cd Mintrail
echo "MINTRAIL_DOMAIN=pay.yourdomain.com" > .env
docker compose up -d
```

1. Open `https://pay.yourdomain.com/setup` and paste your read-only `xPub` (or generate one offline in the browser).
2. Create a Payment Link (e.g. `/p/pro-plan` for `$29.00`) or call `POST /api/v1/orders` from your backend.
3. Listen for `payment.succeeded` webhooks or let Mintrail automatically issue license keys and email PDF receipts.

## Keeping 100% of Your Revenue

Unlike hosted crypto APIs that take 0.5%–1% forever, Mintrail is self-hosted with **0% platform fees**. Whether you process $500 or $500,000 a month, every cent arrives directly in your own wallet.
