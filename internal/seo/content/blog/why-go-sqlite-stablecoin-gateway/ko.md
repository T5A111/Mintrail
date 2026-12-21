---
title: Go + SQLite로 17MB 단일 바이너리 무-프라이빗키 스테이블코인 결제 게이트웨이를 만든 이유
description: Mintrail 아키텍처 심층 분석: 순수 Go 단일 바이너리, SQLite WAL, BIP-32 xPub 주소 파생, math/big.Int 정밀 회계 및 SSE 실시간 결제 알림 설계기.
headline: Go + SQLite로 17MB 단일 바이너리 무-프라이빗키 스테이블코인 결제 게이트웨이를 만든 이유
badge: 엔지니어링 · 아키텍처
date: 2026-12-13
tags: go, sqlite, 스테이블코인, 셀프호스팅, xpub
---

## 기존 결제 스택의 한계

인디 개발자나 글로벌 SaaS 팀에게 결제는 늘 가장 큰 장벽입니다. Stripe는 2.9%~5% 수수료와 지역/법인 제한, 계정 정지 리스크가 존재하며, 기존 셀프호스팅 암호화폐 게이트웨이는 PostgreSQL과 Redis, 풀 노드까지 요구해 운영 부담이 큽니다.

그래서 **17MB 단일 실행 파일** 하나로 1C1G 저사양 VPS에서 돌아가고, **수수료 0%**, 그리고 **서버에 프라이빗 키를 단 하나도 저장하지 않는** Mintrail을 만들었습니다.

## 1. BIP-32 xPub 기반 제로-프라이빗키 보안

결제 서버를 직접 운영할 때 가장 걱정되는 것은 서버 해킹입니다. Mintrail은 읽기 전용 확장 공개키(`xPub`)만 서버에 저장하고, 주문이 생성될 때마다 SQLite 트랜잭션 안에서 `xpub_next_index`를 원자적으로 증가시켜 고유 입금 주소(`m/44'/60'/0'/0/{index}`)를 파생합니다.

- **주문당 고유 주소**: 동일한 금액의 결제가 동시에 들어와도 충돌 없이 정확히 매칭됩니다.
- **자금 탈취 원천 차단**: 서버가 탈취되어도 프라이빗 키가 없으므로 자금을 이동할 수 없습니다.

```go
tx, err := db.BeginTx(ctx, nil)
// 트랜잭션 내에서 인덱스를 증가시키고 고유 0x 주소 파생
addr, err := hdwallet.DeriveEVMAddress(xpub, nextIdx)
```

## 2. 순수 Go SQLite WAL과 단일 바이너리 배포

외부 DB 컨테이너와 CGO 빌드 복잡성을 없애기 위해 `modernc.org/sqlite`와 WAL 모드를 DSN 레벨에서 구성했습니다.

```text
_pragma=journal_mode(WAL)&_pragma=synchronous(NORMAL)&_pragma=foreign_keys(ON)&_pragma=busy_timeout(10000)&_txlock=immediate
```

React 프론트엔드 역시 `//go:embed`로 내장하여 백엔드, 온체인 워처, 웹훅, 관리자 콘솔 전체가 약 **17MB** 단일 바이너리로 빌드됩니다.

## 3. `math/big.Int` 정밀 계산과 네이티브 SSE

체인마다 USDC/USDT 소수점 자릿수(6자리 / 18자리)가 다르므로 부동소수점(`float64`) 대신 전 구간 `math/big.Int` 원자 단위로 비교합니다. 결제 상태 알림은 무거운 WebSocket 대신 Go 표준 라이브러리 **SSE**를 사용해 브라우저가 자동으로 재연결하고 2초 내에 결제 완료 화면으로 전환합니다.

## 2분 만에 셀프호스팅 시작하기

```bash
git clone https://github.com/T5A111/Mintrail.git
cd Mintrail && docker compose up -d
```

Mintrail 커뮤니티 에디션은 ELv2 라이선스로 수수료 0%에 무료로 셀프호스팅할 수 있습니다.
