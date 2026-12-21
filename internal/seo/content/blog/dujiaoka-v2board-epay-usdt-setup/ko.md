---
title: Dujiaoka·V2Board·WordPress EPay 호환 USDT / USDC 결제 3분 연동 가이드 (2026)
description: 코드 수정 없이 EPay 호환 스토어에 수수료 0% 셀프 호스팅 USDC / USDT 결제(Mintrail)를 연결하는 방법을 안내합니다.
headline: EPay 호환 스토어에 코드 수정 없이 3분 만에 USDT / USDC 결제 연동하기
badge: 튜토리얼 · EPay 연동
date: 2026-12-21
tags: epay usdt, dujiaoka usdt, wordpress epay, 셀프 호스팅 결제, usdc 결제
---

## 3개 항목 입력만으로 바로 연동

EPay(`submit.php`)를 지원하는 스토어 설정 화면에 Mintrail 정보를 입력하면 코드 수정 없이 수수료 0%·개인키 제로 USDC / USDT 결제를 받을 수 있습니다.

```text
Gateway URL : https://pay.yourdomain.com/epay/submit.php
Merchant ID : mintrail
Merchant Key: <Mintrail 관리자 화면의 Webhook Secret>
```

## 기존 EPUSDT 대비 장점

- Base, Arbitrum, Polygon, BSC, TRON, Solana 6개 네트워크 통합 지원.
- 별도의 MySQL이나 Redis 없이 단일 파일 + SQLite로 가볍게 구동.
- Pro 멀티 스토어 사용 시 상점별 `/epay/{store}/submit.php` 독립 운영 가능.
