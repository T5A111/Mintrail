---
title: AI API 릴레이(NewAPI / OneAPI)를 위한 수수료 0% USDC·USDT 자동 충전 결제 연동 가이드
description: NewAPI·OneAPI에 3분 만에 바로 연결되는 Mintrail의 EPay 호환 엔드포인트(/epay/{store}/submit.php)와 멀티스토어 독립 브랜딩·전용 키 설정 방법.
headline: AI API 릴레이(NewAPI / OneAPI)를 위한 수수료 0% USDC·USDT 자동 충전 결제 연동 가이드
badge: 연동 가이드 · AI API 릴레이
date: 2026-12-13
tags: newapi, oneapi, epay, usdt, 스테이블코인
---

## 높은 수수료와 계정 정지 없는 자체 결제 파이프라인

NewAPI나 OneAPI 같은 AI API 중계 서비스를 운영할 때 서드파티 결제 대행사는 3%~5%의 높은 수수료와 예기치 않은 정산 보류 위험이 있습니다.

Mintrail은 **`/epay/{store}/submit.php`** 및 **`/epay/{store}/mapi.php`** 표준을 기본 내장하며, 스토어별로 **독립 로고·브랜드 색상·전용 시크릿 키**를 제공합니다.

```text
Gateway URL : https://pay.yourdomain.com/epay/routex/submit.php
Merchant ID : routex
Merchant Key: mtr_epay_xxxxxxxxxxxxxxxx
```

Base·Arbitrum·Polygon·BSC·TRON·Solana 네트워크에서 입금이 확인되면 즉시 MD5 서명된 `TRADE_SUCCESS` 콜백이 전송되어 사용자 크레딧이 자동 충전됩니다.
