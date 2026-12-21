---
title: 用 Cursor AI 在 3 分钟内给 Next.js 接上 USDC 与多通道收款（Vibe Coding 实战）
description: 正在用 Cursor、Claude Code 或 Antigravity 写 Next.js 项目？教你利用 Mintrail 内置的 /llms.txt 和 MCP Server，一句话完成下单接口与 HMAC Webhook 验签。
headline: 用 Cursor AI 在 3 分钟内为 Next.js 接入 USDC 与多通道收款
badge: Vibe Coding · Next.js 教程
date: 2026-12-21
tags: cursor 对接支付, nextjs usdc 收款, vibe coding 支付, llms.txt 对接, 自托管收款
---

## 为什么让 AI 对接传统支付总是报错？

使用 **Cursor**、**Claude Code** 或 **Antigravity** 开发 Next.js 时，传统支付平台的 SDK 版本更新快、文档分散，AI 很容易生成过时代码或写错 Webhook 验签逻辑。

**Mintrail** 原生面向 AI 编程设计：每个自托管实例都自带 `/llms.txt` 机器可读规范与内置 **MCP Server**，让 AI 一次生成可运行代码。

## 第一步：启动 Mintrail 并配置 `.env.local`

```bash
git clone https://github.com/T5A111/Mintrail.git && cd Mintrail && docker compose up -d
```

在 Next.js 项目根目录的 `.env.local` 中写入：

```env
MINTRAIL_BASE_URL=https://pay.yourdomain.com
MINTRAIL_API_KEY=mtr_live_...
MINTRAIL_WEBHOOK_SECRET=whsec_...
```

## 第二步：把这段提示词直接发给 Cursor / Claude

```text
请帮我把 Mintrail 收款接入这个 Next.js App Router 项目。
完整 API 与 HMAC-SHA256 验签规范请直接读取：
https://pay.yourdomain.com/llms.txt

请实现：
1. POST /api/checkout：调用 POST ${MINTRAIL_BASE_URL}/api/v1/orders 创建订单并返回 checkout_url。
2. POST /api/webhook/mintrail：用 req.text() 读取原始 body，使用 crypto.timingSafeEqual 校验 X-Mintrail-Signature，收到 checkout.completed 事件后自动为用户开通会员。
3. 在定价页添加购买按钮跳转至 checkout_url。
```

## 第三步：后台查看回调日志并一键重试

在 Mintrail 后台点击任意测试订单即可查看你的 Next.js 接口返回的 HTTP 状态码与错误信息，修复后点击「重试」即可完成联调。
