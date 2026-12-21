---
title: 獨角數卡、V2Board 與 WordPress 易支付 USDT 免寫程式 3 分鐘串接教學（2026）
description: 完整教學如何用開源零私鑰的 Mintrail 易支付相容介面，3 分鐘替獨角數卡、V2Board、NewAPI、OneAPI 與 WordPress 接上 0% 抽成 USDC / USDT 收款，並支援多店舖獨立接口。
headline: 獨角數卡、V2Board 與 WordPress 易支付 USDT 收款：3 分鐘免改程式上線
badge: 實戰教學 · 易支付對接
date: 2026-12-21
tags: 獨角數卡 usdt 收款, v2board 易支付, wordpress 易支付, epusdt 替代, 多店舖易支付
---

## 為什麼要自己架設易支付相容收銀台？

許多自建發卡網（獨角數卡）、面板（V2Board）、AI 中轉站（NewAPI / OneAPI）與 WordPress 商店都原生內建**易支付（EPay）**接口。但坊間第三方易支付通道往往抽成 3%～8%，還常遇到跑路、壓款或被檢舉停擺。

**Mintrail** 原生相容標準易支付協議（`submit.php` / `mapi.php`），讓你完全不用改網站程式碼，只要換掉三個設定欄，就能直接用自己主機收 **0% 抽成、直達個人錢包**的 USDC 與 USDT。

## 3 個欄位直接完成對接

打開你商店後台的「易支付」設定，照填 Mintrail 後台「串接整合」提供的三組資訊：

```text
閘道網址（API URL）：https://pay.yourdomain.com/epay/submit.php
商戶編號（PID）    ：mintrail
商戶密鑰（KEY）    ：<Mintrail 後台的 Webhook Secret>
```

買家下單後會跳轉到 Mintrail 結帳頁，自由選擇 Base、Arbitrum、Polygon、BSC、TRON (TRC-20) 或 Solana 付款；鏈上確認入帳後，Mintrail 會自動發送標準 MD5 簽章通知回你的網站自動發貨。

## 同時經營多個網站？使用多店舖專屬易支付接口

如果你手上有不只一個站點（例如一個 AI 中轉站、一個軟體發卡站），Mintrail Pro 支援為每個店舖設定獨立的 Logo、店名、主題色與專屬易支付網址：

```text
店舖 A：https://pay.yourdomain.com/epay/shop-a/submit.php
店舖 B：https://pay.yourdomain.com/epay/shop-b/submit.php
```

## 相比傳統 EPUSDT 的核心升級

- **免裝 MySQL 與 Redis：** 單一 Go 程式內建 SQLite，512MB 小主機兩分鐘部署完成。
- **支援 6 大公鏈：** 不只 TRON TRC-20，連手續費不到 1 美分的 Base / Solana / Polygon USDC 都能一次收齊。
- **內建本機一鍵歸集：** 使用 `xPub` 獨立地址模式時，助記詞只在你自己瀏覽器本機簽署，絕不上傳伺服器。
- **易支付金額保護：** 走易支付的訂單自動鎖定原價，避免與 USDC 折扣衝突導致上游發卡網驗金額失敗。
