---
title: Why I Built a 17MB Single-Binary Stablecoin Payment Gateway in Go + SQLite
description: Engineering deep dive into building Mintrail: a zero-private-key USDC/USDT payment gateway in Go with embedded SQLite WAL, BIP-32 xPub derivation, SSE, and production lessons.
headline: Why I Built a 17MB Single-Binary Stablecoin Payment Gateway in Go + SQLite
badge: Engineering · Architecture
date: 2026-12-13
tags: go, sqlite, stablecoin, self-hosted, xpub
---

## The Problem With Existing Payment Stacks

When building independent SaaS tools or API platforms, accepting global payments is surprisingly painful. Traditional processors like Stripe require foreign entities in many regions, take 2.9%–5% per transaction, and hold payouts. Meanwhile, most self-hosted crypto gateways require Docker stacks with PostgreSQL, Redis, and gigabytes of RAM.

I wanted something radically simpler: a **single 17MB binary** that runs on a $4/month 1C1G VPS, charges **0% gateway fees**, and **never stores a single private key on the server**.

## 1. Zero-Private-Key Security via BIP-32 xPub

The biggest fear in self-hosting payments is server compromise. If your server holds a hot wallet private key, one vulnerability drains your treasury.

Mintrail solves this by storing only your read-only extended public key (`xPub`). Every time a customer creates an order, an atomic SQLite transaction increments `xpub_next_index` and deterministically derives a fresh receiving address along `m/44'/60'/0'/0/{index}`:

- **One unique address per order**: Eliminates amount-collision issues when two users pay $29 at the same time.
- **Zero funds at risk**: Even with root access to the VPS, an attacker can only read public addresses—never sign transactions.

```go
tx, err := db.BeginTx(ctx, nil)
// Atomically increment xpub_next_index and derive a unique 0x address
addr, err := hdwallet.DeriveEVMAddress(xpub, nextIdx)
```

## 2. Embedded Pure-Go SQLite + WAL Mode

To avoid CGO cross-compilation headaches and external database containers, Mintrail uses pure-Go SQLite (`modernc.org/sqlite`) with WAL mode enabled directly in the DSN:

```text
_pragma=journal_mode(WAL)&_pragma=synchronous(NORMAL)&_pragma=foreign_keys(ON)&_pragma=busy_timeout(10000)&_txlock=immediate
```

Combined with `//go:embed` for the React frontend, the entire backend, chain watcher, webhook dispatcher, and admin dashboard compile into a single ~17MB executable.

### Real Production Lesson: Avoid MaxOpenConns(1) With Context Cancellation

Early in production, we hit a subtle `SQLITE_INTERRUPT (9)` lockup when a browser cancelled an HTTP request mid-query on a single-connection pool. Upgrading `modernc.org/sqlite` to `v1.64.0` and switching file-backed WAL databases to a bounded multi-connection pool (`SetMaxOpenConns(4)`) with `_txlock=immediate` eliminated the issue completely.

## 3. Exact Accounting With `math/big.Int` & Native SSE

Never use `float64` for token amounts. Different networks use 6 decimals (Base/Arbitrum/Polygon USDC) or 18 decimals (BSC USDT/USDC). Mintrail stores and compares every amount in atomic `math/big.Int` units.

For the checkout UI, instead of heavy WebSockets, Mintrail uses standard Go **Server-Sent Events (SSE)**. The browser's native `EventSource` reconnects automatically, and the moment the chain watcher confirms an incoming `Transfer` event, the checkout screen flips to **Paid** in under 2 seconds.

## Try It in 2 Minutes

```bash
git clone https://github.com/T5A111/Mintrail.git
cd Mintrail && docker compose up -d
```

Mintrail is open-source under ELv2 for self-hosting with 0% transaction fees. Explore the full code on GitHub or read the live integration docs at `/docs`.
