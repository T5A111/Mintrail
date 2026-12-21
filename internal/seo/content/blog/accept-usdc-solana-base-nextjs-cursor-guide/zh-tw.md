---
title: 用 Cursor AI 在 3 分鐘內幫 Next.js 接上 USDC 與本地金流（Vibe Coding 實戰）
description: 正在用 Cursor、Claude Code 或 Antigravity 開發 Next.js 網站嗎？教你透過 Mintrail 內建的 /llms.txt 與 MCP Server，一句話完成下單 API 與 Webhook 驗簽。
headline: 用 Cursor AI 在 3 分鐘內幫 Next.js 接上 USDC 與多通道收款
badge: Vibe Coding · Next.js 教學
date: 2026-12-21
tags: cursor 串接金流, nextjs usdc 收款, vibe coding 金流, llms.txt 串接, 自架收款
---

## 為什麼用 AI 寫程式串傳統金流總是踩坑？

用 **Cursor**、**Claude Code** 或 **Antigravity** 開發 Next.js 時，傳統金流文件動輒上百頁、SDK 版本頻繁變動，AI 很容易寫出過時的語法或漏掉 Webhook 原始 Body 驗簽。

**Mintrail** 原生為 AI 協作設計：每一台自架實例都會自動提供結構化的 `/llms.txt` 規格文件與內建 **MCP Server**，讓 AI 一次寫對。

## 步驟一：啟動 Mintrail 並設定 `.env.local`

```bash
git clone https://github.com/T5A111/Mintrail.git && cd Mintrail && docker compose up -d
```

完成 1 分鐘設定後，在 Next.js 專案的 `.env.local` 放入三行環境變數：

```env
MINTRAIL_BASE_URL=https://pay.yourdomain.com
MINTRAIL_API_KEY=mtr_live_...
MINTRAIL_WEBHOOK_SECRET=whsec_...
```

## 步驟二：把這一段話直接貼給 Cursor / Claude

```text
請幫我把 Mintrail 收款接進這個 Next.js App Router 專案。
完整 API 與 HMAC-SHA256 簽章規格請直接讀取：
https://pay.yourdomain.com/llms.txt

請實作：
1. POST /api/checkout：呼叫 POST ${MINTRAIL_BASE_URL}/api/v1/orders 建立訂單並回傳 checkout_url。
2. POST /api/webhook/mintrail：使用 req.text() 讀取原始 body，以 crypto.timingSafeEqual 驗證 X-Mintrail-Signature，收到 checkout.completed 事件時為對應使用者開通權限。
3. 在定價頁加上購買按鈕導向 checkout_url。
```

## 步驟三：直接在後台看通知紀錄與一鍵重試

開發測試時，打開 Mintrail 後台點進任意訂單，就能直接看到 Next.js 回傳的 HTTP 狀態碼與錯誤內容，修好程式碼後按一下「重試發送」即可驗收；如果同時接上 MCP，甚至可以直接叫 Cursor 幫你查錯與重試。
