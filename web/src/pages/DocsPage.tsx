import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Check,
  Copy,
  Terminal,
} from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { MintrailLogo } from '../components/BrandAndChainIcons';
import { FAMILY_SPRING, ScrollProgressBar } from '../components/LandingMotion';
import { pickLocale, useI18n } from '../lib/i18n';
import { XPubGuideAccordion } from '../components/XPubGuideAccordion';
import {
  DocsNewFeaturesSection,
  getMultiChannelNavLabel,
} from '../components/DocsNewFeaturesSection';
import {
  AntiFraudDiagram,
  DeployFlowDiagram,
  FundFlowDiagram,
  ReceiveModeDiagram,
} from '../components/DocsDiagrams';

interface DocsPageProps {
  onNavigate: (path: string) => void;
}

export function DocsPage({ onNavigate }: DocsPageProps) {
  const { locale } = useI18n();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deployTab, setDeployTab] = useState<'docker' | 'binary' | 'cloud'>('docker');
  const [guideTab, setGuideTab] = useState<'cursor' | 'nextjs' | 'newapi' | 'html'>('cursor');
  const origin = 'https://pay.yourdomain.com';

  const copy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const d = pickLocale(locale, {
    en: {
      backHome: 'Back to Home',
      headerTitle: 'Mintrail Deployment & User Guide',
      openAdmin: 'Open Dashboard',
      copy: 'Copy',
      copied: 'Copied',
      badge: 'Self-Hosted · Zero Private Keys · Open Source',
      heroTitle: 'Mintrail Deployment & User Guide',
      heroDesc:
        'Mintrail is a self-hosted stablecoin (USDC / USDT) payment system that runs on your own server. It provides checkout pages, monitors public blockchains for incoming transfers, and notifies your site when paid—without middleman fees or storing private keys on the server.',
      nav: {
        security: 'Security & Anti-Fraud',
        deploy: 'Server Deployment',
        setup: 'Initial Setup & Modes',
        operations: 'Daily Operations',
        integration: 'Site Integration',
        pro: 'Free vs Pro Edition',
        chains: 'Networks & Env Vars',
        faq: 'FAQ',
      },
      s1Title: '1. Security Principles & Anti-Fraud Checks',
      s1Desc:
        'Before using any payment system, two questions matter most: Can anyone steal funds through the server? And can a buyer trick the system with fake tokens or edited checkout pages?',
      s1Sub1: 'Fund Flow & Zero-Private-Key Architecture',
      s1Sub2: 'Five Verification Checks Against Fake Tokens & Tampering',
      s2Title: '2. Server Deployment',
      s2Desc:
        'Mintrail bundles its database and web interface into a single application—no external MySQL or Redis required. Choose the deployment option that fits your setup.',
      tabDocker: 'Option A: Linux Server + Auto HTTPS (Recommended)',
      tabBinary: 'Option B: Single Binary (Windows / Linux)',
      tabCloud: 'Option C: Cloud PaaS (Railway / Zeabur)',
      dockerPrepTitle: 'Prerequisites (only two items):',
      dockerPrep1: '1. A server with Docker installed (1 vCPU and 512 MB RAM is enough).',
      dockerPrep2: '2. A domain name (e.g. pay.yourdomain.com) with a DNS A record pointing to your server IP.',
      dockerCodeTitle: 'Run in your server terminal',
      dockerAfter: 'Wait 10–20 seconds after startup, then open https://pay.yourdomain.com in your browser to complete the Setup Wizard.',
      binaryDesc: 'Ideal for local testing or servers already running Nginx or Cloudflare Tunnel. Everything is compiled into one executable file.',
      binaryCodeTitle: 'Linux / macOS startup (on Windows, run mintrail.exe)',
      binaryNote: 'When running behind Nginx or Cloudflare, set MINTRAIL_TRUST_PROXY=true and MINTRAIL_BASE_URL=https://your-domain.',
      cloudDesc: 'A standard Dockerfile is included in the repository root for Railway, Zeabur, Render, or Fly.io:',
      cloudSteps: [
        'Create a new service from the Mintrail repository; the platform will detect the Dockerfile automatically.',
        'Attach a persistent storage volume mounted at /data so orders and settings persist across redeploys.',
        'Set environment variables MINTRAIL_BASE_URL=https://your-public-domain and MINTRAIL_TRUST_PROXY=true.',
      ],
      s3Title: '3. Initial Setup & Receiving Modes',
      s3Desc: 'On first visit, the Setup Wizard walks you through setting an admin password, store name, receiving mode, and enabled blockchain networks.',
      multiChainTitle: 'Multi-Network Receiving (EVM / BSC / TRON / Solana)',
      multiChainDesc: 'After setup, you can toggle networks anytime in Admin Settings:',
      multiChainList: [
        'Base, Arbitrum, Polygon, BNB Smart Chain (BSC): share one 0x address or xPub—toggle on/off in Settings.',
        'TRON (TRC-20 USDT): enter your T... address in Settings and save; checkout displays TRON automatically.',
        'Solana (SPL USDC / USDT): enter your Solana address in Settings and save; checkout enables Solana automatically.',
      ],
      xpubTitle: 'Using Unique Address Mode (xPub)? How to export a read-only xPub',
      xpubDesc: 'An xPub can only derive receiving addresses and check balances—it cannot spend funds.',
      s4Title: '4. Daily Operations & Management Tools',
      s4Desc: 'Built-in tools handle common real-world payment edge cases directly from the dashboard.',
      opsCards: [
        {
          title: 'Buyer paid, but page has not updated yet',
          desc: 'If a public RPC node is momentarily delayed, the buyer can paste their transaction hash (TxHash) directly on the checkout page to trigger an immediate on-chain receipt check.',
        },
        {
          title: 'Buyer withdrew from an exchange and underpaid due to fees',
          desc: 'When an underpayment is detected, Mintrail alerts you via Telegram or Discord. After confirming receipt in your wallet, open the order in Admin and click "Manual Mark Paid" to fulfill.',
        },
        {
          title: 'Telegram Payment Alerts & Query Commands',
          desc: 'Configure Telegram Bot Token and Chat ID in Settings for instant alerts. You can also query revenue directly from your authorized Telegram chat:',
          tags: ['/today Daily Revenue', '/stats 7d/30d Summary', '/order Order ID'],
        },
        {
          title: '2FA, Database Snapshots & RPC Latency Test',
          desc: 'Enable Google Authenticator 2FA in Settings, download online SQLite snapshots (.db) anytime without downtime, and run the RPC health check to inspect node latency.',
        },
      ],
      s5Title: '5. Site Integration Options',
      s5Desc: 'Connect Mintrail without writing code, drop in a checkout button, migrate from EPay, or integrate via REST API.',
      int1Title: 'Option 1: Payment Links (No Code)',
      int1Desc: 'Create a product link in Admin (supports USD, TWD, JPY, KRW, EUR, CNY and more with live FX conversion) and share the checkout URL directly.',
      int2Title: 'Option 2: Embedded Checkout Button',
      int3Title: 'Option 3: EPay Compatible Interface (Dujiaoka / WordPress / WHMCS)',
      int3Desc: 'If your store already supports the EPay gateway format, switch to Mintrail with zero code changes by entering these three values:',
      int4Title: 'Option 4: Developer REST API & Webhook Signature Verification',
      int4Note: 'Open any order in Admin to inspect its Webhook delivery logs (HTTP status and errors) and click Retry at any time.',
      s6Title: '6. Free Open-Source vs Pro Edition',
      s6Desc: 'All core payment, multi-chain, EPay, Telegram, 2FA, and local sweep features are free. Optional Pro features unlock inside the same binary using an offline license key—no migration required.',
      freeTitle: 'Free Open-Source Edition',
      freeList: [
        'Base, Arbitrum, Polygon, BSC, TRON, and Solana receiving',
        'Single address mode and xPub unique address mode (with browser-local sweep)',
        'Multi-fiat live FX conversion, card on-ramp links, and EPay compatibility',
        'REST API, Webhook logs & retry, Telegram / Discord alerts',
        'Google Authenticator 2FA and online SQLite backup',
      ],
      proTitle: 'Commercial Pro Edition (One-Time License)',
      proList: [
        'Automatic digital license key / code pool fulfillment on checkout',
        'Multi-store branding and independent per-store webhook routing',
        'Automated subscription renewal email reminders via SMTP',
        'Downloadable PDF commercial receipts and white-label checkout',
      ],
      s7Title: '7. Supported Networks & Environment Variables',
      thNet: 'Network',
      thTok: 'Stablecoins',
      thConf: 'Confirmations',
      thNote: 'Notes',
      s8Title: '8. Frequently Asked Questions',
      faqs: [
        {
          q: 'If my server is hacked, can the attacker steal my received funds?',
          a: 'No. Mintrail stores zero private keys or seed phrases on the server. Received funds live in your own wallet and cannot be transferred from the server. Enable Admin 2FA to prevent unauthorized changes to your receiving address.',
        },
        {
          q: 'Do I need to write scripts to withdraw (sweep) funds?',
          a: 'In Single Address Mode, funds go directly to your main wallet or exchange—no sweeping is needed. In xPub Mode, use the built-in browser-local sweep tool in Admin Settings; your seed phrase signs strictly inside your browser and is never uploaded.',
        },
        {
          q: 'When sweeping, do funds from different blockchains merge onto one chain?',
          a: 'No. Base, Arbitrum, Polygon, and BSC are separate blockchains. Each chain sweeps to its own destination address. To pool everything into one balance, you can enter your exchange deposit address for each respective network.',
        },
        {
          q: 'Can a buyer share a static post-payment download URL with others?',
          a: 'Yes, an unauthenticated public link can be forwarded. For digital goods or memberships, use Pro automatic license key fulfillment or point redirect_url to a page on your own site that verifies the signed Webhook.',
        },
        {
          q: 'Do I need to pay for blockchain RPC API keys?',
          a: 'Not to get started. Mintrail includes free public RPC defaults with automatic failover. As volume grows, you can add dedicated RPC URLs (e.g. Alchemy or QuickNode) in Settings and test latency with one click.',
        },
      ],
    },
    'zh-TW': {
      backHome: '返回首頁',
      headerTitle: 'Mintrail 部署與使用說明',
      openAdmin: '開啟管理後台',
      copy: '複製',
      copied: '已複製',
      badge: '自架收款・零私鑰設計・開源可檢驗',
      heroTitle: 'Mintrail 部署與使用說明',
      heroDesc:
        'Mintrail 是一套安裝在你自己主機上的穩定幣（USDC / USDT）收款系統。它負責幫你產生結帳頁面、自動確認區塊鏈是否入帳，並在收款完成後通知你的網站發貨。整個過程不經過第三方金流抽成，也不會在伺服器存放你的錢包私鑰。',
      nav: {
        security: '安全原理與防偽機制',
        deploy: '伺服器部署方式',
        setup: '初次設定與收款模式',
        operations: '日常營運與管理工具',
        integration: '網站串接方式',
        pro: '免費版與 Pro 版差異',
        chains: '支援網路與設定參數',
        faq: '常見問題',
      },
      s1Title: '1. 安全原理與防偽機制',
      s1Desc:
        '在決定使用任何收款系統前，最重要的問題有兩個：我的錢會不會被系統方或駭客轉走？以及惡意買家能不能用假幣或修改網頁的方式白拿商品？',
      s1Sub1: '資金流向與零私鑰原理',
      s1Sub2: '防止假幣與竄改的五道檢查',
      s2Title: '2. 伺服器部署方式',
      s2Desc:
        'Mintrail 內建資料庫與網頁介面，不需要額外安裝 MySQL、Redis 或其他相依服務。請依你的使用環境選擇以下其中一種方式啟動。',
      tabDocker: '方式 A：Linux 主機 + 自動 HTTPS（建議）',
      tabBinary: '方式 B：單一執行檔（Windows / Linux）',
      tabCloud: '方式 C：雲端平台（Railway / Zeabur）',
      dockerPrepTitle: '事前準備（只需要兩件事）：',
      dockerPrep1: '1. 一台已安裝 Docker 的主機（1 核心 CPU、512 MB 記憶體即可流暢運作）。',
      dockerPrep2: '2. 一個自己的網域（例如 pay.yourdomain.com），並在網域商後台新增一筆 A 紀錄指向你的主機 IP。',
      dockerCodeTitle: '在主機終端機依序執行',
      dockerAfter: '啟動約 10～20 秒後，直接用瀏覽器開啟 https://pay.yourdomain.com，畫面會自動引導你進入初次設定精靈。',
      binaryDesc: '適合本機試用，或是已經自行架設 Nginx / Cloudflare Tunnel 的主機。所有前端畫面與程式都打包在同一個執行檔中，不需額外安裝環境。',
      binaryCodeTitle: 'Linux / macOS 啟動範例（Windows 直接執行 mintrail.exe）',
      binaryNote: '若部署於 Nginx 或 Cloudflare 後方，請在啟動環境加上 MINTRAIL_TRUST_PROXY=true 與 MINTRAIL_BASE_URL=https://你的網域。',
      cloudDesc: '專案根目錄已提供標準 Dockerfile，可直接部署至 Railway、Zeabur、Render 或 Fly.io：',
      cloudSteps: [
        '在雲端平台建立新服務並匯入 Mintrail 程式碼，平台會自動偵測 Dockerfile 進行建置。',
        '為容器掛載一個持久化硬碟（Volume）至 /data，避免重新部署時清空訂單與設定。',
        '設定環境變數 MINTRAIL_BASE_URL=https://你的公開網域 與 MINTRAIL_TRUST_PROXY=true。',
      ],
      s3Title: '3. 初次設定與收款模式',
      s3Desc: '首次開啟網站會進入設定精靈：設定管理員密碼、商店名稱、收款模式與要開啟的區塊鏈網路，完成後即可進入管理後台。',
      multiChainTitle: '多網路收款（EVM / BSC / TRON / Solana）',
      multiChainDesc: '設定完成後，你可以在後台「收款設定」隨時開關以下網路：',
      multiChainList: [
        'Base、Arbitrum、Polygon、BNB Smart Chain (BSC)：共用同一個 0x 收款地址或 xPub，勾選即可啟用。',
        'TRON (TRC-20 USDT)：在設定頁填入你的 T... 地址並儲存，結帳頁就會自動多出 TRON 付款選項。',
        'Solana (SPL USDC / USDT)：在設定頁填入你的 Solana 收款地址並儲存，結帳頁會同步顯示 Solana 選項。',
      ],
      xpubTitle: '如果選擇「獨立地址模式」，如何匯出只讀公鑰（xPub）？',
      xpubDesc: 'xPub 只具備「產生收款地址與查帳」的權限，無法動用資金。以下整理常見錢包的匯出方式：',
      s4Title: '4. 日常營運與管理工具',
      s4Desc: '針對實際收款時常遇到的情境，後台已內建對應的處理工具，不需手動操作資料庫。',
      opsCards: [
        {
          title: '買家已轉帳但畫面未跳轉',
          desc: '若遇到公用區塊鏈節點短暫延遲，買家可以直接在結帳頁下方點開「貼上交易雜湊（TxHash）立即核對」，貼上轉帳序號後系統會直接向區塊鏈查詢收據並立即核銷。',
        },
        {
          title: '買家從交易所提幣導致少付手續費',
          desc: '當系統偵測到入帳金額略低於訂單金額時，會透過 Telegram / Discord 發送少付提醒給商家。商家確認已收款後，可在後台點開該筆訂單，按下「手動補單」即可完成發貨與通知。',
        },
        {
          title: 'Telegram 收款通知與查帳指令',
          desc: '在設定頁填入 Telegram Bot Token 與 Chat ID 後，每筆收款都會即時推播。你也可以直接在 Telegram 傳送指令查帳（僅限本人設定的 Chat ID 可使用）：',
          tags: ['/today 今日營收', '/stats 7天/30天報表', '/order 訂單號'],
        },
        {
          title: '兩步驟驗證（2FA）、備份與節點檢測',
          desc: '建議上線後在「收款設定」啟用 Google Authenticator 兩步驟驗證；定期點擊「下載資料庫快照 (.db)」留存備份；若有連線疑問可按「測試所有啟用鏈 RPC 延遲」確認各網路狀態。',
        },
      ],
      s5Title: '5. 網站串接方式',
      s5Desc: '不論你是完全不寫程式的個人賣家，或是已經有現成商城與發卡系統的團隊，都可以直接對接。',
      int1Title: '方式一：收款連結（不需寫程式）',
      int1Desc: '在後台「收款連結」新增商品名稱與定價（支援美元、新台幣、日圓、韓元等 9 種幣別自動依即時匯率換算為 USDC/USDT），即可取得專屬網址貼在社群、私訊或部落格收款。',
      int2Title: '方式二：在現有網頁放一顆結帳按鈕',
      int3Title: '方式三：易支付（EPay）相容介面（適用獨角數卡、WordPress 等現成系統）',
      int3Desc: '如果你原本使用支援「彩虹易支付」格式的發卡網或電商外掛，不需修改任何程式碼，只需在原本系統的支付設定填入以下三個欄位即可切換至 Mintrail：',
      int4Title: '方式四：開發者 REST API 與 Webhook 簽章驗證',
      int4Note: '串接測試時，可在後台點開任一筆訂單查看「Webhook 投遞紀錄」，直接確認 HTTP 回應碼與錯誤訊息，並按「重發」立即重新推播通知。',
      s6Title: '6. 免費版與 Pro 版差異',
      s6Desc: '所有核心收款功能皆包含在免費版中。若有進階商業營運需求，可在同一個執行檔內匯入離線授權碼直接啟用 Pro 功能，不需重新部署或遷移資料庫。',
      freeTitle: '免費開源版（永久免費）',
      freeList: [
        '支援 Base、Arbitrum、Polygon、BSC、TRON、Solana 收款',
        '單一地址模式與 xPub 獨立地址模式（含本機歸集工具）',
        '多幣別即時匯率換算、刷卡買幣引導、EPay 相容介面',
        'REST API、Webhook 投遞紀錄與重發、Telegram / Discord 通知',
        'Google Authenticator 2FA 與資料庫快照備份',
      ],
      proTitle: '商業 Pro 版（買斷制授權）',
      proList: [
        '自動發卡 / 數位序號池：收款確認後自動於結帳頁配發序號',
        '多品牌 / 多商店管理：單一主機管理多個品牌樣式與獨立回調網址',
        '訂閱制續費提醒：到期前自動透過 SMTP 寄送續費結帳信',
        '可下載 PDF 商業收據，並移除結帳頁底部 Mintrail 標誌',
      ],
      s7Title: '7. 支援網路與環境變數',
      thNet: '區塊鏈網路',
      thTok: '支援幣種',
      thConf: '建議確認數',
      thNote: '備註',
      s8Title: '8. 常見問題',
      faqs: [
        {
          q: '如果我的伺服器被駭客入侵，收到的錢會被偷走嗎？',
          a: '不會。Mintrail 伺服器內沒有存放任何私鑰或助記詞，它只有查詢公開帳本的權限。你已收到的款項都在你自己的錢包裡，駭客無法透過伺服器發起任何轉帳。同時建議開啟後台 2FA 兩步驟驗證，防止他人登入修改你的收款地址。',
        },
        {
          q: '收款後需要自己寫程式提款（歸集）嗎？',
          a: '如果你選擇「單一收款地址模式」，買家付款會直接進入你的主錢包或交易所，完全不需要歸集。如果你選擇高隱私的「xPub 獨立地址模式」，後台已內建「本機一鍵歸集」視窗，助記詞只會在你自己的瀏覽器裡離線簽署，不會傳給伺服器。',
        },
        {
          q: '不同區塊鏈收到的錢，歸集時會自動合併到同一條鏈嗎？',
          a: '不會。Base、Arbitrum、Polygon、BSC 各自是獨立的區塊鏈，歸集會把同一條鏈上分散的收款集中到該鏈上的主錢包或交易所地址。如果你想全部集中變成同一份餘額，最簡單的方法是在歸集時分別填入對應網路的交易所充值地址。',
        },
        {
          q: '如果我直接設定「付款後跳轉至雲端硬碟下載頁」，會不會被買家分享網址白拿？',
          a: '公開不需驗證的靜態網址確實可能被第一個買家轉發給他人。販售數位商品、軟體序號或會員權限時，建議使用 Pro 版的「自動發卡 / 序號池」，或是讓跳轉網址指向你網站上會檢查 Webhook 付款狀態的頁面。',
        },
        {
          q: '需要另外付費買區塊鏈節點（RPC）API 嗎？',
          a: '初期不需要。Mintrail 已內建多組免費公共節點並支援自動切換。若日後交易量大幅成長，可隨時在後台「收款設定」填入自己的付費節點網址（如 Alchemy 或 QuickNode），並用內建的延遲測試確認連線品質。',
        },
      ],
    },
    'zh-CN': {
      backHome: '返回首页',
      headerTitle: 'Mintrail 部署与使用说明',
      openAdmin: '打开管理后台',
      copy: '复制',
      copied: '已复制',
      badge: '自建收款・零私钥设计・开源可检验',
      heroTitle: 'Mintrail 部署与使用说明',
      heroDesc:
        'Mintrail 是一套安装在你自己主机上的稳定币（USDC / USDT）收款系统。它负责生成结账页面、自动确认区块链是否入账，并在收款完成后通知你的网站发货。整个过程不经过第三方支付抽成，也不会在服务器存放你的钱包私钥。',
      nav: {
        security: '安全原理与防伪机制',
        deploy: '服务器部署方式',
        setup: '初次设置与收款模式',
        operations: '日常运营与管理工具',
        integration: '网站对接方式',
        pro: '免费版与 Pro 版差异',
        chains: '支持网络与环境参数',
        faq: '常见问题',
      },
      s1Title: '1. 安全原理与防伪机制',
      s1Desc:
        '在使用任何收款系统前，最重要的两个问题是：我的钱会不会被系统方或黑客转走？以及恶意买家能不能用假币或修改网页的方式白拿商品？',
      s1Sub1: '资金流向与零私钥原理',
      s1Sub2: '防止假币与篡改的五道检查',
      s2Title: '2. 服务器部署方式',
      s2Desc:
        'Mintrail 内置数据库与网页界面，不需要额外安装 MySQL、Redis 或其他依赖服务。请按你的环境选择以下任意一种方式启动。',
      tabDocker: '方式 A：Linux 主机 + 自动 HTTPS（推荐）',
      tabBinary: '方式 B：单一可执行文件（Windows / Linux）',
      tabCloud: '方式 C：云平台（Railway / Zeabur）',
      dockerPrepTitle: '事前准备（只需要两件事）：',
      dockerPrep1: '1. 一台已安装 Docker 的主机（1 核 CPU、512 MB 内存即可流畅运行）。',
      dockerPrep2: '2. 一个自己的域名（例如 pay.yourdomain.com），并在域名解析添加 A 记录指向你的主机 IP。',
      dockerCodeTitle: '在主机终端依次执行',
      dockerAfter: '启动约 10～20 秒后，直接用浏览器打开 https://pay.yourdomain.com，页面会自动引导进入初次设置向导。',
      binaryDesc: '适合本地试用，或已经自行架设 Nginx / Cloudflare Tunnel 的主机。所有前端页面与程序都打包在同一个可执行文件中。',
      binaryCodeTitle: 'Linux / macOS 启动示例（Windows 直接运行 mintrail.exe）',
      binaryNote: '若部署在 Nginx 或 Cloudflare 后方，请在启动环境加上 MINTRAIL_TRUST_PROXY=true 与 MINTRAIL_BASE_URL=https://你的域名。',
      cloudDesc: '项目根目录已提供标准 Dockerfile，可直接部署至 Railway、Zeabur、Render 或 Fly.io：',
      cloudSteps: [
        '在云平台创建新服务并导入 Mintrail 代码，平台会自动检测 Dockerfile 进行构建。',
        '为容器挂载持久化存储卷（Volume）至 /data，避免重新部署时清空订单与设置。',
        '设置环境变量 MINTRAIL_BASE_URL=https://你的公开域名 与 MINTRAIL_TRUST_PROXY=true。',
      ],
      s3Title: '3. 初次设置与收款模式',
      s3Desc: '首次打开网站会进入设置向导：设置管理员密码、商店名称、收款模式与要开启的区块链网络，完成后即可进入管理后台。',
      multiChainTitle: '多网络收款（EVM / BSC / TRON / Solana）',
      multiChainDesc: '设置完成后，你可以在后台「收款设置」随时开关以下网络：',
      multiChainList: [
        'Base、Arbitrum、Polygon、BNB Smart Chain (BSC)：共用同一个 0x 收款地址或 xPub，勾选即可启用。',
        'TRON (TRC-20 USDT)：在设置页填入你的 T... 地址并保存，结账页会自动多出 TRON 付款选项。',
        'Solana (SPL USDC / USDT)：在设置页填入你的 Solana 收款地址并保存，结账页会同步显示 Solana 选项。',
      ],
      xpubTitle: '如果选择「独立地址模式」，如何导出只读公钥（xPub）？',
      xpubDesc: 'xPub 只具备「生成收款地址与查账」的权限，无法动用资金。以下整理常见钱包的导出方式：',
      s4Title: '4. 日常运营与管理工具',
      s4Desc: '针对实际收款时常遇到的情况，后台已内置对应的处理工具，无需手动操作数据库。',
      opsCards: [
        {
          title: '买家已转账但页面未跳转',
          desc: '若遇到公共区块链节点短暂延迟，买家可以直接在结账页下方点开「贴上交易哈希（TxHash）立即核对」，系统会直接查询链上回执并立即核销。',
        },
        {
          title: '买家从交易所提币导致少付手续费',
          desc: '当系统检测到入账金额略低于订单金额时，会通过 Telegram / Discord 发送少付提醒。商家确认收款后，在后台点开订单按「手动补单」即可发货。',
        },
        {
          title: 'Telegram 收款通知与查账指令',
          desc: '在设置页填入 Telegram Bot Token 与 Chat ID 后，每笔收款都会即时推送，也可直接发送指令查账（仅限本人设置的 Chat ID）：',
          tags: ['/today 今日营收', '/stats 7天/30天报表', '/order 订单号'],
        },
        {
          title: '两步验证（2FA）、备份与节点检测',
          desc: '建议上线后开启 Google Authenticator 两步验证；定期下载数据库快照 (.db) 留存备份；可随时测试各链 RPC 延迟。',
        },
      ],
      s5Title: '5. 网站对接方式',
      s5Desc: '不论你是完全不写代码的个人卖家，或是已有现成商城与发卡系统的团队，都可以直接对接。',
      int1Title: '方式一：收款链接（无需写代码）',
      int1Desc: '在后台「收款链接」新增商品名称与定价（支持美元、人民币、新台币、日元等 9 种法币自动换算），即可直接分享网址收款。',
      int2Title: '方式二：在现有网页放置结账按钮',
      int3Title: '方式三：易支付（EPay）兼容接口（适用独角数卡、WordPress 等现成系统）',
      int3Desc: '如果你原本使用支持「彩虹易支付」格式的发卡网或电商插件，无需修改代码，只需填入以下三个字段即可切换至 Mintrail：',
      int4Title: '方式四：开发者 REST API 与 Webhook 签名验证',
      int4Note: '对接测试时，可在后台点开任意订单查看「Webhook 投递记录」，直接确认 HTTP 状态码与错误信息并一键重发。',
      s6Title: '6. 免费版与 Pro 版差异',
      s6Desc: '所有核心收款功能均包含在免费版中。若有进阶商业运营需求，可在同一个可执行文件内导入离线授权码直接启用 Pro 功能，无需重新部署。',
      freeTitle: '免费开源版（永久免费）',
      freeList: [
        '支持 Base、Arbitrum、Polygon、BSC、TRON、Solana 收款',
        '单一地址模式与 xPub 独立地址模式（含本机归集工具）',
        '多法币实时汇率换算、刷卡买币引导、EPay 兼容接口',
        'REST API、Webhook 投递记录与重发、Telegram / Discord 通知',
        'Google Authenticator 2FA 与数据库快照备份',
      ],
      proTitle: '商业 Pro 版（买断制授权）',
      proList: [
        '自动发卡 / 数字序列号池：收款确认后自动于结账页配发卡密',
        '多品牌 / 多商店管理：单一主机管理多个品牌样式与独立回调网址',
        '订阅制续费提醒：到期前自动通过 SMTP 发送续费结账信',
        '可下载 PDF 商业收据，并移除结账页底部 Mintrail 标志',
      ],
      s7Title: '7. 支持网络与环境变量',
      thNet: '区块链网络',
      thTok: '支持币种',
      thConf: '建议确认数',
      thNote: '备注',
      s8Title: '8. 常见问题',
      faqs: [
        {
          q: '如果我的服务器被黑客入侵，收到的钱会被偷走吗？',
          a: '不会。Mintrail 服务器内没有存放任何私钥或助记词，它只有查询公开账本的权限。你已收到的款项都在你自己的钱包里，黑客无法通过服务器发起转账。建议开启后台 2FA 防止他人修改收款地址。',
        },
        {
          q: '收款后需要自己写脚本提现（归集）吗？',
          a: '使用「单一收款地址模式」时，资金直接进入主钱包或交易所，完全无需归集。使用「xPub 独立地址模式」时，后台已内置浏览器本机归集工具，助记词仅在本地浏览器签名，不会上传服务器。',
        },
        {
          q: '不同区块链收到的钱，归集时会自动合并到同一条链吗？',
          a: '不会。Base、Arbitrum、Polygon、BSC 各自是独立的区块链，归集会按各链分别转入对应地址。若想合并为同一份余额，归集时填入各网络对应的交易所充值地址即可。',
        },
        {
          q: '如果直接设置「付款后跳转至网盘下载页」，会不会被买家分享网址白拿？',
          a: '公开无需验证的静态网址确实可能被转传。售卖数字商品或会员权限时，建议使用 Pro 版的「自动发卡 / 序列号池」，或让跳转页通过 Webhook 验证付款状态。',
        },
        {
          q: '需要另外付费买区块链节点（RPC）API 吗？',
          a: '初期不需要，系统已内置多组免费公共节点并支持自动切换。日后交易量成长时，可随时在后台填入自己的付费节点地址并测试延迟。',
        },
      ],
    },
    ja: {
      backHome: 'ホームへ戻る',
      headerTitle: 'Mintrail 導入・利用ガイド',
      openAdmin: '管理画面を開く',
      copy: 'コピー',
      copied: 'コピー済',
      badge: 'セルフホスト・秘密鍵ゼロ・オープンソース',
      heroTitle: 'Mintrail 導入・利用ガイド',
      heroDesc:
        'Mintrail は自社サーバーで稼働する USDC / USDT 決済システムです。決済ページの表示、公開ブロックチェーン上の着金確認、通知送信のみを行い、第三者手数料もサーバー上の秘密鍵保管もありません。',
      nav: {
        security: 'セキュリティと不正防止',
        deploy: 'サーバー導入方法',
        setup: '初期設定と受取モード',
        operations: '日常運用ツール',
        integration: 'サイト連携方法',
        pro: '無料版と Pro 版の違い',
        chains: '対応チェーンと環境変数',
        faq: 'よくある質問',
      },
      s1Title: '1. セキュリティの仕組みと不正防止',
      s1Desc: '決済システム導入で最も重要な2点「サーバー経由で資金が盗まれないか」「偽トークンや金額改ざんを防げるか」を図解します。',
      s1Sub1: '資金の流れと秘密鍵ゼロ構成',
      s1Sub2: '偽トークン・改ざんを防ぐ5つの検証',
      s2Title: '2. サーバー導入方法',
      s2Desc: 'データベースと画面がすべて内蔵されており、MySQL や Redis は不要です。環境に合わせて選択してください。',
      tabDocker: '方法 A：Linux + 自動 HTTPS（推奨）',
      tabBinary: '方法 B：単一バイナリ（Windows / Linux）',
      tabCloud: '方法 C：クラウド（Railway / Zeabur）',
      dockerPrepTitle: '事前準備（2点のみ）：',
      dockerPrep1: '1. Docker が導入されたサーバー（1 vCPU / 512MB RAM で動作）。',
      dockerPrep2: '2. 独自ドメイン（例：pay.yourdomain.com）の A レコードをサーバー IP へ設定。',
      dockerCodeTitle: 'サーバーのターミナルで順番に実行',
      dockerAfter: '起動から 10〜20 秒後に https://pay.yourdomain.com を開くと初期設定ウィザードが表示されます。',
      binaryDesc: 'ローカル検証や既存の Nginx / Cloudflare 環境向け。単一の実行ファイルだけで起動します。',
      binaryCodeTitle: 'Linux / macOS 起動例（Windows は mintrail.exe）',
      binaryNote: 'Nginx や Cloudflare の背後で動かす場合は MINTRAIL_TRUST_PROXY=true と MINTRAIL_BASE_URL を設定してください。',
      cloudDesc: 'ルート直下の Dockerfile を使って Railway / Zeabur / Render へそのままデプロイできます：',
      cloudSteps: [
        'リポジトリをインポートすると Dockerfile が自動認識されます。',
        '永続ボリュームを /data にマウントしてデータを保持します。',
        '環境変数 MINTRAIL_BASE_URL と MINTRAIL_TRUST_PROXY=true を設定します。',
      ],
      s3Title: '3. 初期設定と受取モード',
      s3Desc: '初回アクセス時のウィザードで管理者パスワード、ストア名、受取モード、有効チェーンを設定します。',
      multiChainTitle: 'マルチチェーン対応（EVM / BSC / TRON / Solana）',
      multiChainDesc: '設定画面からいつでも各ネットワークを有効化できます：',
      multiChainList: [
        'Base / Arbitrum / Polygon / BSC：1つの 0x アドレスまたは xPub で共通利用できます。',
        'TRON (TRC-20 USDT)：設定画面に T... アドレスを保存すると決済画面に表示されます。',
        'Solana (SPL USDC / USDT)：Solana アドレスを保存すると決済画面に表示されます。',
      ],
      xpubTitle: '独立アドレスモード（xPub）のエクスポート方法',
      xpubDesc: 'xPub はアドレス生成と残高確認のみ可能で、送金権限はありません。',
      s4Title: '4. 日常運用と管理ツール',
      s4Desc: '実運用で起こりやすいケースを管理画面から直接解決できます。',
      opsCards: [
        { title: '送金済みなのに画面が切り替わらない', desc: '購入者は決済画面下部から TxHash を貼り付けて即時オンチェーン検証を実行できます。' },
        { title: '取引所出金の手数料差し引きによる不足入金', desc: '不足入金を検知すると Telegram / Discord へ通知され、管理画面から手動完了できます。' },
        { title: 'Telegram 通知と照会コマンド', desc: '設定した管理者チャットから直接売上や注文を照会できます：', tags: ['/today 本日の売上', '/stats 7日/30日集計', '/order 注文ID'] },
        { title: '2FA・DB バックアップ・RPC 遅延テスト', desc: 'Google Authenticator 2FA、オンライン DB スナップショット (.db)、各チェーン RPC 遅延計測を内蔵しています。' },
      ],
      s5Title: '5. サイト連携方法',
      s5Desc: 'ノーコードの決済リンク、埋め込みボタン、EPay 互換、REST API の 4 通りに対応します。',
      int1Title: '方法 1：決済リンク（コード不要）',
      int1Desc: '管理画面で商品と通貨（JPY / USD 等 9 通貨の自動換算）を登録し、URL を共有するだけです。',
      int2Title: '方法 2：既存サイトへの埋め込みボタン',
      int3Title: '方法 3：EPay 互換インターフェース',
      int3Desc: 'EPay 対応ショップであればコード変更なしで URL・PID・Webhook シークレットを設定するだけで移行できます。',
      int4Title: '方法 4：開発者 REST API と Webhook 署名検証',
      int4Note: '各注文の詳細パネルから Webhook の送信履歴・HTTP ステータス確認と再送が行えます。',
      s6Title: '6. 無料版と Pro 版の違い',
      s6Desc: '基本決済・マルチチェーン・EPay・Telegram・2FA・ローカル集約はすべて無料です。Pro 機能は同一バイナリ上でオフラインライセンスにより有効化できます。',
      freeTitle: '無料オープンソース版',
      freeList: ['Base / Arbitrum / Polygon / BSC / TRON / Solana 対応', '単一アドレス & xPub 独立アドレス（ローカル集約付き）', '多通貨レート換算・カード購入導線・EPay 互換', 'REST API・Webhook ログ再送・Telegram / Discord 通知', '2FA と SQLite バックアップ'],
      proTitle: '商用 Pro 版（買い切りライセンス）',
      proList: ['デジタルライセンスキー自動配布プール', 'マルチストア・ブランド別 Webhook ルーティング', 'SMTP によるサブスクリプション更新リマインダー', 'PDF 領収書ダウンロードとホワイトラベル'],
      s7Title: '7. 対応ネットワークと環境変数',
      thNet: 'ネットワーク',
      thTok: '対応通貨',
      thConf: '推奨確認数',
      thNote: '備考',
      s8Title: '8. よくある質問',
      faqs: [
        { q: 'サーバーが侵害された場合、資金は盗まれますか？', a: 'いいえ。サーバーには秘密鍵が一切存在しないため、すでに受け取った資金は移動できません。受取アドレス改ざん防止のため 2FA の有効化を推奨します。' },
        { q: '出金（集約）のために自作スクリプトは必要ですか？', a: '単一アドレスモードでは集約不要です。xPub モードでも管理画面内のブラウザローカル集約ツールが使え、シードフレーズはサーバーへ送信されません。' },
        { q: '異なるチェーンの残高は集約時に1つのチェーンへ合算されますか？', a: 'いいえ。各チェーンは独立しています。残高を一本化したい場合は、各ネットワークの取引所入金アドレスを指定して集約してください。' },
      ],
    },
    ko: {
      backHome: '홈으로 돌아가기',
      headerTitle: 'Mintrail 배포 및 사용 가이드',
      openAdmin: '관리자 대시보드',
      copy: '복사',
      copied: '복사됨',
      badge: '자체 호스팅 · 개인키 없음 · 오픈소스',
      heroTitle: 'Mintrail 배포 및 사용 가이드',
      heroDesc:
        'Mintrail은 직접 호스팅하는 스테이블코인(USDC / USDT) 결제 시스템입니다. 결제 페이지 제공, 블록체인 입금 확인, 알림 전송만 수행하며 중개 수수료나 서버 내 개인키 보관이 없습니다.',
      nav: {
        security: '보안 원리 및 위변조 방지',
        deploy: '서버 배포 방법',
        setup: '초기 설정 및 수금 모드',
        operations: '일상 운영 도구',
        integration: '웹사이트 연동 방법',
        pro: '무료판 vs Pro판 비교',
        chains: '지원 네트워크 및 환경변수',
        faq: '자주 묻는 질문',
      },
      s1Title: '1. 보안 원리 및 위변조 방지',
      s1Desc: '결제 시스템 선택 시 가장 중요한 두 가지: 서버를 통해 자금이 탈취될 수 있는지, 악의적인 구매자가 가짜 토큰이나 금액 변조로 상품을 받을 수 있는지 설명합니다.',
      s1Sub1: '자금 흐름 및 개인키 제로 구조',
      s1Sub2: '가짜 토큰과 변조를 막는 5단계 검증',
      s2Title: '2. 서버 배포 방법',
      s2Desc: '데이터베이스와 웹 UI가 내장되어 있어 MySQL이나 Redis가 필요하지 않습니다. 환경에 맞는 방식을 선택하세요.',
      tabDocker: '방법 A: Linux 서버 + 자동 HTTPS (권장)',
      tabBinary: '방법 B: 단일 실행 파일 (Windows / Linux)',
      tabCloud: '방법 C: 클라우드 (Railway / Zeabur)',
      dockerPrepTitle: '사전 준비 (2가지):',
      dockerPrep1: '1. Docker가 설치된 서버 (1 vCPU, 512MB RAM이면 충분).',
      dockerPrep2: '2. 본인 도메인(예: pay.yourdomain.com)의 A 레코드를 서버 IP로 연결.',
      dockerCodeTitle: '서버 터미널에서 순서대로 실행',
      dockerAfter: '시작 후 10~20초 뒤에 브라우저에서 https://pay.yourdomain.com 을 열면 초기 설정 마법사가 표시됩니다.',
      binaryDesc: '로컬 테스트나 이미 Nginx / Cloudflare를 운영 중인 서버에 적합합니다.',
      binaryCodeTitle: 'Linux / macOS 실행 예시 (Windows는 mintrail.exe)',
      binaryNote: 'Nginx나 Cloudflare 뒤에서 실행할 경우 MINTRAIL_TRUST_PROXY=true 및 MINTRAIL_BASE_URL을 설정하세요.',
      cloudDesc: '프로젝트 루트의 Dockerfile로 Railway, Zeabur, Render 등에 바로 배포할 수 있습니다:',
      cloudSteps: [
        '저장소를 연결하면 플랫폼이 Dockerfile을 자동 인식합니다.',
        '재배포 시 데이터가 유지되도록 /data 경로에 영구 볼륨을 마운트하세요.',
        'MINTRAIL_BASE_URL 및 MINTRAIL_TRUST_PROXY=true 환경변수를 설정하세요.',
      ],
      s3Title: '3. 초기 설정 및 수금 모드',
      s3Desc: '처음 접속 시 설정 마법사에서 관리자 비밀번호, 상점 이름, 수금 모드 및 네트워크를 설정합니다.',
      multiChainTitle: '멀티체인 수금 (EVM / BSC / TRON / Solana)',
      multiChainDesc: '설정 완료 후 관리자 설정에서 언제든 네트워크를 켜고 끌 수 있습니다:',
      multiChainList: [
        'Base, Arbitrum, Polygon, BSC: 하나의 0x 주소 또는 xPub을 공유합니다.',
        'TRON (TRC-20 USDT): T... 주소를 입력하고 저장하면 결제 화면에 자동 표시됩니다.',
        'Solana (SPL USDC / USDT): Solana 주소를 저장하면 결제 화면에 자동 표시됩니다.',
      ],
      xpubTitle: '독립 주소 모드(xPub) 내보내기 안내',
      xpubDesc: 'xPub은 입금 주소 생성과 조회만 가능하며 출금 권한이 없습니다.',
      s4Title: '4. 일상 운영 및 관리 도구',
      s4Desc: '실제 결제 운영 중 발생하는 상황을 대시보드에서 바로 처리할 수 있습니다.',
      opsCards: [
        { title: '송금했는데 화면이 넘어가지 않는 경우', desc: '구매자가 결제 화면 하단에 TxHash를 붙여넣어 즉시 온체인 영수증을 검증할 수 있습니다.' },
        { title: '거래소 출금 수수료로 인한 소액 부족 입금', desc: '부족 입금이 감지되면 Telegram / Discord로 알림이 전송되며, 관리자 화면에서 수동 완료 처리할 수 있습니다.' },
        { title: 'Telegram 입금 알림 및 조회 명령어', desc: '설정된 관리자 채팅에서 직접 매출과 주문을 조회할 수 있습니다:', tags: ['/today 오늘 매출', '/stats 7일/30일 통계', '/order 주문번호'] },
        { title: '2FA, DB 스냅샷 백업 및 RPC 지연 테스트', desc: 'Google Authenticator 2FA, 온라인 DB 백업(.db), 체인별 RPC 응답 속도 점검을 지원합니다.' },
      ],
      s5Title: '5. 웹사이트 연동 방법',
      s5Desc: '노코드 결제 링크, 임베드 버튼, EPay 호환, REST API 4가지 방식을 지원합니다.',
      int1Title: '방법 1: 결제 링크 (코드 불필요)',
      int1Desc: '관리자 화면에서 상품과 통화(KRW, USD 등 9개 통화 실시간 환율 변환)를 등록하고 링크를 공유하세요.',
      int2Title: '방법 2: 기존 웹페이지에 결제 버튼 삽입',
      int3Title: '방법 3: EPay 호환 인터페이스',
      int3Desc: 'EPay를 지원하는 쇼핑몰이라면 코드 수정 없이 주소, PID, Webhook 시크릿만 입력해 바로 전환할 수 있습니다.',
      int4Title: '방법 4: 개발자 REST API 및 Webhook 서명 검증',
      int4Note: '관리자 주문 상세에서 Webhook 전송 기록(HTTP 상태 및 오류)을 확인하고 즉시 재전송할 수 있습니다.',
      s6Title: '6. 무료판 vs Pro판 비교',
      s6Desc: '핵심 결제, 멀티체인, EPay, Telegram, 2FA, 로컬 집금은 모두 무료입니다. Pro 기능은 동일 실행 파일에서 오프라인 라이선스로 즉시 활성화됩니다.',
      freeTitle: '무료 오픈소스판',
      freeList: ['Base, Arbitrum, Polygon, BSC, TRON, Solana 수금', '단일 주소 및 xPub 독립 주소 (로컬 집금 포함)', '다국어/다통화 환율, 카드 결제 연동, EPay 호환', 'REST API, Webhook 로그/재전송, Telegram / Discord 알림', '2FA 및 SQLite 온라인 백업'],
      proTitle: '상용 Pro판 (영구 라이선스)',
      proList: ['디지털 라이선스 키 자동 발급 풀', '멀티 스토어 브랜드 및 스토어별 Webhook 라우팅', 'SMTP 구독 갱신 알림 이메일 자동 발송', 'PDF 영수증 다운로드 및 화이트라벨'],
      s7Title: '7. 지원 네트워크 및 환경변수',
      thNet: '네트워크',
      thTok: '지원 토큰',
      thConf: '권장 확인 수',
      thNote: '비고',
      s8Title: '8. 자주 묻는 질문',
      faqs: [
        { q: '서버가 해킹당하면 받은 자금을 도난당하나요?', a: '아니요. 서버에는 개인키나 니모닉이 저장되지 않으므로 이미 받은 자금을 출금할 수 없습니다. 입금 주소 변조 방지를 위해 2FA 활성화를 권장합니다.' },
        { q: '출금(집금)을 위해 별도 스크립트를 작성해야 하나요?', a: '단일 주소 모드에서는 집금이 필요 없습니다. xPub 모드에서도 관리자 설정 내 브라우저 로컬 집금 도구를 사용할 수 있으며 니모닉은 서버로 전송되지 않습니다.' },
        { q: '서로 다른 체인의 잔액이 집금 시 하나의 체인으로 합쳐지나요?', a: '아니요. 각 체인은 독립되어 있습니다. 잔액을 하나로 모으려면 각 네트워크에 맞는 거래소 입금 주소를 입력해 집금하세요.' },
      ],
    },
  });

  const SECTIONS = [
    { id: 'security', label: d.nav.security },
    { id: 'deploy', label: d.nav.deploy },
    { id: 'setup', label: d.nav.setup },
    { id: 'operations', label: d.nav.operations },
    { id: 'multi-channel', label: getMultiChannelNavLabel(locale) },
    { id: 'integration', label: d.nav.integration },
    { id: 'pro-guide', label: d.nav.pro },
    { id: 'chains', label: d.nav.chains },
    { id: 'faq', label: d.nav.faq },
  ] as const;

  const CodeBlock = ({ id, title, code }: { id: string; title: string; code: string }) => (
    <div className="overflow-hidden rounded-xl bg-zinc-950 text-zinc-100 dark:border dark:border-zinc-800">
      <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-2.5 text-[11.5px] text-zinc-400">
        <span className="inline-flex items-center gap-1.5 font-mono">
          <Terminal className="h-3.5 w-3.5 text-emerald-400" />
          {title}
        </span>
        <button
          type="button"
          onClick={() => copy(id, code)}
          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-zinc-400 transition-colors hover:text-white"
        >
          {copiedId === id ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" /> {d.copied}
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" /> {d.copy}
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-zinc-950 antialiased selection:bg-zinc-950 selection:text-white dark:bg-[#09090B] dark:text-zinc-100 dark:selection:bg-white dark:selection:text-zinc-950">
      <ScrollProgressBar />

      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/80 backdrop-blur-xl dark:border-zinc-800/70 dark:bg-[#09090B]/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 sm:px-8">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="flex items-center gap-2.5 text-left"
            >
              <MintrailLogo className="h-7 w-7" />
              <span className="text-[16px] font-semibold tracking-[-0.02em] text-zinc-950 dark:text-white">
                Mintrail
              </span>
            </button>
            <span className="hidden text-zinc-300 sm:inline dark:text-zinc-700">/</span>
            <span className="hidden text-[13.5px] text-zinc-500 sm:inline dark:text-zinc-400">
              {d.headerTitle}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
            <a
              href="https://github.com/T5A111/Mintrail"
              target="_blank"
              rel="noreferrer"
              className="ml-1 inline-flex items-center gap-1 rounded-full bg-zinc-950 px-3.5 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <span>GitHub</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-12 sm:px-8 lg:grid-cols-[210px_1fr]">
        <aside className="hidden lg:block">
          <nav className="sticky top-28 space-y-1 border-l border-zinc-200/70 pl-4 dark:border-zinc-800/70">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="block py-1.5 text-[13px] text-zinc-500 transition-colors hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
              >
                {s.label}
              </a>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 space-y-16">
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="border-b border-zinc-200/70 pb-10 dark:border-zinc-800/70"
          >
            <div className="font-mono text-[12px] font-medium text-emerald-600 dark:text-emerald-400">
              {d.badge}
            </div>
            <h1 className="mt-3 text-[32px] font-semibold leading-[1.15] tracking-[-0.035em] text-zinc-950 sm:text-[40px] dark:text-white">
              {d.heroTitle}
            </h1>
            <p className="mt-4 max-w-2xl text-[15.5px] leading-[1.75] text-zinc-500 dark:text-zinc-400">
              {d.heroDesc}
            </p>
          </motion.section>

          <section id="security" className="scroll-mt-24 space-y-6">
            <div>
              <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">{d.s1Title}</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{d.s1Desc}</p>
            </div>
            <div className="space-y-3">
              <h3 className="text-[14px] font-semibold text-zinc-900 dark:text-zinc-200">{d.s1Sub1}</h3>
              <FundFlowDiagram />
            </div>
            <div className="space-y-3 pt-2">
              <h3 className="text-[14px] font-semibold text-zinc-900 dark:text-zinc-200">{d.s1Sub2}</h3>
              <AntiFraudDiagram />
            </div>
          </section>

          <section id="deploy" className="scroll-mt-24 space-y-6 border-t border-zinc-200/70 pt-12 dark:border-zinc-800/70">
            <div>
              <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">{d.s2Title}</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{d.s2Desc}</p>
            </div>
            <DeployFlowDiagram />
            <div className="flex flex-wrap gap-6 border-b border-zinc-200/70 text-[13px] dark:border-zinc-800/70">
              {(
                [
                  { id: 'docker', label: d.tabDocker },
                  { id: 'binary', label: d.tabBinary },
                  { id: 'cloud', label: d.tabCloud },
                ] as const
              ).map((item) => {
                const active = deployTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDeployTab(item.id)}
                    className={`relative pb-3 font-medium transition-colors ${
                      active
                        ? 'text-zinc-950 dark:text-white'
                        : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <motion.span
                        layoutId="docsDeployTab"
                        transition={FAMILY_SPRING}
                        className="absolute inset-x-0 bottom-0 h-[1.5px] bg-zinc-950 dark:bg-white"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {deployTab === 'docker' && (
              <div className="space-y-4">
                <div className="space-y-1.5 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                  <p className="font-semibold text-zinc-950 dark:text-white">{d.dockerPrepTitle}</p>
                  <p>{d.dockerPrep1}</p>
                  <p>{d.dockerPrep2}</p>
                </div>
                <CodeBlock
                  id="deploy-docker"
                  title={d.dockerCodeTitle}
                  code={`cp .env.example .env
# Edit MINTRAIL_DOMAIN=pay.yourdomain.com inside .env
nano .env
docker compose up -d`}
                />
                <p className="text-[13px] text-zinc-500 dark:text-zinc-400">{d.dockerAfter}</p>
              </div>
            )}

            {deployTab === 'binary' && (
              <div className="space-y-4">
                <p className="text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">{d.binaryDesc}</p>
                <CodeBlock
                  id="deploy-binary"
                  title={d.binaryCodeTitle}
                  code={`chmod +x mintrail
./mintrail
# Open http://localhost:8080/setup`}
                />
                <p className="text-[13px] text-zinc-500 dark:text-zinc-400">{d.binaryNote}</p>
              </div>
            )}

            {deployTab === 'cloud' && (
              <div className="space-y-3 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                <p>{d.cloudDesc}</p>
                <ol className="list-decimal space-y-2 pl-5">
                  {d.cloudSteps.map((st) => (
                    <li key={st}>{st}</li>
                  ))}
                </ol>
              </div>
            )}
          </section>

          <section id="setup" className="scroll-mt-24 space-y-6 border-t border-zinc-200/70 pt-12 dark:border-zinc-800/70">
            <div>
              <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">{d.s3Title}</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{d.s3Desc}</p>
            </div>
            <ReceiveModeDiagram />
            <div className="space-y-2 border-t border-zinc-200/70 pt-6 dark:border-zinc-800/70">
              <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white">{d.multiChainTitle}</h3>
              <p className="text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{d.multiChainDesc}</p>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-[13.5px] text-zinc-600 dark:text-zinc-400">
                {d.multiChainList.map((li) => (
                  <li key={li}>{li}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2 border-t border-zinc-200/70 pt-6 dark:border-zinc-800/70">
              <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white">{d.xpubTitle}</h3>
              <p className="text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{d.xpubDesc}</p>
              <div className="mt-4">
                <XPubGuideAccordion />
              </div>
            </div>
          </section>

          <section id="operations" className="scroll-mt-24 space-y-6 border-t border-zinc-200/70 pt-12 dark:border-zinc-800/70">
            <div>
              <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">{d.s4Title}</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{d.s4Desc}</p>
            </div>
            <div className="grid gap-x-10 gap-y-8 border-t border-zinc-200/70 pt-6 md:grid-cols-2 dark:border-zinc-800/70">
              {d.opsCards.map((card) => (
                <div key={card.title}>
                  <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white">{card.title}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{card.desc}</p>
                  {card.tags && (
                    <div className="mt-3 flex flex-wrap gap-3 font-mono text-[11.5px] text-emerald-600 dark:text-emerald-400">
                      {card.tags.map((tg) => (
                        <span key={tg}>{tg}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          <DocsNewFeaturesSection locale={locale} copiedId={copiedId} onCopy={copy} />

          <section id="integration" className="scroll-mt-24 space-y-8 border-t border-zinc-200/70 pt-12 dark:border-zinc-800/70">
            <div>
              <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">{d.s5Title}</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{d.s5Desc}</p>
            </div>

            {/* 3-Minute Practical Integration Playbooks */}
            {(() => {
              const g = pickLocale(locale, {
                en: {
                  heading: '3-Minute Integration Playbooks',
                  sub: 'Pick your stack and copy-paste to start accepting Base USDC / USDT right away.',
                  tCursor: 'Cursor / Claude AI',
                  tNext: 'Next.js App Router',
                  tNewapi: 'NewAPI / OneAPI / Dujiaoka',
                  tHtml: 'HTML / WordPress',
                  cursorDesc:
                    'Paste this prompt into Cursor, Claude Code, or Windsurf. Your AI reads /llms.txt and implements checkout + HMAC webhook verification automatically.',
                  nextDesc:
                    'Create two route handlers in your Next.js App Router project. Set MINTRAIL_BASE_URL, MINTRAIL_API_KEY, and MINTRAIL_WEBHOOK_SECRET in .env.local.',
                  newapiDesc:
                    'Zero code required. Open Payment Settings → EPay in NewAPI, OneAPI, V2Board, or Dujiaoka and fill in these 3 fields:',
                  htmlDesc:
                    'Works on any static landing page, Notion-to-site, or WordPress page without writing backend code.',
                },
                'zh-TW': {
                  heading: '3 分鐘實戰串接教學',
                  sub: '依你的技術棧切換分頁，直接複製貼上即可完成穩定幣收款串接。',
                  tCursor: 'Cursor / Claude AI',
                  tNext: 'Next.js App Router',
                  tNewapi: 'NewAPI / OneAPI / 獨角數卡',
                  tHtml: 'HTML / WordPress',
                  cursorDesc:
                    '直接把下面這段提示詞貼給 Cursor、Claude Code 或 Windsurf，AI 會讀取 /llms.txt 規格並自動寫好下單 API 與 Webhook 驗簽。',
                  nextDesc:
                    '在你的 Next.js 專案新增下單與 Webhook 兩個 Route Handler，並在 .env.local 填入 MINTRAIL_BASE_URL、MINTRAIL_API_KEY 與 MINTRAIL_WEBHOOK_SECRET。',
                  newapiDesc:
                    '完全免寫程式！在 NewAPI、OneAPI、V2Board 或獨角數卡的「易支付（EPay）」設定中照填這 3 欄即可：',
                  htmlDesc:
                    '適合任何靜態官網、部落格或 WordPress，免寫後端程式，貼上兩行 HTML 即可彈出結帳視窗。',
                },
                'zh-CN': {
                  heading: '3 分钟实战对接教程',
                  sub: '按你的技术栈切换标签，直接复制粘贴即可完成稳定币收款接入。',
                  tCursor: 'Cursor / Claude AI',
                  tNext: 'Next.js App Router',
                  tNewapi: 'NewAPI / OneAPI / 独角数卡',
                  tHtml: 'HTML / WordPress',
                  cursorDesc:
                    '直接把下面这段提示词发给 Cursor、Claude Code 或 Windsurf，AI 会读取 /llms.txt 规范并自动写好下单 API 与 Webhook 验签。',
                  nextDesc:
                    '在你的 Next.js 项目新增下单与 Webhook 两个 Route Handler，并在 .env.local 填入 MINTRAIL_BASE_URL、MINTRAIL_API_KEY 与 MINTRAIL_WEBHOOK_SECRET。',
                  newapiDesc:
                    '完全免写代码！在 NewAPI、OneAPI、V2Board 或独角数卡的「易支付（EPay）」设置中照填这 3 项即可：',
                  htmlDesc:
                    '适合任何静态官网、博客或 WordPress，免写后端代码，粘贴两行 HTML 即可弹出结账窗口。',
                },
                ja: {
                  heading: '3 分実践連携ガイド',
                  sub: 'お使いのスタックを選んでコピー＆ペーストするだけですぐに決済を導入できます。',
                  tCursor: 'Cursor / Claude AI',
                  tNext: 'Next.js App Router',
                  tNewapi: 'NewAPI / OneAPI (EPay)',
                  tHtml: 'HTML / WordPress',
                  cursorDesc:
                    'このプロンプトを Cursor や Claude Code に貼り付けるだけで、/llms.txt を読み込んで注文 API と Webhook 検証を自動実装します。',
                  nextDesc:
                    'Next.js の Route Handler を 2 つ作成し、.env.local に MINTRAIL_BASE_URL / MINTRAIL_API_KEY / MINTRAIL_WEBHOOK_SECRET を設定します。',
                  newapiDesc:
                    'コード不要。NewAPI / OneAPI / V2Board などの EPay 設定画面に以下の 3 項目を入力するだけです：',
                  htmlDesc:
                    'バックエンド不要で、静的サイトや WordPress に 2 行貼るだけで決済モーダルを表示できます。',
                },
                ko: {
                  heading: '3분 실전 연동 가이드',
                  sub: '사용 중인 스택을 선택해 복사·붙여넣기만으로 스테이블코인 결제를 연동하세요.',
                  tCursor: 'Cursor / Claude AI',
                  tNext: 'Next.js App Router',
                  tNewapi: 'NewAPI / OneAPI (EPay)',
                  tHtml: 'HTML / WordPress',
                  cursorDesc:
                    '아래 프롬프트를 Cursor나 Claude Code에 붙여넣으면 /llms.txt를 읽어 주문 생성과 Webhook 서명 검증을 자동으로 구현합니다.',
                  nextDesc:
                    'Next.js App Router에 주문 생성 및 Webhook 라우트를 추가하고 .env.local에 환경 변수를 설정하세요.',
                  newapiDesc:
                    '코드 작성 없이 NewAPI, OneAPI, V2Board 등의 EPay 설정 화면에 아래 3개 값만 입력하면 됩니다:',
                  htmlDesc:
                    '백엔드 없이 정적 웹페이지나 WordPress에 2줄만 추가하면 결제 모달이 열립니다.',
                },
              });
              return (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white">{g.heading}</h3>
                    <p className="mt-1 text-[13.5px] text-zinc-500 dark:text-zinc-400">{g.sub}</p>
                  </div>
                  <div className="flex flex-wrap gap-6 border-b border-zinc-200/70 text-[13px] dark:border-zinc-800/70">
                    {(
                      [
                        ['cursor', g.tCursor],
                        ['nextjs', g.tNext],
                        ['newapi', g.tNewapi],
                        ['html', g.tHtml],
                      ] as const
                    ).map(([id, label]) => {
                      const active = guideTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setGuideTab(id)}
                          className={`relative pb-3 font-medium transition-colors ${
                            active
                              ? 'text-zinc-950 dark:text-white'
                              : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                          }`}
                        >
                          {label}
                          {active && (
                            <motion.span
                              layoutId="docsGuideTab"
                              transition={FAMILY_SPRING}
                              className="absolute inset-x-0 bottom-0 h-[1.5px] bg-zinc-950 dark:bg-white"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {guideTab === 'cursor' && (
                    <div className="space-y-3">
                      <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{g.cursorDesc}</p>
                      <CodeBlock
                        id="guide-cursor"
                        title="AI Prompt (Cursor / Claude Code)"
                        code={`Integrate Mintrail stablecoin payments into this project.
Read the full API & webhook spec at: ${origin}/llms.txt

Use env vars (never hardcode keys):
- MINTRAIL_BASE_URL=${origin}
- MINTRAIL_API_KEY
- MINTRAIL_WEBHOOK_SECRET

Implement:
1. POST /api/checkout calling POST \${MINTRAIL_BASE_URL}/api/v1/orders with external_id and amount_usd.
2. POST /api/webhook/mintrail verifying X-Mintrail-Signature (HMAC-SHA256 of "<t>.<rawBody>" with timingSafeEqual) and unlocking the user's plan on event "checkout.completed" (legacy_event "order.paid").`}
                      />
                    </div>
                  )}

                  {guideTab === 'nextjs' && (
                    <div className="space-y-3">
                      <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{g.nextDesc}</p>
                      <CodeBlock
                        id="guide-next-create"
                        title="app/api/checkout/route.ts"
                        code={`import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { userId, amount } = await req.json();
  const res = await fetch(\`\${process.env.MINTRAIL_BASE_URL}/api/v1/orders\`, {
    method: "POST",
    headers: {
      Authorization: \`Bearer \${process.env.MINTRAIL_API_KEY}\`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      external_id: userId,
      title: "Pro Plan",
      amount_usd: String(amount),
      redirect_url: "https://your-app.com/dashboard?paid=1",
    }),
  });
  const order = await res.json();
  return NextResponse.json({ checkout_url: order.checkout_url, order_id: order.id });
}`}
                      />
                      <CodeBlock
                        id="guide-next-wh"
                        title="app/api/webhook/mintrail/route.ts"
                        code={`import crypto from "crypto";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const rawBody = await req.text();
  const sig = req.headers.get("x-mintrail-signature") || "";
  const parts = Object.fromEntries(sig.split(",").map((p) => p.split("=")));
  const expected = crypto
    .createHmac("sha256", process.env.MINTRAIL_WEBHOOK_SECRET!)
    .update(\`\${parts.t}.\${rawBody}\`)
    .digest("hex");

  if (!parts.v1 || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1))) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }
  const payload = JSON.parse(rawBody);
  if (payload.event === "checkout.completed" || payload.legacy_event === "order.paid") {
    // Fulfill order for payload.data.external_id (method: payload.data.payment_method)
  }
  return NextResponse.json({ ok: true });
}`}
                      />
                    </div>
                  )}

                  {guideTab === 'newapi' && (
                    <div className="space-y-3">
                      <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{g.newapiDesc}</p>
                      <div className="grid gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-4 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-950">
                        <div>Gateway URL : {origin}/epay/submit.php</div>
                        <div>Merchant ID : mintrail</div>
                        <div>Merchant Key: &lt;Webhook Secret from Admin → Integration&gt;</div>
                      </div>
                    </div>
                  )}

                  {guideTab === 'html' && (
                    <div className="space-y-3">
                      <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{g.htmlDesc}</p>
                      <CodeBlock
                        id="guide-html"
                        title="index.html / WordPress Custom HTML"
                        code={`<script src="${origin}/embed.js" defer></script>

<button data-mintrail-slug="pro-plan">
  Pay $29 with USDC / USDT
</button>`}
                      />
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="space-y-2 border-t border-zinc-200/70 pt-6 dark:border-zinc-800/70">
              <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white">{d.int1Title}</h3>
              <p className="text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{d.int1Desc}</p>
            </div>

            <div className="space-y-3 border-t border-zinc-200/70 pt-6 dark:border-zinc-800/70">
              <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white">{d.int2Title}</h3>
              <CodeBlock
                id="int-embed"
                title="HTML"
                code={`<script src="${origin}/embed.js" async></script>
<button data-mintrail-link="pro-plan">Buy Now ($29.00)</button>`}
              />
            </div>

            <div className="space-y-2 border-t border-zinc-200/70 pt-6 dark:border-zinc-800/70">
              <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white">{d.int3Title}</h3>
              <p className="text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{d.int3Desc}</p>
              <div className="mt-3 grid gap-1.5 rounded-xl bg-zinc-50 p-4 font-mono text-[12px] text-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-200">
                <div>API URL: {origin}/epay/</div>
                <div>PID: 1001</div>
                <div>KEY: &lt;Webhook Secret from Admin&gt;</div>
              </div>
            </div>

            <div className="space-y-3 border-t border-zinc-200/70 pt-6 dark:border-zinc-800/70">
              <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white">{d.int4Title}</h3>
              <CodeBlock
                id="int-api"
                title="POST /api/v1/orders"
                code={`curl -X POST ${origin}/api/v1/orders \\
  -H "Authorization: Bearer mtr_live_YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"external_id":"ORDER-1001","title":"Annual Plan","amount_usd":"49.00"}'`}
              />
              <CodeBlock
                id="wh-node"
                title="Webhook Verification (Node.js)"
                code={`import crypto from "crypto";
export function verifyMintrailWebhook(secret, header, rawBody) {
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")));
  const expected = crypto.createHmac("sha256", secret).update(\`\${parts.t}.\${rawBody}\`).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1 || ""));
}`}
              />
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400">{d.int4Note}</p>
            </div>
          </section>

          <section id="pro-guide" className="scroll-mt-24 space-y-6 border-t border-zinc-200/70 pt-12 dark:border-zinc-800/70">
            <div>
              <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">{d.s6Title}</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{d.s6Desc}</p>
            </div>
            <div className="grid gap-10 border-t border-zinc-200/70 pt-6 md:grid-cols-2 dark:border-zinc-800/70">
              <div>
                <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white">{d.freeTitle}</h3>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-[13.5px] text-zinc-500 dark:text-zinc-400">
                  {d.freeList.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-zinc-200/70 pt-6 md:border-l md:border-t-0 md:pl-10 md:pt-0 dark:border-zinc-800/70">
                <h3 className="text-[15px] font-semibold text-emerald-600 dark:text-emerald-400">{d.proTitle}</h3>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-[13.5px] text-zinc-600 dark:text-zinc-300">
                  {d.proList.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <section id="chains" className="scroll-mt-24 space-y-6 border-t border-zinc-200/70 pt-12 dark:border-zinc-800/70">
            <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">{d.s7Title}</h2>
            <div className="overflow-x-auto border-y border-zinc-200/80 dark:border-zinc-800/80">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-zinc-200/80 font-mono text-[11.5px] uppercase tracking-wider text-zinc-400 dark:border-zinc-800/80 dark:text-zinc-500">
                  <tr>
                    <th className="py-3.5 pr-4 font-medium">{d.thNet}</th>
                    <th className="px-4 py-3.5 font-medium">{d.thTok}</th>
                    <th className="px-4 py-3.5 font-medium">{d.thConf}</th>
                    <th className="py-3.5 pl-4 font-medium">{d.thNote}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/60 dark:divide-zinc-800/60">
                  <tr>
                    <td className="py-3.5 pr-4 font-medium text-zinc-950 dark:text-white">Base</td>
                    <td className="px-4 py-3.5 font-mono text-zinc-600 dark:text-zinc-300">USDC, USDT</td>
                    <td className="px-4 py-3.5 text-zinc-600 dark:text-zinc-300">2</td>
                    <td className="py-3.5 pl-4 text-zinc-500">EVM · 0x</td>
                  </tr>
                  <tr>
                    <td className="py-3.5 pr-4 font-medium text-zinc-950 dark:text-white">Arbitrum One</td>
                    <td className="px-4 py-3.5 font-mono text-zinc-600 dark:text-zinc-300">USDC, USDT</td>
                    <td className="px-4 py-3.5 text-zinc-600 dark:text-zinc-300">2</td>
                    <td className="py-3.5 pl-4 text-zinc-500">EVM · 0x</td>
                  </tr>
                  <tr>
                    <td className="py-3.5 pr-4 font-medium text-zinc-950 dark:text-white">Polygon PoS</td>
                    <td className="px-4 py-3.5 font-mono text-zinc-600 dark:text-zinc-300">USDC, USDT</td>
                    <td className="px-4 py-3.5 text-zinc-600 dark:text-zinc-300">5</td>
                    <td className="py-3.5 pl-4 text-zinc-500">EVM · 0x</td>
                  </tr>
                  <tr>
                    <td className="py-3.5 pr-4 font-medium text-zinc-950 dark:text-white">BNB Smart Chain (BSC)</td>
                    <td className="px-4 py-3.5 font-mono text-zinc-600 dark:text-zinc-300">USDT, USDC (BEP-20)</td>
                    <td className="px-4 py-3.5 text-zinc-600 dark:text-zinc-300">3</td>
                    <td className="py-3.5 pl-4 text-zinc-500">EVM · 18 decimals</td>
                  </tr>
                  <tr>
                    <td className="py-3.5 pr-4 font-medium text-zinc-950 dark:text-white">TRON</td>
                    <td className="px-4 py-3.5 font-mono text-zinc-600 dark:text-zinc-300">USDT (TRC-20)</td>
                    <td className="px-4 py-3.5 text-zinc-600 dark:text-zinc-300">19</td>
                    <td className="py-3.5 pl-4 text-zinc-500">T... address</td>
                  </tr>
                  <tr>
                    <td className="py-3.5 pr-4 font-medium text-zinc-950 dark:text-white">Solana</td>
                    <td className="px-4 py-3.5 font-mono text-zinc-600 dark:text-zinc-300">USDC, USDT (SPL)</td>
                    <td className="px-4 py-3.5 text-zinc-600 dark:text-zinc-300">Finalized</td>
                    <td className="py-3.5 pl-4 text-zinc-500">SPL address</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <CodeBlock
              id="env-vars"
              title="Environment Variables"
              code={`MINTRAIL_ADDR=":8080"
MINTRAIL_DB="/data/mintrail.db"
MINTRAIL_BASE_URL="https://pay.example.com"
MINTRAIL_TRUST_PROXY="true"
MINTRAIL_MASTER_KEY="<32+ char random secret for encrypting fiat keys>"
MINTRAIL_X402_PRICE_USD="0.10"`}
            />
          </section>

          <section id="faq" className="scroll-mt-24 border-t border-zinc-200/70 pb-16 pt-12 dark:border-zinc-800/70">
            <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">{d.s8Title}</h2>
            <div className="mt-6 divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {d.faqs.map((item) => (
                <div key={item.q} className="py-6">
                  <div className="text-[15px] font-semibold text-zinc-950 dark:text-white">{item.q}</div>
                  <p className="mt-2 text-[14px] leading-relaxed text-zinc-500 dark:text-zinc-400">{item.a}</p>
                </div>
              ))}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
