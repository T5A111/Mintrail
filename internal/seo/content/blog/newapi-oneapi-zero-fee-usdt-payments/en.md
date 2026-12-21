---
title: Zero-Fee USDC & USDT Payments for AI API Relays (NewAPI / OneAPI) and Digital Storefronts
description: Replace high-fee EPay aggregators in NewAPI, OneAPI, and Dujiaoka with Mintrail's drop-in /epay/{store}/submit.php protocol—0% fees, per-store branding, and zero private keys.
headline: Zero-Fee USDC & USDT Payments for AI API Relays (NewAPI / OneAPI) and Digital Storefronts
badge: Integration · AI API Relays
date: 2026-12-13
tags: newapi, oneapi, epay, usdt, ai api relay
---

## Why AI API Relays Are Moving to Self-Hosted Stablecoin Gateways

Operators running NewAPI, OneAPI, or digital license storefronts frequently struggle with third-party EPay aggregators: 3%–5% fees, sudden settlement freezes, and single-chain limitations.

Mintrail provides a **100% drop-in EPay (`/epay/submit.php` and `/epay/mapi.php`) compatibility layer**—plus Multi-Store support so every storefront gets its own **Logo, Brand Color, Dedicated Endpoint, and Independent Secret Key**.

## Per-Store Dedicated EPay Endpoints

In Mintrail Pro's **Stores** console, creating a store (e.g. `slug: routex`) automatically generates:

- **Dedicated Gateway URL**: `https://pay.yourdomain.com/epay/routex/submit.php`
- **Dedicated Merchant ID (PID)**: `routex`
- **Independent Store Secret**: `mtr_epay_...` (rotatable anytime without affecting other stores)
- **Automatic Checkout Branding**: Buyers redirected from Routex see Routex's exact Logo, Name, and Theme Color on the checkout page.

```text
Gateway URL : https://pay.yourdomain.com/epay/routex/submit.php
Merchant ID : routex
Merchant Key: mtr_epay_xxxxxxxxxxxxxxxx
```

## Multi-Chain Instant Top-Up

Once configured in NewAPI or OneAPI, buyers can top up credits with USDC or USDT across **Base, Arbitrum, Polygon, BSC, TRON TRC-20, and Solana**. The moment onchain confirmation lands, Mintrail sends the MD5-signed `TRADE_SUCCESS` callback and credits the user's balance automatically.
