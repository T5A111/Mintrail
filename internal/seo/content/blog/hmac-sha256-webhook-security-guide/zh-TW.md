---
title: 金流 Webhook 安全實戰：HMAC-SHA256 驗簽、防重放攻擊與冪等發貨（Go / Node.js）
description: 開發者必看收款回調安全清單：如何用常數時間 HMAC-SHA256 驗簽、時間戳防重放視窗與資料庫冪等鎖，杜絕偽造回調與重複發貨。
headline: 金流 Webhook 安全實戰：HMAC-SHA256 驗簽、防重放攻擊與冪等發貨（Go / Node.js）
badge: 安全實戰 · 開發指南
date: 2026-12-13
tags: webhook安全, hmac-sha256, 冪等性, go, nodejs
---

## 為什麼沒驗簽的收款 Webhook 非常危險？

如果你的後端收到 `{"status":"paid"}` 就直接幫用戶開通會員或加值，任何攻擊者只要發一個偽造的 `curl` 請求就能免費白嫖商品。

所有線上環境的收款 Webhook 都必須落實 **3 道防線**：

- **常數時間 HMAC-SHA256 驗簽**：計算 `HMAC_SHA256(timestamp + "." + rawBody, webhookSecret)`，並使用 `subtle.ConstantTimeCompare`（Go）或 `crypto.timingSafeEqual`（Node.js）比對簽名，防止計時攻擊。
- **時間戳防重放（Replay Protection）**：檢查請求頭 `X-Mintrail-Timestamp`，拒絕超過 5 分鐘（300 秒）的過期請求。
- **冪等發貨（Idempotency）**：金流系統在網路抖動時會自動重試回調，務必在資料庫對 `order_id` 設唯一索引，確保同一筆訂單就算收到兩次通知也不會重複加值。

## Go 驗簽範例程式碼

```go
func verifyMintrailWebhook(secret, timestamp, signature string, rawBody []byte) bool {
	ts, err := strconv.ParseInt(timestamp, 10, 64)
	if err != nil || abs(time.Now().Unix()-ts) > 300 {
		return false
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(timestamp + "."))
	mac.Write(rawBody)
	expected := hex.EncodeToString(mac.Sum(nil))
	return subtle.ConstantTimeCompare([]byte(signature), []byte(expected)) == 1
}
```

Mintrail 後台內建「發送測試 Webhook」、投遞紀錄檢視與一鍵重試功能，幾秒就能驗證你的接收端是否安全可靠。
