---
title: MCP 결제 서버 가이드: Claude·Cursor AI 에이전트로 결제 연동과 운영 자동화 (2026)
description: 셀프 호스팅 MCP 서버를 통해 Claude와 Cursor에서 주문 생성, 결제 링크 발급, Webhook 재전송, 매출 요약을 자동화하는 방법을 소개합니다. 개인키 없이 수수료 0% USDC와 일반 결제를 통합하세요.
headline: MCP 결제 서버: AI에게 한마디만 건네면 결제 구축과 운영까지 끝
badge: AI 에이전트 · MCP 가이드
date: 2026-12-21
tags: mcp 결제 서버, ai 에이전트 결제, cursor 결제 연동, claude mcp, 셀프 호스팅 결제
---

## MCP 결제 서버란?

**MCP(Model Context Protocol)**는 Claude Desktop, Cursor 같은 AI 에이전트가 외부 결제 시스템을 직접 제어할 수 있게 해주는 표준 프로토콜입니다. **Mintrail**은 단일 바이너리 안에 **두 개의 내장 MCP 서버**를 제공합니다.

- **초기 구축 전용 MCP (`POST /api/setup/mcp`)**: 새 서버의 초기 설정과 읽기 전용 `xPub` 검증을 AI가 자동 처리하며, 완료 즉시 **영구 잠금**됩니다.
- **운영 전용 MCP (`POST /mcp` 및 `./mintrail mcp`)**: API 키 인증 후 주문 생성, 결제 링크 관리, 수동 입금 확인, Webhook 재전송, USDC 할인율 조정, 매출 요약 등 11개 도구를 제공합니다.

## 60초 만에 Cursor / Claude 연결하기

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

## 핵심 보안 원칙

- 서버와 AI 대화창에 지갑 개인키나 니모닉을 절대 보관하지 않습니다.
- Stripe, PayPal, LINE Pay와 수수료 0% USDC를 한 곳에서 운영하며, 외부 AI 에이전트용 `HTTP 402 (x402)` 소액 결제도 함께 지원합니다.
