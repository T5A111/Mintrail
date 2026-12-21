---
title: 결제 웹훅 보안 실전: HMAC-SHA256 서명 검증·리플레이 방지·멱등성 처리 (Go / Node.js)
description: 프로덕션 결제 웹훅을 안전하게 검증하는 3가지 핵심 원칙(상수 시간 HMAC-SHA256 비교, 타임스탬프 윈도우, order_id 멱등성)과 Go 코드 예제.
headline: 결제 웹훅 보안 실전: HMAC-SHA256 서명 검증·리플레이 방지·멱등성 처리 (Go / Node.js)
badge: 보안 · 개발자 가이드
date: 2026-12-13
tags: webhook보안, hmac-sha256, 멱등성, go, nodejs
---

## 결제 웹훅 핸들러가 반드시 지켜야 할 3가지 원칙

- **상수 시간 HMAC-SHA256 검증**: `HMAC_SHA256(timestamp + "." + rawBody, secret)`을 계산한 뒤 `subtle.ConstantTimeCompare` 또는 `crypto.timingSafeEqual`로 비교합니다.
- **리플레이 공격 방지**: `X-Mintrail-Timestamp`가 300초(5분)를 초과한 요청은 거부합니다.
- **멱등성 보장**: 네트워크 재시도로 동일 웹훅이 중복 도착해도 이중 지급되지 않도록 `order_id` 유니크 제약을 둡니다.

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
