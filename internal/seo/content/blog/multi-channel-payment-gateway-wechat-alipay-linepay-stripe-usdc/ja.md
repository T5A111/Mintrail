---
title: セルフホスト型マルチチャネル決済ゲートウェイ：LINE Pay・Stripe・WeChat Pay・Alipay・USDC を 1 つのバイナリに統合
description: 17MB の単一 Go + SQLite バイナリ Mintrail で、LINE Pay v3・Stripe・PayPal・WeChat Pay・Alipay とゼロ秘密鍵 USDC 決済を一元化し、統一 HMAC-SHA256 Webhook を受信する方法。
headline: セルフホスト型マルチチャネル決済ゲートウェイ：LINE Pay・Stripe・USDC を統合
badge: アーキテクチャ · マルチチャネル決済
date: 2026-12-16
tags: マルチチャネル決済, LINE Pay, Stripe, WeChat Pay, Alipay, USDC, セルフホスト
---

## 複数の決済 SDK を個別に保守するコストをゼロに

グローバルに SaaS やデジタル商品を販売する場合、地域ごとに求められる決済手段は異なります。アジア圏では **LINE Pay** や **WeChat Pay / Alipay**、欧米では **Stripe / Apple Pay / PayPal**、クロスボーダー決済では **USDC** が選ばれます。

**Mintrail** は 9 種類の法定通貨決済アダプタとゼロ秘密鍵の USDC/USDT 決済を **17MB の単一 Go + SQLite バイナリ** に統合し、すべての決済完了を単一の `checkout.completed` Webhook として通知します。

## 主な対応チャネルと地域別ルーティング

管理画面で有効にしたチャネルのみがチェックアウト画面に表示され、購入者の言語・地域に応じて自動で優先順位付けされます。

- **日本・台湾**：LINE Pay Online API v3（自動 Confirm 確定）、ECPay、NewebPay。
- **グローバル**：Stripe（カード・Apple Pay）、Polar.sh、Creem、PayPal Orders v2。
- **中国**：WeChat Pay API v3 Native（ページ内 QR 表示）、Alipay RSA2、EPay 互換エンドポイント。
- **手数料 0% ステーブルコイン**：Base / Arbitrum / Polygon / BSC / TRON / Solana の USDC・USDT（読み取り専用 `xPub` 派生）。

## セキュリティ設計

1. **サーバー秘密鍵ゼロ**：暗号資産の受取アドレスは `xPub` から自動生成され、売上は直接ご自身のウォレットへ着金します。
2. **AES-256-GCM による認証情報の暗号化**：各決済プロバイダーの API キーは `MINTRAIL_MASTER_KEY` で暗号化して保存され、管理画面では常にマスク表示されます。
3. **べき等性保証**：SQLite トランザクションロックにより、重複 Webhook による二重処理を防ぎます。

Docker Compose 1 行（`docker compose up -d`）で 512MB VPS からすぐに稼働できます。
