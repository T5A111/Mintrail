---
title: 決済 Webhook セキュリティ実践：HMAC-SHA256 署名検証・リプレイ対策・冪等性（Go / Node.js）
description: 本番決済 Webhook を安全に処理するための 3 原則（定数時間 HMAC-SHA256 検証、タイムスタンプ検証、order_id による冪等処理）をコード例付きで解説。
headline: 決済 Webhook セキュリティ実践：HMAC-SHA256 署名検証・リプレイ対策・冪等性（Go / Node.js）
badge: セキュリティ · 開発ガイド
date: 2026-12-13
tags: webhook, hmac-sha256, セキュリティ, go, nodejs
---

## 決済 Webhook で必須の 3 つの防御策

- **定数時間 HMAC-SHA256 検証**：`HMAC_SHA256(timestamp + "." + rawBody, secret)` を計算し、`subtle.ConstantTimeCompare` や `crypto.timingSafeEqual` で検証します。
- **リプレイ攻撃対策**：`X-Mintrail-Timestamp` が 300 秒以上古いリクエストを拒否します。
- **冪等な納品処理**：ネットワーク再送時に二重付与が起きないよう、`order_id` を一意制約で管理します。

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
