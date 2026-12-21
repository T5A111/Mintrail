---
title: HTTP 402 (x402) AI Agent 按次微支付实战：零私钥自托管 USDC 收款指南
description: 解析 HTTP 402 (x402) 协议如何让 AI Agent 自动支付 USDC 调用付费 API，以及如何通过自托管 Mintrail 部署零私钥、0% 抽成的 x402 微支付中间件。
headline: HTTP 402 (x402) AI Agent 按次微支付实战：零私钥自托管 USDC 指南
badge: 协议实战 · AI 微支付
date: 2026-12-16
tags: x402, HTTP 402, AI Agent 支付, USDC 微支付, Base USDC, 自托管
---

## 为什么 AI Agent 需要 HTTP 402 (`x402`) 协议？

自主运行的 AI Agent 无法手动填写信用卡或完成短信验证，而传统信用卡 `$0.30 + 2.9%` 的固定手续费也让 `$0.10` 级别的按次 API 计费完全无利可图。

**HTTP 402 (`x402`)** 让后端直接返回标准 `402 Payment Required` 与链上收款参数，使 AI Agent 能够使用 **Base 链 USDC** 自动完成按次微支付。

## Mintrail 内置 x402 中间件工作流程

1. AI Agent 访问受保护接口（如 `GET /api/v1/x402/resource`），未携带 `X-PAYMENT` 请求头。
2. Mintrail 基于只读 `xPub` 派生独立 Base USDC 收款地址，返回 **HTTP `402`** 及 Base64 编码的 `X-PAYMENT-REQUIRED` 头（含 `payTo`、`maxAmountRequired`、`asset` 与 `orderId`）。
3. AI Agent 完成链上转账后，在请求头附带 `X-PAYMENT` 凭证重试。
4. Mintrail 原子校验入账后返回 **HTTP `200 OK`** 与 `X-PAYMENT-RESPONSE` 确认头，解锁接口数据。

```bash
curl -i https://your-mintrail.example/api/v1/x402/resource
```

全程 **0% 平台抽成、服务器零私钥**，非常适合付费 MCP Server、AI 数据接口与按次计费服务。
