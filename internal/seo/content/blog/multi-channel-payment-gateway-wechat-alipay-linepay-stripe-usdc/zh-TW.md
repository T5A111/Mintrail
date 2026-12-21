---
title: 自託管多通道收銀台：一個 17MB 執行檔整合微信支付、支付寶、LINE Pay、綠界、Stripe 與 USDC
description: 完整解析如何用單一 17MB Go + SQLite 自架收銀台 Mintrail，一次整合微信支付 API v3、支付寶 RSA2、LINE Pay、綠界、藍新、Stripe、PayPal 與零私鑰 USDC，並輸出統一 HMAC-SHA256 Webhook。
headline: 自託管多通道收銀台：一次整合微信支付、支付寶、LINE Pay、Stripe 與 USDC
badge: 架構指南 · 多通道收銀
date: 2026-12-16
tags: 多通道收銀台, 微信支付, 支付寶, LINE Pay, 綠界, Stripe, USDC, 自託管金流
---

## 為什麼要用統一自託管收銀台取代 9 套金流 SDK？

做全球化 SaaS、數位商品或 AI API 服務時，不同地區買家的付款習慣完全不同：台灣買家習慣 **LINE Pay、綠界／藍新刷卡**，大陸用戶習慣掃 **微信支付、支付寶**，歐美買家刷 **Stripe / Apple Pay / PayPal**，跨境與開發者客群則愛用 **USDC**。

如果每個專案都自己對接 9 家金流，後端就得維護各種截然不同的簽章演算法（RSA2、HMAC-SHA256、AES-256-GCM、AES-256-CBC）、回調格式與重複通知防呆。

**Mintrail** 將 9 大主流法幣直連通道與零私鑰穩定幣收款打包進**單一 17MB Go + SQLite 執行檔**，你的業務網站只需對接**一套 API 與一個統一的 `checkout.completed` Webhook**。

## 支援的支付通道與地區智慧推薦

Mintrail 僅在結帳頁顯示你在後台**實際啟用**的通道，並依買家語系與地區自動排序：

- **台灣地區**：LINE Pay 官方直連 API v3（自動請款 Confirm）、綠界 ECPay、藍新 NewebPay（美元訂單自動即時換算新台幣整數）。
- **中國大陸**：微信支付 API v3 Native（結帳頁內直接渲染掃碼 QR Code）、支付寶 RSA2（當面付／網頁支付），並原生相容 `/epay/submit.php` 易支付協議。
- **國際通道**：Stripe（信用卡／Apple Pay）、Polar.sh、Creem、PayPal Orders v2。
- **零手續費穩定幣**：Base、Arbitrum、Polygon、BSC、TRON、Solana 原生 USDC / USDT 直收。

## 三大安全設計底線

1. **伺服器零錢包私鑰**：所有鏈上地址皆由唯讀 `xPub` 公鑰衍生，資金直入商家自己的錢包，主機遭入侵也無法轉走資產。
2. **第三方金鑰 AES-256-GCM 加密保存**：所有微信私鑰、支付寶密鑰、LINE Pay Secret、綠界 HashKey 皆於寫入資料庫前以 `MINTRAIL_MASTER_KEY` 加密，後台讀取一律隱藏遮罩。
3. **資料庫交易鎖冪等保證**：同一筆訂單即使上游重複發送多次回調，只會觸發一次 `paid` 狀態轉換與業務通知。

## 統一的 `checkout.completed` 回調格式

無論買家最後透過哪種通道結帳，你的業務後端只要驗證同一把 HMAC-SHA256 密鑰，並透過 `payment_method` 區分來源即可：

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

透過 `docker compose up -d` 兩分鐘即可自架上線，開源核心 0% 平台抽成。
