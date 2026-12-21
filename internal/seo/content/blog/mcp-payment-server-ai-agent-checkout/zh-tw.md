---
title: MCP 金流伺服器實戰：讓 Claude、Cursor 與 AI Agent 一句話接管網站收款（2026）
description: 完整介紹如何透過自架 MCP Server 讓 Claude、Cursor 或任何 AI 助手自動完成收款系統建站、開單、管理收款連結、重試 Webhook 與查詢營收，全程零私鑰且支援 0% 手續費 USDC 與本地金流。
headline: MCP 金流伺服器：準備好主機，跟 AI 說一句話就能搞定網站收款
badge: AI 自動化 · MCP 指南
date: 2026-12-21
tags: mcp 金流伺服器, ai agent 收款, cursor 串接金流, claude mcp, 自架收款系統
---

## 什麼是 MCP 金流伺服器？

**MCP（Model Context Protocol）** 是讓 Claude、Cursor、Windsurf、Antigravity 等 AI 助手直接操作外部軟體的標準協定。過去串接金流，開發者必須自己翻幾十頁 API 文件、寫下單程式、調試 Webhook 簽章；有了 **MCP 金流伺服器**，你只需要跟 AI 說一句話，AI 就能直接呼叫工具完成建站、開單與查帳。

**Mintrail** 原生內建**雙 MCP Server**，全部打包在單一執行檔中，不需額外安裝外掛：

- **首次建站專用 MCP（`POST /api/setup/mcp`）：** 全新主機啟動後，AI 可直接查詢狀態、驗證你的只讀 `xPub` 公鑰並完成初始設定；建站完成瞬間，該端點會**永久自動上鎖**。
- **日常營運專用 MCP（`POST /mcp` 與 `./mintrail mcp`）：** 透過 API Key 驗證，提供 11 個標準化營運工具，讓 AI 協助建立訂單、管理收款連結、補單、重試通知與統計營收。

## 為什麼要自架 MCP 金流，而不是接託管平台？

許多託管金流雖然也有 API，但資金仍先經過平台抽成 2.9%～5%，且有延遲撥款或無預警凍結風險。使用自架 Mintrail 的優勢在於：

- **伺服器與 AI 永遠碰不到你的錢：** 系統只存放收款地址或只讀 `xPub`，私鑰永遠留在你自己的錢包，AI 只能查帳與開單，完全無法轉走資金。
- **一個介面管理多通道：** 不管你要收零手續費 USDC/USDT，或是 LINE Pay、綠界、藍新、微信、支付寶、Stripe，AI 都能透過同一套工具管理。
- **換任何 AI 工具都能無縫接手：** 設定與規格都存在你自己的伺服器中，換用 Cursor、Claude 或其他 Agent 只要填入網址與 API Key 就能立刻接手。

## 60 秒接入 Cursor / Claude Desktop

在你的 AI 編輯器 MCP 設定檔中加入以下設定即可開始使用：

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

如果 AI 與 Mintrail 跑在同一台機器，也能直接使用本機 Stdio 模式 `./mintrail mcp`。

## 內建 11 個 AI 營運工具能做什麼？

- **訂單操作：** `create_order`、`get_order`、`list_orders`、`mark_order_paid`（買家提幣少付手續費時可直接叫 AI 手動補單）。
- **收款連結：** `create_payment_link`、`list_payment_links`、`toggle_payment_link`，一句話幫新商品生成收款頁。
- **通知排錯：** `list_webhook_deliveries`、`retry_webhook`，網站漏收通知時叫 AI 直接查失敗原因並一鍵重送。
- **轉換優化與報表：** `update_usdc_discount`（隨時調整 USDC 專屬折扣把刷卡手續費省下來）與 `get_revenue_summary`（查詢今日、近 7 日、30 日與累計營收）。

## 實務安全建議

- **絕對不要把錢包助記詞或私鑰貼進 AI 對話或伺服器設定中。**
- 建議在 Mintrail 後台開啟 Google Authenticator 兩步驟驗證（2FA），並定期輪換 API Key。
- 若想讓外部 AI Agent 按次付費呼叫你的 API，可搭配 Mintrail 內建的 `HTTP 402 (x402)` 中介層收取 Base USDC 微支付。
