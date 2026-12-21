---
title: HTTP 402 (x402) AI 에이전트 USDC 소액 결제 실전 가이드 (셀프 호스팅)
description: 서버 개인키와 플랫폼 수수료 없이 셀프 호스팅 Mintrail의 내장 x402 미들웨어로 AI 에이전트용 API 호출당 USDC 결제를 구현하는 방법을 알아봅니다.
headline: HTTP 402 (x402) AI 에이전트 USDC 소액 결제 실전 가이드
badge: 프로토콜 · AI 결제
date: 2026-12-16
tags: x402, HTTP 402, AI 에이전트 결제, USDC 소액 결제, Base USDC, 셀프 호스팅
---

## AI 에이전트에게 HTTP 402 (`x402`)가 필요한 이유

자율 AI 에이전트는 신용카드 결제창을 조작하거나 SMS 인증을 통과할 수 없으며, `$0.10` 수준의 API 호출마다 카드 고정 수수료를 부담할 수도 없습니다.

**Mintrail**은 내장 **HTTP 402 (`x402`)** 미들웨어를 통해 서버 개인키 없이도 Base 네트워크 USDC 기반의 호출당 결제를 즉시 활성화합니다.

## 동작 방식

1. AI 에이전트가 `X-PAYMENT` 헤더 없이 보호된 엔드포인트(`GET /api/v1/x402/resource`)를 호출하면, Mintrail은 `xPub` 파생 주소가 포함된 **HTTP `402 Payment Required`** 및 `X-PAYMENT-REQUIRED` 헤더를 반환합니다.
2. 에이전트가 Base USDC를 정산한 뒤 `X-PAYMENT` 증명을 헤더에 담아 재요청하면, Mintrail이 입금을 확인하고 `X-PAYMENT-RESPONSE`와 함께 **HTTP `200 OK`**를 반환합니다.

유료 MCP 서버, 데이터 피드, 종량제 AI API를 수수료 0%로 수익화할 수 있습니다.
