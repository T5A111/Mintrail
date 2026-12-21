---
title: Cursor AI で Next.js に 3 分で USDC・複数決済を組み込む方法（2026）
description: Cursor や Claude Code で Next.js アプリを開発中の方へ。Mintrail の /llms.txt と MCP サーバーを使い、プロンプト 1 つで注文 API と Webhook 署名検証を実装する手順。
headline: Cursor AI × Mintrail：Next.js に 3 分で USDC と決済を組み込む
badge: AI 開発 · Next.js + Cursor
date: 2026-12-21
tags: cursor 決済連携, nextjs usdc, llms.txt 決済, セルフホスト決済
---

## AI に 1 回のプロンプトで決済実装を任せる

Mintrail は `/llms.txt` と MCP サーバーを標準搭載しているため、Cursor や Claude Code に仕様 URL を渡すだけで Next.js App Router の注文作成ルートと HMAC-SHA256 Webhook 検証ルートを正確に生成できます。

```text
この Next.js App Router プロジェクトに Mintrail 決済を組み込んでください。
仕様は https://pay.yourdomain.com/llms.txt を参照し、
POST /api/checkout と POST /api/webhook/mintrail（checkout.completed 検証）を実装してください。
```
