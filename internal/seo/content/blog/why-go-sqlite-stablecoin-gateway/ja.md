---
title: Go + SQLite で 17MB 単一バイナリの秘密鍵ゼロ・ステーブルコイン決済ゲートウェイを作った理由
description: Mintrail の技術解説：純 Go 単一バイナリ、SQLite WAL、BIP-32 xPub による秘密鍵不要のアドレス派生、SSE リアルタイム通知の設計と本番運用での学び。
headline: Go + SQLite で 17MB 単一バイナリの秘密鍵ゼロ・ステーブルコイン決済ゲートウェイを作った理由
badge: エンジニアリング · アーキテクチャ
date: 2026-12-13
tags: go, sqlite, ステーブルコイン, セルフホスト, xpub
---

## 既存の決済基盤が抱える課題

個人開発の SaaS や API サービスでグローバル決済を導入しようとすると、Stripe の 2.9%〜5% の手数料やアカウント凍結リスク、地域制限に悩まされます。一方で既存のセルフホスト型暗号資産ゲートウェイは PostgreSQL や Redis、フルノードを要求し、2GB〜4GB 以上のメモリが必要になりがちです。

そこで目指したのは、**17MB の単一バイナリ**で安価な 1C1G VPS でも軽快に動き、**手数料 0%**、かつ**サーバーに秘密鍵を一切保存しない**ステーブルコイン決済ゲートウェイでした。

## 1. BIP-32 xPub による秘密鍵ゼロ設計

決済サーバーをセルフホストする際、最大の懸念はサーバー侵害による資金流出です。Mintrail ではサーバーに読み取り専用の拡張公開鍵（`xPub`）のみを登録し、注文ごとに SQLite トランザクション内で `xpub_next_index` を原子的にインクリメントして新しい受取アドレス（`m/44'/60'/0'/0/{index}`）を派生します。

- **注文ごとの専用アドレス**：同額決済が同時に発生しても正確に突合可能。
- **秘密鍵はサーバーに存在しない**：万が一 VPS が侵害されても資金は一切移動できません。

```go
tx, err := db.BeginTx(ctx, nil)
// トランザクション内でインデックスを更新し専用 0x アドレスを派生
addr, err := hdwallet.DeriveEVMAddress(xpub, nextIdx)
```

## 2. 純 Go SQLite + WAL と単一バイナリ構成

CGO なしのクロスコンパイルと外部 DB 不要の運用を実現するため、`modernc.org/sqlite` と WAL モードを採用しています。

```text
_pragma=journal_mode(WAL)&_pragma=synchronous(NORMAL)&_pragma=foreign_keys(ON)&_pragma=busy_timeout(10000)&_txlock=immediate
```

React フロントエンドも `//go:embed` で組み込むことで、API・チェーン監視・Webhook 配信・管理画面のすべてが約 **17MB** の単一実行ファイルに収まります。

## 3. `math/big.Int` による厳密な金額計算と SSE

チェーンごとにトークン小数点桁数（6 桁 / 18 桁）が異なるため、`float64` は一切使用せず `math/big.Int` の最小単位で厳密に比較します。決済画面のリアルタイム更新には Go 標準ライブラリの **SSE（Server-Sent Events）** を採用し、WebSocket の複雑な接続管理なしに即時反映を実現しました。

## 2 分でセルフホスト開始

```bash
git clone https://github.com/T5A111/Mintrail.git
cd Mintrail && docker compose up -d
```

Mintrail コミュニティ版は ELv2 ライセンスで無料・手数料 0% で利用できます。詳細は GitHub または `/docs` をご覧ください。
