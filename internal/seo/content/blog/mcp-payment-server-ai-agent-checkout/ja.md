---
title: MCP 決済サーバー完全ガイド：Claude・Cursor から AI エージェントで決済を自動運用（2026）
description: セルフホスト型 MCP サーバーを使って Claude や Cursor から注文作成・決済リンク発行・Webhook 再送・売上集計を自動化する方法。秘密鍵ゼロで手数料 0% USDC と国内決済を両立。
headline: MCP 決済サーバー：AI にひとこと伝えるだけで決済導入から運用まで自動化
badge: AI エージェント · MCP ガイド
date: 2026-12-21
tags: mcp 決済サーバー, ai エージェント決済, cursor 決済連携, claude mcp, セルフホスト決済
---

## MCP 決済サーバーとは？

**MCP（Model Context Protocol）** は、Claude Desktop や Cursor などの AI エージェントが外部ツールを標準化された方法で操作するためのプロトコルです。**Mintrail** は単一バイナリの中に **2 つの MCP サーバー**を標準搭載しています。

- **初期構築用 MCP（`POST /api/setup/mcp`）：** 新規サーバーのセットアップと読み取り専用 `xPub` 検証を AI が代行し、完了後は**自動で永久ロック**されます。
- **日常運用用 MCP（`POST /mcp` / `./mintrail mcp`）：** API キー認証のもと、注文作成・決済リンク管理・手動完了・Webhook 再送・USDC 割引調整・売上集計の 11 ツールを提供します。

## Cursor / Claude Desktop への 60 秒接続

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

## 安全な運用のポイント

- サーバーや AI プロンプトにウォレットの秘密鍵・シードフレーズを保存する必要はありません。
- LINE Pay、Stripe、PayPal と手数料 0% の USDC を同じ管理基盤で運用でき、AI エージェント向けの `HTTP 402 (x402)` マイクロペイメントにも対応しています。
