---
title: Dujiaoka, V2Board & WordPress EPay USDT Setup (Zero Private Keys, 2026)
description: How to connect Dujiaoka, V2Board, NewAPI, OneAPI, or WordPress WooCommerce to 0%-fee USDC/USDT payments in 3 minutes using Mintrail's drop-in EPay compatible gateway.
headline: Dujiaoka, V2Board & WordPress EPay USDT Setup in 3 Minutes
badge: Tutorial · EPay Integration
date: 2026-12-21
tags: dujiaoka usdt payment, v2board epay usdt, wordpress epay crypto, self-hosted epay gateway, usdt trc20 base
---

## Why Use an EPay-Compatible Self-Hosted Gateway?

Thousands of self-hosted digital stores run on **Dujiaoka**, **V2Board**, **NewAPI / OneAPI**, **WHMCS**, or **WordPress** with built-in **EPay (`submit.php` / `mapi.php`)** support. Traditional EPay aggregators charge 3%–8% commission and frequently disappear with merchant balances.

**Mintrail** implements the standard EPay protocol natively—allowing you to replace third-party aggregators with your own self-hosted USDC / USDT gateway with **zero code changes** and **0% platform fees**.

## Three Fields to Connect Any EPay Store

In your store's EPay payment settings, enter these three values from Mintrail Admin → Integration:

```text
Gateway URL : https://pay.yourdomain.com/epay/submit.php
Merchant ID : mintrail
Merchant Key: <Your Webhook Secret from Mintrail Admin>
```

Mintrail automatically signs callbacks with MD5 per the EPay spec and verifies on-chain USDC/USDT settlement across Base, Arbitrum, Polygon, BSC, TRON (TRC-20), and Solana.

## Running Multiple Stores? Use Per-Store EPay Endpoints

If you operate several independent shops (for example, an AI relay site and a software license store), Mintrail Pro lets each store have its own isolated EPay endpoint, logo, brand color, and webhook routing:

```text
Store A: https://pay.yourdomain.com/epay/store-a/submit.php
Store B: https://pay.yourdomain.com/epay/store-b/submit.php
```

## Key Advantages Over Legacy EPUSDT

- **Zero Private Keys**: Uses your static receiving address or read-only `xPub` (with browser-local sweep).
- **6 Networks Instead of 1**: Accept cheap Base USDC, Solana USDC, Polygon, Arbitrum, BSC, and TRON TRC-20 USDT on one screen.
- **No Separate MySQL or Redis**: Everything runs inside one lightweight Go binary with embedded SQLite.
- **Zero-Discount Guard**: EPay orders automatically stay at exact invoiced amounts so your store's callback amount check always matches.
