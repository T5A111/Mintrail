---
title: Self-Hosted Multi-Channel Payment Gateway: WeChat Pay, Alipay, LINE Pay, Stripe & USDC in One Binary
description: Learn how to unify WeChat Pay API v3, Alipay RSA2, LINE Pay v3, ECPay, NewebPay, Stripe, PayPal, and zero-private-key USDC into a single 17MB self-hosted Go cashier with unified HMAC-SHA256 webhooks.
headline: Self-Hosted Multi-Channel Payment Gateway: WeChat Pay, Alipay, LINE Pay, Stripe & USDC
badge: Architecture · Multi-Channel Cashier
date: 2026-12-16
tags: multi-channel payment gateway, wechat pay api v3, alipay rsa2, line pay, stripe, usdc, self-hosted
---

## Why Maintain One Unified Cashier Instead of 9 SDKs?

Selling software globally means buyers expect their local payment method: Chinese users scan **WeChat Pay** or **Alipay**, Taiwanese buyers tap **LINE Pay** or local credit cards (**ECPay / NewebPay**), international customers use **Stripe / Apple Pay / PayPal**, and crypto-native or cross-border developers prefer **USDC**.

Integrating each gateway separately forces every product backend to maintain different signature algorithms (RSA2, HMAC-SHA256, AES-256-GCM, AES-256-CBC), different webhook retry semantics, and separate reconciliation tables.

**Mintrail** solves this by bundling all 9 direct fiat adapters plus non-custodial USDC/USDT settlement into a **single 17MB Go + SQLite binary** that emits one standardized `checkout.completed` webhook.

## Supported Payment Channels & Automatic Regional Routing

Mintrail detects the buyer's locale and region headers to prioritize the right payment rail automatically, while only displaying channels you explicitly enabled in Admin:

- **Greater China**: WeChat Pay API v3 Native (in-page QR code + AEAD-AES-256-GCM callback decryption), Alipay Open Platform RSA2 (`precreate` QR / `page_pay`), and drop-in EPay (`/epay/submit.php`).
- **Taiwan**: LINE Pay Online API v3 (automatic `confirm` capture), ECPay (綠界), and NewebPay (藍新) with automatic FX conversion to TWD integers.
- **Global**: Stripe (Cards / Apple Pay), Polar.sh, Creem, and PayPal Orders v2.
- **Borderless Stablecoins**: Non-custodial USDC & USDT across Base, Arbitrum, Polygon, BSC, TRON, and Solana via read-only `xPub` address derivation.

## Security Red Lines Built Into the Architecture

1. **Zero Server Wallet Private Keys**: On-chain addresses are derived from read-only BIP-32 `xPub` keys. Even if your VPS is compromised, funds cannot be swept.
2. **AES-256-GCM Encrypted Credential Vault**: Every third-party API secret, RSA private key, and HashKey is encrypted with `MINTRAIL_MASTER_KEY` before touching SQLite and masked in the Admin UI.
3. **Atomic Idempotency**: Every verified webhook acquires a SQLite WAL transaction lock so duplicate upstream notifications can never trigger double fulfillment.

## One Unified Webhook for Every Channel

Whether a buyer pays with WeChat Pay, LINE Pay, Stripe, or Base USDC, your application verifies a single HMAC-SHA256 signature and reads `data.payment_method`:

```json
{
  "event": "checkout.completed",
  "data": {
    "order_id": "ord_9f3a2c...",
    "external_id": "user_42",
    "payment_method": "linepay",
    "fiat_amount": "950",
    "fiat_currency": "TWD",
    "amount_usd": "29.00",
    "status": "paid"
  }
}
```

Deploy in 60 seconds with Docker Compose (`git clone https://github.com/T5A111/Mintrail.git && cd Mintrail && docker compose up -d`) and configure only the channels your audience uses.
