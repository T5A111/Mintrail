---
title: Securing Payment Webhooks With HMAC-SHA256, Replay Protection & Idempotency (Go / Node.js)
description: Production checklist for verifying crypto payment webhooks safely: constant-time HMAC-SHA256 comparison, timestamp replay windows, and idempotent order fulfillment.
headline: Securing Payment Webhooks With HMAC-SHA256, Replay Protection & Idempotency (Go / Node.js)
badge: Security · Developer Guide
date: 2026-12-13
tags: webhook security, hmac-sha256, idempotency, go, nodejs
---

## Why Unverified Payment Webhooks Are a Critical Vulnerability

If your backend fulfills orders whenever someone POSTs `{"status":"paid"}` to `/api/webhooks/payment`, any attacker can forge a curl request and claim free credits or licenses.

Every production payment webhook handler must enforce **three non-negotiable checks**:

- **Constant-Time HMAC-SHA256 Verification**: Compute `HMAC_SHA256(timestamp + "." + rawBody, webhookSecret)` and compare using `crypto.timingSafeEqual` (Node.js) or `subtle.ConstantTimeCompare` (Go).
- **Timestamp Replay Window**: Reject requests whose `X-Mintrail-Timestamp` is older than 5 minutes (300 seconds) to prevent replay attacks.
- **Idempotent Fulfillment**: Because webhooks use exponential-backoff retries when networks hiccup, record processed `order_id` values in a unique DB constraint so duplicate deliveries never double-credit a user.

## Reference Implementation (Go)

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

Mintrail ships with a built-in **Test Webhook** button and full delivery log + manual retry table right inside the Admin Console so you can test your handler in seconds.
