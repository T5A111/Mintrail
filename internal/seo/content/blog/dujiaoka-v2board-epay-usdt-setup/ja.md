---
title: Dujiaoka・V2Board・WordPress に EPay 互換で USDT / USDC 決済を 3 分導入（2026）
description: コード修正なしで EPay 互換システムへ手数料 0% のセルフホスト型 USDC / USDT 決済（Mintrail）を接続する手順を解説。
headline: EPay 互換ストア（Dujiaoka・V2Board・WordPress）へ 3 分で USDT 決済を導入
badge: 導入ガイド · EPay 連携
date: 2026-12-21
tags: epay usdt, dujiaoka usdt, wordpress epay crypto, セルフホスト決済, usdc 導入
---

## 3 つの設定項目だけで完了

EPay（`submit.php`）対応ストアの管理画面に Mintrail の情報を入力するだけで、コード変更なしに手数料 0%・秘密鍵ゼロの USDC / USDT 決済へ切り替えられます。

```text
Gateway URL : https://pay.yourdomain.com/epay/submit.php
Merchant ID : mintrail
Merchant Key: <Mintrail 管理画面の Webhook Secret>
```

## 主な特徴

- Base・Arbitrum・Polygon・BSC・TRON・Solana の 6 ネットワーク対応。
- MySQL / Redis 不要の単一バイナリ + SQLite 構成。
- Pro マルチストアでは店舗ごとに `/epay/{store}/submit.php` を分離可能。
