---
title: HTTP 402 (x402) AI Agent 按次微支付實戰：零私鑰自託管 USDC 收款指南
description: 深入解析 HTTP 402 (x402) 協議如何讓 AI Agent 自動付 USDC 呼叫 API，以及如何透過自託管 Mintrail 實作零私鑰、0% 平台抽成的按次微支付端點。
headline: HTTP 402 (x402) AI Agent 按次微支付實戰：零私鑰自託管 USDC 指南
badge: 協議實戰 · AI 微支付
date: 2026-12-16
tags: x402, HTTP 402, AI Agent 支付, USDC 微支付, Base USDC, 自託管
---

## 為什麼 AI Agent 需要 HTTP 402 (`x402`) 而不是信用卡？

AI Agent 無法幫人類填寫信用卡卡號、收簡訊 OTP 驗證碼，也不適合為了單次 `$0.10` 的 API 查詢去付 Stripe 固定的 `$0.30 + 2.9%` 手續費。

**HTTP 402 (`x402`)** 協議讓伺服器在收到未付款的 API 請求時，直接回傳標準 `402 Payment Required` 與鏈上收款資訊，讓 AI Agent 用 **Base USDC** 毫秒級完成按次微支付。

## Mintrail 內建 x402 中介層的運作流程

1. AI Agent 呼叫受保護端點（例如 `GET /api/v1/x402/resource`），未帶 `X-PAYMENT` 標頭。
2. Mintrail 透過你的唯讀 `xPub` 即時衍生一組專屬 Base USDC 收款地址，並回傳 **HTTP `402`** 與 Base64 編碼的 `X-PAYMENT-REQUIRED`（包含 `network: "base"`、`asset` USDC 合約、`payTo`、`maxAmountRequired` 與 `orderId`）。
3. AI Agent 在 Base 鏈上轉入對應 USDC（約 2 秒確認、Gas 不到 `$0.005`），接著帶上 `X-PAYMENT` 標頭重送請求。
4. Mintrail 驗證該筆訂單已入帳後，回傳 **HTTP `200 OK`** 與 `X-PAYMENT-RESPONSE` 確認標頭，放行 API 資源。

## 實測指令

```bash
# 1. 未付款請求 -> 回傳 HTTP 402 與 X-PAYMENT-REQUIRED
curl -i https://your-mintrail.example/api/v1/x402/resource

# 2. 鏈上付款完成後帶上 X-PAYMENT -> 回傳 HTTP 200 OK
curl -i https://your-mintrail.example/api/v1/x402/resource \
  -H "X-PAYMENT: <base64_json_proof>"
```

## 最適合使用 x402 的場景

- **按次計費的 AI API 與資料接口**：單次 `$0.05～$0.50` 的微支付不再被信用卡固定手續費吃光。
- **付費 MCP Server 與自動化工具**：讓外部 AI Agent 無須註冊帳號就能即付即用。
- **零託管、零抽成**：所有款項直達你自己的錢包，伺服器不存任何私鑰。
