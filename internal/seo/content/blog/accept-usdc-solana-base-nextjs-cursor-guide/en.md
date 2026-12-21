---
title: Add USDC & Local Payments to Next.js in 3 Minutes with Cursor AI (2026)
description: Vibe-coding a Next.js SaaS with Cursor, Claude Code, or Antigravity? Learn how to wire up self-hosted 0%-fee USDC, Stripe, and local wallets with one prompt using Mintrail's /llms.txt and MCP server.
headline: Add USDC & Multi-Channel Payments to Next.js in 3 Minutes with Cursor AI
badge: Vibe Coding · Next.js + Cursor
date: 2026-12-21
tags: cursor ai payment integration, nextjs usdc payment, vibe coding payment gateway, llms.txt payments, self-hosted checkout nextjs
---

## Why Traditional Payment Docs Break Vibe-Coding Workflows

When you build a Next.js App Router app with **Cursor**, **Claude Code**, or **Antigravity**, pasting scattered snippets from massive payment portals often leads to hallucinated SDK versions, broken raw-body webhook verification, and mismatched API keys.

**Mintrail** is built AI-first: every self-hosted instance automatically serves `/llms.txt` (a clean machine-readable API & security spec) plus a built-in **MCP server** (`POST /mcp`).

## Step 1: Start Mintrail on Your Server

```bash
git clone https://github.com/T5A111/Mintrail.git && cd Mintrail && docker compose up -d
```

Complete the 1-minute Setup Wizard at `https://pay.yourdomain.com`, then copy your API Key and Webhook Secret into `.env.local` in your Next.js project:

```env
MINTRAIL_BASE_URL=https://pay.yourdomain.com
MINTRAIL_API_KEY=mtr_live_...
MINTRAIL_WEBHOOK_SECRET=whsec_...
```

## Step 2: Paste One Prompt Into Cursor or Claude

Paste this exact prompt into your AI editor:

```text
Integrate Mintrail payments into this Next.js App Router project.
Read the exact API and HMAC-SHA256 webhook spec at:
https://pay.yourdomain.com/llms.txt

Create:
1. POST /api/checkout that calls POST ${MINTRAIL_BASE_URL}/api/v1/orders with external_id and amount_usd, returning checkout_url.
2. POST /api/webhook/mintrail that reads req.text() raw body, verifies X-Mintrail-Signature using crypto.timingSafeEqual, and unlocks the user's plan on event "checkout.completed".
3. A checkout button on our pricing page that redirects to checkout_url.
```

## Step 3: Verify Webhook Delivery Without Guessing

In Mintrail Admin → Orders, click any test order to inspect the exact HTTP status code and response body returned by your Next.js webhook route, and click **Retry** if you fixed a bug. You can also connect Mintrail's MCP server so Cursor itself can inspect failed webhook deliveries and replay them for you.
