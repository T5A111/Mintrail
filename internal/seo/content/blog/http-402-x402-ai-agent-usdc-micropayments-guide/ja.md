---
title: HTTP 402 (x402) による AI エージェント向け USDC マイクロペイメント実践ガイド
description: セルフホスト型 Mintrail の内蔵 x402 ミドルウェアを使い、ゼロ秘密鍵・手数料 0% で AI エージェントから API 呼び出しごとの USDC 課金を受け取る方法。
headline: HTTP 402 (x402) AI エージェント向け USDC マイクロペイメント実践ガイド
badge: プロトコル · AI 課金
date: 2026-12-16
tags: x402, HTTP 402, AI エージェント決済, USDC マイクロペイメント, Base USDC
---

## AI エージェント時代になぜ HTTP 402 (`x402`) が必要なのか

自律型 AI エージェントはクレジットカード入力や 3DS 認証を行えず、1 回 `$0.10` の API 呼び出しにクレジットカードの固定手数料を支払うことも非現実的です。

**Mintrail** は標準の **HTTP 402 (`x402`)** ミドルウェアを標準搭載しており、サーバーに秘密鍵を置かずに Base 上の USDC マイクロペイメントを自動化できます。

## 動作フロー

1. `X-PAYMENT` ヘッダーなしで `GET /api/v1/x402/resource` にアクセスすると、Mintrail が `xPub` から専用アドレスを生成し **HTTP `402 Payment Required`** と `X-PAYMENT-REQUIRED` を返却します。
2. AI エージェントが Base USDC を送金し、`X-PAYMENT` 証明付きで再リクエストします。
3. 入金確認後、Mintrail は `X-PAYMENT-RESPONSE` 付きで **HTTP `200 OK`** を返しリソースを解放します。

有料 MCP ツール、データ API、従量課金推論エンドポイントを手数料 0% で収益化できます。
