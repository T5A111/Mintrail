---
title: 支付 Webhook 安全实战：HMAC-SHA256 验签、防重放攻击与幂等发货（Go / Node.js）
description: 开发者必看收款回调安全清单：如何用常数时间 HMAC-SHA256 验签、时间戳防重放窗口与数据库幂等锁，杜绝伪造回调与重复发货。
headline: 支付 Webhook 安全实战：HMAC-SHA256 验签、防重放攻击与幂等发货（Go / Node.js）
badge: 安全实战 · 开发指南
date: 2026-12-13
tags: webhook安全, hmac-sha256, 幂等性, go, nodejs
---

## 为什么不验签的收款 Webhook 非常危险？

如果你的后端收到 `{"status":"paid"}` 就直接给用户开通会员或充值，任何攻击者只要发一个伪造的 `curl` 请求就能免费白嫖商品。

所有生产环境的收款 Webhook 都必须落实 **3 道防线**：

- **常数时间 HMAC-SHA256 验签**：计算 `HMAC_SHA256(timestamp + "." + rawBody, webhookSecret)`，并使用 `subtle.ConstantTimeCompare`（Go）或 `crypto.timingSafeEqual`（Node.js）比对签名。
- **时间戳防重放**：检查请求头 `X-Mintrail-Timestamp`，拒绝超过 5 分钟（300 秒）的过期请求。
- **幂等发货**：支付网关在网络抖动时会自动指数退避重试，务必在数据库对 `order_id` 设唯一约束，确保同一笔订单不会重复入账。

## Go 验签示例代码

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

Mintrail 后台内置「发送测试 Webhook」、投递日志与一键重试功能，几秒就能验证你的接收端是否安全可靠。
