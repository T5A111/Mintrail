---
title: MCP Payment Server for AI Agents: Accept Payments via Claude & Cursor (2026)
description: How to connect Claude, Cursor, or any AI agent to a self-hosted MCP payment server to create orders, issue payment links, verify revenue, and accept 0%-fee USDC or fiat without Stripe.
headline: MCP Payment Server: Let Claude, Cursor & AI Agents Run Your Checkout
badge: AI Agents · MCP Guide
date: 2026-12-21
tags: mcp payment server, ai agent payment gateway, claude mcp payments, cursor payment integration, self-hosted mcp
---

## What Is an MCP Payment Server?

An **MCP (Model Context Protocol) Payment Server** lets AI coding assistants and autonomous agents—such as Claude Desktop, Cursor, Windsurf, or Antigravity—directly operate your payment backend through standardized tools instead of brittle hand-written glue code.

**Mintrail** ships with **two built-in MCP servers** compiled into its single Go binary:

- **Zero-Touch Setup MCP (`POST /api/setup/mcp`)**: Allows an AI agent to inspect a fresh server, validate your read-only `xPub` key, complete initial store setup, and generate a deployment checklist. Once setup finishes, the endpoint **permanently locks itself**.
- **Production Operations MCP (`POST /mcp` & `./mintrail mcp`)**: Authenticated via Bearer API key, exposing 11 operational tools so your AI can create orders, manage payment links, retry failed webhooks, adjust USDC checkout discounts, and pull revenue summaries.

## Why Self-Host an MCP Payment Server?

Hosted payment MCPs still route your money through a third-party platform that takes 2.9%–5% per transaction and can freeze payouts. With Mintrail:

- **Zero Private Keys on the Server**: Every USDC/USDT order derives a fresh address from your read-only `xPub` or uses your direct wallet address. Neither the server nor the AI agent can ever withdraw funds.
- **Multi-Channel Behind One Toolset**: Enable Stripe, PayPal, LINE Pay, ECPay, NewebPay, WeChat Pay, or Alipay alongside 0%-fee USDC, and let the AI manage orders uniformly.
- **One-Sentence Integration**: Instead of reading 40 pages of API docs, paste your `/llms.txt` URL or MCP config into your AI editor and let it wire up checkout and HMAC webhook verification automatically.

## Connect Claude Desktop or Cursor in 60 Seconds

Add Mintrail's remote HTTP MCP endpoint to your `mcp.json` or Claude Desktop configuration:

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

If you prefer local stdio mode on the same machine, run `./mintrail mcp` directly.

## The 11 Built-In Operations Tools

Once connected, you can talk to your payment system in plain language:

- **Order Management**: `create_order`, `get_order`, `list_orders`, `mark_order_paid` (useful when a buyer underpays exchange withdrawal fees).
- **Payment Links**: `create_payment_link`, `list_payment_links`, `toggle_payment_link` for instant no-code product checkout URLs.
- **Webhook Reliability**: `list_webhook_deliveries` and `retry_webhook` to diagnose and replay failed callbacks without opening a database.
- **Conversion & Analytics**: `update_usdc_discount` (for example, set a 5% USDC discount to save credit card fees) and `get_revenue_summary` for today, 7-day, 30-day, and all-time totals.

## Security Best Practices for AI Payment Automation

- **Never put wallet private keys or seed phrases in AI prompts or `.env` files.** Mintrail only needs a public receiving address or read-only `xPub`.
- **Rotate API keys periodically** in Admin → Integration if you switch AI tools or share a workspace.
- **Combine MCP with HTTP 402 (`x402`)** if you want external AI agents to pay per API call in Base USDC automatically.
