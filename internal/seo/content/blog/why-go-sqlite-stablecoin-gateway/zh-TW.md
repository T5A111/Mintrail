---
title: 為什麼我用 Go + SQLite 打造了一套 17MB 單一執行檔的零私鑰穩定幣收款閘道
description: 深入解析 Mintrail 的工程架構：如何用純 Go 單執行檔、SQLite WAL、BIP-32 xPub 零私鑰派生、math/big.Int 與原生 SSE 打造零抽成自架金流。
headline: 為什麼我用 Go + SQLite 打造了一套 17MB 單一執行檔的零私鑰穩定幣收款閘道
badge: 工程架構 · 深度復盤
date: 2026-12-13
tags: go, sqlite, 穩定幣收款, 自架金流, xpub
---

## 獨立開發者面臨的收款痛點

做獨立開發、SaaS 工具或 API 服務時，最常卡關的往往不是寫程式，而是**收款**。傳統金流如 Stripe 在許多地區需要海外公司、每筆抽成 2.9%～5%，還可能隨時因為風控凍結資金；而多數開源加密金流又需要架設 PostgreSQL、Redis 與完整區塊鏈節點，動輒吃掉 2GB～4GB 記憶體。

我希望打造一個極致輕量、安全且零抽成的替代方案：**單一一個 17MB 執行檔**，丟到最便宜的 1C1G VPS 就能跑，而且**伺服器完全不存放任何私鑰**。

## 1. BIP-32 xPub 零私鑰安全架構

自架收款系統最大的心理門檻就是「主機被駭怎麼辦？」。只要伺服器裡存了熱錢包私鑰，一旦出現漏洞，所有資金都可能被瞬間轉走。

Mintrail 的做法是伺服器**只填唯讀的擴展公鑰（xPub）**。每建立一筆新訂單，後端會在 SQLite 交易內原子遞增 `xpub_next_index`，依照 `m/44'/60'/0'/0/{index}` 派生出專屬收款地址：

- **一單一獨立地址**：徹底避免兩個買家同時付 $29 造成對帳衝突。
- **主機遭入侵也偷不走錢**：伺服器上沒有私鑰，駭客最多只能看到公開地址，完全無法動用資金。

```go
tx, err := db.BeginTx(ctx, nil)
// 交易內原子遞增索引並派生專屬 0x 收款地址
addr, err := hdwallet.DeriveEVMAddress(xpub, nextIdx)
```

## 2. 純 Go 單執行檔與 SQLite WAL 實戰

為了免去 CGO 跨平台編譯麻煩、也省掉外部資料庫維護成本，Mintrail 採用純 Go 實作的 SQLite（`modernc.org/sqlite`），並在 DSN 直接開啟 WAL 與即時鎖：

```text
_pragma=journal_mode(WAL)&_pragma=synchronous(NORMAL)&_pragma=foreign_keys(ON)&_pragma=busy_timeout(10000)&_txlock=immediate
```

再搭配 Go 的 `//go:embed` 將 React 前端打包進執行檔，整個後端 API、多鏈掃塊監聽、Webhook 派發器與管理後台全部濃縮在一個約 **17MB** 的檔案中。

### 真實線上踩坑復盤：SQLite 連線池中斷問題

線上環境早期曾遇過單連線池（`MaxOpenConns(1)`）在瀏覽器中途取消請求時，舊版驅動殘留 `SQLITE_INTERRUPT (9)` 導致查詢卡死的問題。後來將驅動升級至 `v1.64.0`、並對檔案型 WAL 資料庫改用多連線池（`SetMaxOpenConns(4)`）與 `_txlock=immediate`，徹底根除問題。

## 3. `math/big.Int` 精準對帳與原生 SSE 推播

處理鏈上金額絕對不能用 `float64`。Base / Arbitrum / Polygon 上的 USDC 是 6 位小數，而 BSC 則是 18 位小數。Mintrail 全程以最小單位 `math/big.Int` 存儲與比對，杜絕任何浮點誤差。

結帳頁狀態推送則捨棄笨重的 WebSocket，改用 Go 標準庫實作 **SSE（Server-Sent Events）**：瀏覽器原生 `EventSource` 自帶斷線重連，背景監聽器一確認鏈上入帳，畫面 2 秒內自動跳轉「已付款」。

## 2 分鐘立即自架

```bash
git clone https://github.com/T5A111/Mintrail.git
cd Mintrail && docker compose up -d
```

Mintrail 社群版採用 ELv2 授權可免費自架、0% 交易抽成，歡迎到 GitHub 查看原始碼或前往 `/docs` 閱讀完整串接文件。
