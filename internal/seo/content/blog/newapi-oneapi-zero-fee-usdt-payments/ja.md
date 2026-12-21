---
title: AI API リレー（NewAPI / OneAPI）向け手数料 0% の USDC・USDT 自動チャージ構築ガイド
description: NewAPI・OneAPI などの決済プラグインに 3 分でそのまま接続できる Mintrail の EPay 互換 API とマルチストア専用ブランド設定の解説。
headline: AI API リレー（NewAPI / OneAPI）向け手数料 0% の USDC・USDT 自動チャージ構築ガイド
badge: 導入ガイド · AI API リレー
date: 2026-12-13
tags: newapi, oneapi, epay, usdt, ステーブルコイン
---

## 既存 EPay ゲートウェイの手数料と凍結リスクを解消

NewAPI や OneAPI のような AI API リレーを運営する場合、仲介決済サービスは 3%〜5% の手数料や突然のアカウント停止が課題になりがちです。

Mintrail は **`/epay/{store}/submit.php`** および **`/epay/{store}/mapi.php`** をネイティブ実装しており、さらにストアごとの **ロゴ・テーマカラー・個別シークレットキー** に対応しています。

```text
Gateway URL : https://pay.yourdomain.com/epay/routex/submit.php
Merchant ID : routex
Merchant Key: mtr_epay_xxxxxxxxxxxxxxxx
```

Base・Arbitrum・Polygon・BSC・TRON・Solana での入金が確認され次第、MD5 署名付きの `TRADE_SUCCESS` コールバックが自動送信され、ユーザーの残高が即時反映されます。
