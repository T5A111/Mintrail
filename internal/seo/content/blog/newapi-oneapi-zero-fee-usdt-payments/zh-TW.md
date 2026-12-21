---
title: 自建 AI 中轉站（NewAPI / OneAPI）零抽成收款方案：專屬分店易支付與零私鑰對接
description: 用 Mintrail 取代高抽成與易凍卡的第三方易支付：支援 NewAPI / OneAPI / 獨角數卡 3 分鐘無縫對接、多分店獨立 Logo 主題色、獨立密鑰與 6 條鏈自動到帳。
headline: 自建 AI 中轉站（NewAPI / OneAPI）零抽成收款方案：專屬分店易支付與零私鑰對接
badge: 整合實戰 · AI 中轉站
date: 2026-12-13
tags: newapi, oneapi, 易支付, ai中轉站, usdt收款
---

## AI 中轉站與發卡網的收款痛點

經營 NewAPI、OneAPI 中轉站或獨角數卡的站長，最頭痛的就是第三方易支付平台：動輒抽 3%～5%、隨時風控停結、甚至資金被凍結。

Mintrail 內建 **100% 相容彩虹易支付（`/epay/submit.php` 與 `/epay/mapi.php`）** 協議，而且支援**多店舖獨立品牌與獨立密鑰**——同一台 17MB Mintrail 就能同時服務你的多個中轉站與發卡網，全程 0% 抽成！

## 分店專屬易支付接口與獨立品牌換裝

在 Mintrail 後台「店舖管理」新增一個分店（例如代碼 `routex`），設定好專屬 **Logo、店名與主題色**，系統會自動產生：

- **專屬易支付接口**：`https://pay.yourdomain.com/epay/routex/submit.php`
- **商戶號（PID）**：`routex`
- **獨立商戶密鑰（Key）**：`mtr_epay_...`（外洩可單獨重置，不影響其他網站）
- **自動套用分店品牌**：從中轉站跳過來儲值的用戶，結帳頁會直接顯示你中轉站的 Logo 與品牌色，體驗完全無縫。

```text
支付接口地址：https://pay.yourdomain.com/epay/routex/submit.php
商戶 ID (PID)：routex
商戶密鑰 (Key)：mtr_epay_xxxxxxxxxxxxxxxx
```

## 6 條鏈秒級自動入帳加值

設定完成後，用戶儲值時可自由選擇 **Base、Arbitrum、Polygon、BSC、TRON TRC-20 或 Solana** 支付 USDC / USDT，鏈上確認後 Mintrail 會自動發送 MD5 簽名的 `TRADE_SUCCESS` 回調，系統秒級自動幫用戶入帳額度。
