import { useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ArrowUpRight, Check, Copy, X } from 'lucide-react';
import { api } from '../lib/api';
import { pickLocale, useI18n } from '../lib/i18n';
import { ThemeToggle } from '../components/ThemeToggle';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { MintrailLogo } from '../components/BrandAndChainIcons';
import {
  AmbientOrbs,
  FAMILY_SPRING,
  KineticRailVisual,
  MagneticButton,
  MaskedLine,
  PillarGlyph,
  RailMarquee,
  RollingCounter,
  ScrollManifesto,
  ScrollProgressBar,
  SOFT_SPRING,
  SpringReveal,
} from '../components/LandingMotion';

interface LandingPageProps {
  onNavigate: (path: string) => void;
}

type IntegrateMode = 'ai' | 'link' | 'modal';

const GITHUB_REPO_URL = 'https://github.com/T5A111/Mintrail';
const GITHUB_RELEASES_URL = 'https://github.com/T5A111/Mintrail/releases/latest';
const QUICK_START_CMD =
  'git clone https://github.com/T5A111/Mintrail.git && cd Mintrail && docker compose up -d';

export function LandingPage({ onNavigate }: LandingPageProps) {
  const { locale, t } = useI18n();
  const [proCheckoutUrl, setProCheckoutUrl] = useState<string>('');
  const [proPrice, setProPrice] = useState<string>('');
  const [integrateMode, setIntegrateMode] = useState<IntegrateMode>('ai');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showLegal, setShowLegal] = useState(false);

  // Smooth GPU pointer light field for Hero
  const mouseX = useMotionValue(560);
  const mouseY = useMotionValue(220);
  const spotlightBg = useMotionTemplate`radial-gradient(640px circle at ${mouseX}px ${mouseY}px, rgba(16, 185, 129, 0.085), transparent 72%)`;

  const handleHeroMouseMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  // Sticky Setup section scroll progress filament + dynamic step illumination
  const setupSectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress: setupScroll } = useScroll({
    target: setupSectionRef,
    offset: ['start 0.72', 'end 0.58'],
  });
  const setupTrackScaleY = useSpring(setupScroll, {
    stiffness: 260,
    damping: 32,
  });
  const step1Opacity = useTransform(setupScroll, [0, 0.48, 0.6], [1, 1, 0.4]);
  const step2Opacity = useTransform(setupScroll, [0.32, 0.56, 1], [0.4, 1, 1]);

  const origin = 'https://pay.yourdomain.com';

  useEffect(() => {
    api
      .getPublicConfig()
      .then((cfg) => {
        const url = cfg.pro_checkout_url || '';
        setProCheckoutUrl(url);
        const match = url.match(/\/p\/([a-z0-9-]+)(?:[?#]|$)/i);
        if (match && match[1]) {
          api
            .getPublicLink(match[1])
            .then((lnk) => {
              if (lnk?.amount_usd) {
                setProPrice(lnk.amount_usd.replace(/\.00$/, ''));
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  const copy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const isCJK = locale === 'zh-TW' || locale === 'zh-CN' || locale === 'ja';

  const c = pickLocale(locale, {
    en: {
      navOverview: 'Overview',
      navSetup: 'Setup',
      navPricing: 'Pricing',
      navDocs: 'Docs',
      navBlog: 'Blog',
      heroLine1: 'Your own payment system.',
      heroLine2: 'Settled straight to you.',
      heroBody:
        'Host your own checkout on any small server. Take cards, local wallets, and zero-fee USDC without middleman holds. Start the server, give your AI one sentence, and go live.',
      primaryCta: 'Download on GitHub',
      secondaryCta: 'Documentation',
      railLabels: {
        leftTop: 'Cards & Stripe',
        leftMid: 'USDC (0% fee)',
        leftBot: 'Local Wallets',
        center: 'Your VPS',
        right: 'Your Wallet',
      },
      manifesto: [
        { text: 'Every payment goes ' },
        { text: 'directly into your own wallet or merchant account.', highlight: true },
        { text: ' No platform cuts, no two-week payout delays, and no frozen balances.' },
      ],
      metrics: [
        { value: 0, suffix: '%', label: 'Platform commission' },
        { value: 10, suffix: '+', label: 'Payment rails & chains' },
        { value: 2, suffix: ' min', label: 'Blank server to live' },
      ],
      ledgerHeading: 'Designed for independent software businesses',
      rows: [
        {
          index: '01',
          label: 'Direct ownership',
          lead: 'Zero middleman custody over your revenue.',
          body: 'Mintrail runs on your own VPS and only verifies payments. Your private keys stay offline, and funds settle straight to you.',
        },
        {
          index: '02',
          label: 'Local and global',
          lead: 'Familiar local payments alongside automatic USDC discounts.',
          body: 'Turn on Stripe, PayPal, LINE Pay, ECPay, NewebPay, WeChat Pay, or Alipay whenever needed, and reward buyers who pay with USDC.',
        },
        {
          index: '03',
          label: 'Lightweight single binary',
          lead: 'Database and dashboard compiled into one self-contained executable.',
          body: 'Runs comfortably on a small entry-level VPS with no separate MySQL, PostgreSQL, or Redis containers to maintain.',
        },
      ],
      setupHeading: 'Two steps from blank server to live checkout',
      setupSub: 'No complex config files. Start the server and let your AI handle the rest.',
      step1Title: '01  Start Mintrail on your server',
      step1Body: 'One command starts the payment engine, embedded database, and automatic HTTPS.',
      step2Title: '02  Hand one sentence to your AI',
      step2Body: 'Paste this into Cursor, Claude, or Antigravity to wire up setup and checkout.',
      modes: {
        ai: {
          label: 'AI prompt',
          code: `Connect Mintrail payments to this project.\nRead the setup and integration guide at:\n${origin}/llms.txt`,
        },
        link: {
          label: 'Payment link',
          code: `${origin}/p/annual-plan`,
        },
        modal: {
          label: 'HTML button',
          code: `<script src="${origin}/embed.js" defer></script>\n<button data-mintrail-slug="annual-plan">Buy ($29)</button>`,
        },
      },
      pricingHeading: 'Transparent licensing',
      pricingSub:
        'Core payment infrastructure is free and open source forever. Upgrade once if you run multiple storefronts or automated license fulfillment.',
      freeName: 'Open Source',
      freeMeta: 'Free forever',
      freeItems: [
        'USDC and USDT across Base, Arbitrum, Polygon, BSC, TRON, and Solana',
        'Direct Stripe, PayPal, LINE Pay, ECPay, NewebPay, WeChat Pay, and Alipay',
        'Automatic USDC checkout discount and EPay drop-in compatibility',
        'Built-in AI setup and operations (MCP), Telegram alerts, and 2FA',
      ],
      freeCta: 'Download Open Source',
      proName: 'Pro License',
      proMeta: 'One-time payment',
      proItems: [
        'Everything in Open Source',
        'Clean white-label checkout without Powered by Mintrail',
        'Multiple stores with independent logos, colors, and notifications',
        'Automated license key delivery, PDF receipts, and renewal emails',
      ],
      proCta: 'Purchase Pro License',
      footerNote: 'Self-hosted payment infrastructure',
    },
    'zh-TW': {
      navOverview: '理念',
      navSetup: '串接',
      navPricing: '授權',
      navDocs: '使用說明',
      navBlog: '部落格',
      heroLine1: '你自己的收銀台。',
      heroLine2: '款項直接進你的帳戶。',
      heroBody:
        '裝在自己主機上的收款系統。同時支援本地行動支付、刷卡與零手續費 USDC，沒有平台抽成，也不壓你的貨款。準備好伺服器，跟 AI 說一句話就能接上網站。',
      primaryCta: '前往 GitHub 下載',
      secondaryCta: '閱讀使用說明',
      railLabels: {
        leftTop: '信用卡 / Stripe',
        leftMid: 'USDC (0% 抽成)',
        leftBot: 'LINE Pay / 本地支付',
        center: '你的主機',
        right: '直達你的帳戶',
      },
      manifesto: [
        { text: '買家付出的每一筆款項，都' },
        { text: '直接進入你自己的錢包或商戶號。', highlight: true },
        { text: '沒有平台居中抽成，不用苦等撥款，更不怕帳號被無預警凍結。' },
      ],
      metrics: [
        { value: 0, suffix: '%', label: '平台抽成費用' },
        { value: 10, suffix: '+', label: '支援通道與公鏈' },
        { value: 2, suffix: ' 分鐘', label: '從空主機到上線' },
      ],
      ledgerHeading: '為獨立開發者與自有品牌而設計',
      rows: [
        {
          index: '01',
          label: '資金不經他人手',
          lead: '伺服器只負責核對入帳，不觸碰任何資金。',
          body: '你的私鑰永遠留在自己的錢包中，所有收款直達個人地址或直連商戶號，真正做到零託管風險。',
        },
        {
          index: '02',
          label: '本地與全球並存',
          lead: '買家習慣刷卡或掃碼就開哪種，同時提供 USDC 自動折扣。',
          body: '後台隨時開啟 LINE Pay、綠界、藍新、微信、支付寶或 Stripe；替 USDC 設定專屬折扣，直接把刷卡手續費省下來回饋買家。',
        },
        {
          index: '03',
          label: '輕量單一程式',
          lead: '資料庫與管理後台全部封裝在同一個獨立執行檔內。',
          body: '不需要另外架設 MySQL 或 Redis，一台最入門的小主機兩分鐘就能穩定上線。',
        },
      ],
      setupHeading: '從空主機到開始收錢，只需要兩步',
      setupSub: '沒有繁瑣設定檔。啟動伺服器後，剩下的交給你的 AI 完成。',
      step1Title: '01  在你的伺服器啟動',
      step1Body: '一行指令跑起收款核心、內建資料庫與自動安全憑證。',
      step2Title: '02  跟你的 AI 說一句話',
      step2Body: '把這段話貼給 Cursor、Claude 或 Antigravity，自動完成建站與網站串接。',
      modes: {
        ai: {
          label: 'AI 一句話串接',
          code: `請幫我把 Mintrail 收款接進這個專案。\n建站與串接規格請直接讀取：\n${origin}/llms.txt`,
        },
        link: {
          label: '收款連結',
          code: `${origin}/p/annual-plan`,
        },
        modal: {
          label: '網頁按鈕',
          code: `<script src="${origin}/embed.js" defer></script>\n<button data-mintrail-slug="annual-plan">立即購買 ($29)</button>`,
        },
      },
      pricingHeading: '單純透明的授權',
      pricingSub:
        '所有收款核心能力完全免費開源；當你需要經營多個店舖或自動發送序號時，再一次買斷即可。',
      freeName: '開源免費版',
      freeMeta: '永久免費・不限訂單數',
      freeItems: [
        '6 大網路 USDC 與 USDT 直收，款項直達個人錢包',
        '自由開啟 LINE Pay、綠界、藍新、微信、支付寶、Stripe 與 USDC 折扣',
        '內建 AI 自動建站與營運介面、收款連結與易支付相容接口',
        'Telegram / Discord 即時入帳通知、兩步驟驗證與線上備份',
      ],
      freeCta: '下載開源免費版',
      proName: 'Pro 買斷版',
      proMeta: '一次付費・永久授權',
      proItems: [
        '包含開源免費版所有功能',
        '移除結帳頁底部 Powered by Mintrail 標示',
        '多店舖管理（各自獨立店名、Logo、品牌色與通知網址）',
        '自動發送軟體序號／卡密、PDF 收據下載與到期續費提醒信',
      ],
      proCta: '購買 Pro 授權',
      footerNote: '自架收款基礎設施',
    },
    'zh-CN': {
      navOverview: '理念',
      navSetup: '对接',
      navPricing: '授权',
      navDocs: '使用说明',
      navBlog: '博客',
      heroLine1: '你自己的收银台。',
      heroLine2: '款项直接进你的账户。',
      heroBody:
        '装在自己服务器上的收款系统。同时支持微信、支付宝、国际刷卡与零手续费 USDC，没有平台抽成，也不压你的资金。准备好服务器，跟 AI 说一句话就能接上网站。',
      primaryCta: '前往 GitHub 下载',
      secondaryCta: '阅读使用说明',
      railLabels: {
        leftTop: '微信 / 支付宝',
        leftMid: 'USDC (0% 抽成)',
        leftBot: 'Stripe / 易支付',
        center: '你的服务器',
        right: '直达你的账户',
      },
      manifesto: [
        { text: '买家付出的每一分钱，都' },
        { text: '直接进入你自己的钱包或直连商户号。', highlight: true },
        { text: '没有第三方中转平台抽成，无需等待提现周期，更不怕无故冻结余额。' },
      ],
      metrics: [
        { value: 0, suffix: '%', label: '平台抽成费用' },
        { value: 10, suffix: '+', label: '支持通道与公链' },
        { value: 2, suffix: ' 分钟', label: '从空服务器到上线' },
      ],
      ledgerHeading: '为独立开发者与自有业务而设计',
      rows: [
        {
          index: '01',
          label: '资金直达自己账户',
          lead: '服务器只负责核对入账，不触碰任何资金。',
          body: '你的私钥永远留在自己的钱包中，所有收款直达个人地址或官方直连商户号，真正做到零托管风险。',
        },
        {
          index: '02',
          label: '国内与出海并存',
          lead: '自由开启扫码、刷卡与易支付接口，同时提供 USDC 自动折扣。',
          body: '后台按需启用微信支付、支付宝、Stripe、PayPal 或 LINE Pay；为 USDC 设置专属折扣，把跨境刷卡手续费直接省下来。',
        },
        {
          index: '03',
          label: '轻量单一程序',
          lead: '数据库与管理后台全部内置在同一个独立可执行文件中。',
          body: '无需额外部署 MySQL 或 Redis，一台入门级小服务器两分钟即可稳定运行。',
        },
      ],
      setupHeading: '从空服务器到正式收款，只需两步',
      setupSub: '无需繁琐配置。启动服务器后，剩下的交给你的 AI 完成。',
      step1Title: '01  在服务器启动程序',
      step1Body: '一行命令启动收款服务、内置数据库与自动安全证书。',
      step2Title: '02  跟你的 AI 说一句话',
      step2Body: '把下面这句话贴给 Cursor、Claude 或 Antigravity，自动完成建站与代码对接。',
      modes: {
        ai: {
          label: 'AI 一句话对接',
          code: `请帮我把 Mintrail 收款接进这个项目。\n建站与对接规格请直接读取：\n${origin}/llms.txt`,
        },
        link: {
          label: '收款链接',
          code: `${origin}/p/annual-plan`,
        },
        modal: {
          label: '网页按钮',
          code: `<script src="${origin}/embed.js" defer></script>\n<button data-mintrail-slug="annual-plan">立即购买 ($29)</button>`,
        },
      },
      pricingHeading: '简单透明的授权',
      pricingSub:
        '所有核心收款功能永久免费开源；需要多店铺管理与自动发卡时再一次买断即可。',
      freeName: '开源免费版',
      freeMeta: '永久免费・不限单量',
      freeItems: [
        '6 大网络 USDC 与 USDT 直收，资金直达个人钱包',
        '自由开启微信支付、支付宝、Stripe、PayPal、LINE Pay 与 USDC 折扣',
        '内置 AI 自动建站与运营接口、收款链接及原生易支付兼容接口',
        'Telegram / Discord 实时入账提醒、两步验证与在线备份',
      ],
      freeCta: '下载开源免费版',
      proName: 'Pro 买断版',
      proMeta: '一次付费・永久授权',
      proItems: [
        '包含开源免费版所有功能',
        '隐藏结账页底部 Powered by Mintrail 字样',
        '多店铺管理（各自独立店名、Logo、主题色、易支付与通知地址）',
        '自动发送卡密 / 授权码、PDF 收据下载与到期续费提醒邮件',
      ],
      proCta: '购买 Pro 授权',
      footerNote: '自托管收款基础设施',
    },
    ja: {
      navOverview: '特徴',
      navSetup: '導入',
      navPricing: 'ライセンス',
      navDocs: 'ガイド',
      navBlog: 'ブログ',
      heroLine1: 'あなた自身の決済基盤。',
      heroLine2: '売上は直接あなたの手元へ。',
      heroBody:
        '自分のサーバーで動かす決済システムです。LINE Pay・カード決済と手数料 0% の USDC を同時に受け付け、仲介手数料や出金保留をなくします。サーバーを起動し、AI にひとこと伝えるだけで導入できます。',
      primaryCta: 'GitHub からダウンロード',
      secondaryCta: '導入ガイドを読む',
      railLabels: {
        leftTop: 'カード / Stripe',
        leftMid: 'USDC (手数料 0%)',
        leftBot: 'LINE Pay / 現地決済',
        center: '自社サーバー',
        right: 'あなたの口座へ直着金',
      },
      manifesto: [
        { text: 'すべての支払いは' },
        { text: '直接あなたのウォレットや加盟店口座へ着金します。', highlight: true },
        { text: '第三者による売上の一時預かりや数週間の出金待ち、突然の凍結リスクはありません。' },
      ],
      metrics: [
        { value: 0, suffix: '%', label: 'プラットフォーム手数料' },
        { value: 10, suffix: '+', label: '対応決済・ネットワーク' },
        { value: 2, suffix: ' 分', label: '導入から稼働まで' },
      ],
      ledgerHeading: '個人開発者と自社サービスのための設計',
      rows: [
        {
          index: '01',
          label: '売上の完全な自己管理',
          lead: 'サーバーは入金確認のみ。資金には一切触れません。',
          body: '秘密鍵は常に手元に残したまま、すべての売上が直接あなたの口座やウォレットに着金します。',
        },
        {
          index: '02',
          label: '国内決済と USDC の両立',
          lead: '普段の決済手段と手数料ゼロの USDC 割引をひとつの画面に。',
          body: '管理画面から LINE Pay、Stripe、PayPal などをいつでも有効化でき、USDC 決済に自動割引を設定してカード手数料を抑えられます。',
        },
        {
          index: '03',
          label: '軽量・単一ファイル構成',
          lead: 'データベースも管理画面も 1 つの軽量ファイルに統合。',
          body: 'MySQL や Redis の構築は不要。小さな VPS で 2 分以内に稼働します。',
        },
      ],
      setupHeading: '空のサーバーから 2 ステップで本番稼働',
      setupSub: '複雑な設定は不要です。起動して、あとは AI に任せるだけ。',
      step1Title: '01  サーバーで起動する',
      step1Body: '1 行のコマンドで本体と内蔵データベースを起動します。',
      step2Title: '02  AI にひとこと伝える',
      step2Body: 'Cursor や Claude に貼り付けるだけで初期設定と決済連携が完了します。',
      modes: {
        ai: {
          label: 'AI で連携',
          code: `このプロジェクトに Mintrail 決済を組み込んでください。\n設定・連携ガイド：${origin}/llms.txt`,
        },
        link: {
          label: '決済リンク',
          code: `${origin}/p/annual-plan`,
        },
        modal: {
          label: '埋め込みボタン',
          code: `<script src="${origin}/embed.js" defer></script>\n<button data-mintrail-slug="annual-plan">購入する ($29)</button>`,
        },
      },
      pricingHeading: '明快なライセンス',
      pricingSub:
        'すべての基本決済機能は永年無料のオープンソース。複数店舗やライセンス自動配布が必要な場合のみ買い切りで利用できます。',
      freeName: 'オープンソース版',
      freeMeta: '永年無料',
      freeItems: [
        '6 ネットワークの USDC / USDT 直接受取（手数料 0%）',
        'LINE Pay、Stripe、PayPal、WeChat Pay 連携と USDC 自動割引',
        'AI 初期設定・運用（MCP）、決済リンク、EPay 互換機能',
        'Telegram / Discord 通知、二段階認証、オンラインバックアップ',
      ],
      freeCta: '無料版をダウンロード',
      proName: 'Pro ライセンス',
      proMeta: '買い切り',
      proItems: [
        'オープンソース版の全機能',
        '決済画面の Powered by Mintrail 表記を非表示',
        '複数店舗のロゴ・配色・通知先を個別管理',
        'ライセンスキー自動配布、PDF 領収書、更新リマインダー送信',
      ],
      proCta: 'Pro ライセンスを購入',
      footerNote: 'セルフホスト決済インフラ',
    },
    ko: {
      navOverview: '특징',
      navSetup: '연동',
      navPricing: '라이선스',
      navDocs: '가이드',
      navBlog: '블로그',
      heroLine1: '나만의 결제 인프라.',
      heroLine2: '정산은 곧바로 내 계좌로.',
      heroBody:
        '내 서버에 직접 올려 쓰는 결제 시스템입니다. 카드·현지 결제와 수수료 0% USDC를 함께 받으며 플랫폼 수수료나 정산 지연이 없습니다. 서버를 켜고 AI에게 한마디만 건네면 연동이 끝납니다.',
      primaryCta: 'GitHub에서 다운로드',
      secondaryCta: '사용 가이드 보기',
      railLabels: {
        leftTop: '카드 / Stripe',
        leftMid: 'USDC (0% 수수료)',
        leftBot: 'LINE Pay / 현지결제',
        center: '자체 서버',
        right: '내 지갑으로 직입금',
      },
      manifesto: [
        { text: '모든 결제 대금은 ' },
        { text: '내 개인 지갑이나 가맹점 계좌로 바로 입금됩니다.', highlight: true },
        { text: ' 중간 수수료도, 정산 대기도, 갑작스러운 계정 동결 걱정도 없습니다.' },
      ],
      metrics: [
        { value: 0, suffix: '%', label: '플랫폼 수수료' },
        { value: 10, suffix: '+', label: '지원 결제·네트워크' },
        { value: 2, suffix: '분', label: '서버 시작부터 오픈' },
      ],
      ledgerHeading: '인디 개발자와 자체 서비스를 위한 설계',
      rows: [
        {
          index: '01',
          label: '자금의 직접 소유',
          lead: '서버는 입금 확인만 수행하고 자금에 손을 대지 않습니다.',
          body: '개인키는 항상 내 지갑에 안전하게 보관되며 모든 매출이 곧바로 내 계좌로 정산됩니다.',
        },
        {
          index: '02',
          label: '현지 결제와 글로벌 USDC',
          lead: '익숙한 카드·간편결제와 수수료 없는 USDC 할인을 동시에.',
          body: '관리자 화면에서 Stripe, PayPal, LINE Pay, WeChat Pay 등을 원하는 대로 켜고 USDC 자동 할인으로 카드 수수료를 절감하세요.',
        },
        {
          index: '03',
          label: '가벼운 단일 실행 파일',
          lead: '데이터베이스와 대시보드가 하나의 가벼운 파일에 담겨 있습니다.',
          body: '별도의 MySQL이나 Redis 설치 없이 소형 서버에서도 2분이면 안정적으로 돌아갑니다.',
        },
      ],
      setupHeading: '빈 서버에서 결제 오픈까지 단 두 단계',
      setupSub: '복잡한 설정 없이 서버를 켜고 나머지는 AI에게 맡기세요.',
      step1Title: '01  서버에서 실행하기',
      step1Body: '명령어 한 줄로 결제 엔진과 내장 데이터베이스를 시작합니다.',
      step2Title: '02  AI에게 한마디 건네기',
      step2Body: 'Cursor나 Claude에 붙여넣으면 초기 설정과 코드 연동을 자동으로 마무리합니다.',
      modes: {
        ai: {
          label: 'AI 한 줄 연동',
          code: `이 프로젝트에 Mintrail 결제를 연동해 주세요.\n설정 및 연동 가이드: ${origin}/llms.txt`,
        },
        link: {
          label: '결제 링크',
          code: `${origin}/p/annual-plan`,
        },
        modal: {
          label: '웹 버튼',
          code: `<script src="${origin}/embed.js" defer></script>\n<button data-mintrail-slug="annual-plan">구매하기 ($29)</button>`,
        },
      },
      pricingHeading: '투명한 라이선스',
      pricingSub:
        '모든 핵심 결제 기능은 평생 무료 오픈소스입니다. 멀티 스토어와 자동 코드 발급이 필요할 때만 한 번 구매하세요.',
      freeName: '오픈소스',
      freeMeta: '평생 무료',
      freeItems: [
        '6개 네트워크 USDC / USDT 직접 수취 (수수료 0%)',
        'Stripe, PayPal, LINE Pay, WeChat Pay 연동 및 USDC 자동 할인',
        'AI 초기 설정·운영(MCP), 결제 링크 및 EPay 호환',
        'Telegram / Discord 실시간 알림, 2단계 인증 및 백업',
      ],
      freeCta: '무료 버전 다운로드',
      proName: 'Pro 라이선스',
      proMeta: '1회 구매 영구 사용',
      proItems: [
        '오픈소스 버전의 모든 기능 포함',
        '결제창 하단 Powered by Mintrail 문구 제거',
        '상점별 독립 로고·색상·알림 URL 관리',
        '라이선스 키 자동 발급, PDF 영수증 및 갱신 안내 메일',
      ],
      proCta: 'Pro 라이선스 구매',
      footerNote: '셀프 호스팅 결제 인프라',
    },
  });

  const blogHref =
    locale === 'zh-TW'
      ? '/zh-tw/blog'
      : locale === 'zh-CN'
      ? '/zh-cn/blog'
      : locale === 'ja'
      ? '/ja/blog'
      : locale === 'ko'
      ? '/ko/blog'
      : '/blog';

  return (
    <div className="min-h-screen bg-white text-zinc-950 antialiased selection:bg-zinc-950 selection:text-white dark:bg-[#09090B] dark:text-zinc-100 dark:selection:bg-white dark:selection:text-zinc-950">
      {/* Spring Scroll Progress Bar */}
      <ScrollProgressBar />

      {/* Clean Minimal Floating Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/80 backdrop-blur-xl dark:border-zinc-800/70 dark:bg-[#09090B]/80">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6 sm:px-8">
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            transition={FAMILY_SPRING}
            onClick={() => onNavigate('/')}
            className="flex items-center gap-2.5 text-left"
          >
            <MintrailLogo className="h-7 w-7" />
            <span className="text-[16px] font-semibold tracking-[-0.02em] text-zinc-950 dark:text-white">
              Mintrail
            </span>
          </motion.button>

          <nav className="hidden items-center gap-8 text-[13.5px] text-zinc-500 md:flex dark:text-zinc-400">
            <a href="#features" className="transition-colors hover:text-zinc-950 dark:hover:text-white">
              {c.navOverview}
            </a>
            <a href="#integrate" className="transition-colors hover:text-zinc-950 dark:hover:text-white">
              {c.navSetup}
            </a>
            <a href="#pricing" className="transition-colors hover:text-zinc-950 dark:hover:text-white">
              {c.navPricing}
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/docs')}
              className="transition-colors hover:text-zinc-950 dark:hover:text-white"
            >
              {c.navDocs}
            </button>
            <a
              href={blogHref}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(blogHref);
              }}
              className="transition-colors hover:text-zinc-950 dark:hover:text-white"
            >
              {c.navBlog}
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
            <MagneticButton strength={0.18}>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="ml-1 inline-flex items-center gap-1 rounded-full bg-zinc-950 px-3.5 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                <span>GitHub</span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
              </a>
            </MagneticButton>
          </div>
        </div>
      </header>

      <main>
        {/* 1. Open Airy Hero with Ambient Orbs + Masked Headline + Magnetic CTAs + 3D Interactive Rail Artwork */}
        <section
          onMouseMove={handleHeroMouseMove}
          className="relative overflow-hidden border-b border-zinc-200/70 pb-12 pt-20 sm:pb-16 sm:pt-28 dark:border-zinc-800/70"
        >
          <AmbientOrbs />

          {/* Subtle GPU Pointer Light Field */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ background: spotlightBg }}
          />

          <div className="relative mx-auto max-w-5xl px-6 sm:px-8">
            <div className="max-w-3xl">
              <h1 className="text-[40px] font-semibold leading-[1.06] tracking-[-0.04em] text-zinc-950 sm:text-[60px] lg:text-[70px] dark:text-white">
                <MaskedLine delay={0.02}>{c.heroLine1}</MaskedLine>
                <MaskedLine delay={0.14} className="text-zinc-400 dark:text-zinc-500">
                  {c.heroLine2}
                </MaskedLine>
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.72, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="mt-8 max-w-xl text-[16.5px] leading-[1.75] text-zinc-600 sm:text-[18px] dark:text-zinc-400"
              >
                {c.heroBody}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.72, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
                className="mt-10 flex flex-wrap items-center gap-3.5"
              >
                <MagneticButton>
                  <a
                    href={GITHUB_RELEASES_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-12 items-center justify-center rounded-full bg-zinc-950 px-7 text-[14.5px] font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    {c.primaryCta}
                  </a>
                </MagneticButton>
                <MagneticButton strength={0.15}>
                  <button
                    type="button"
                    onClick={() => onNavigate('/docs')}
                    className="inline-flex h-12 items-center justify-center rounded-full border border-zinc-200 bg-white/80 px-7 text-[14.5px] font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white"
                  >
                    {c.secondaryCta}
                  </button>
                </MagneticButton>
              </motion.div>
            </div>

            {/* Live Direct-Settlement 3D Interactive Kinetic Rail Artwork */}
            <KineticRailVisual labels={c.railLabels} />

            {/* Whisper-Quiet Supported Rails Marquee */}
            <div className="mt-8">
              <RailMarquee />
            </div>
          </div>
        </section>

        {/* 2. Chronicle-Style Scroll-Scrubbed Illuminated Manifesto + Rolling Typographic Metrics */}
        <section className="border-b border-zinc-200/70 px-6 sm:px-8 dark:border-zinc-800/70">
          <div className="mx-auto max-w-5xl">
            <ScrollManifesto segments={c.manifesto} isCJK={isCJK} />

            {/* Clean Typographic Metric Strip (Rolling Spring Numbers, Zero Cards) */}
            <div className="grid grid-cols-1 divide-y divide-zinc-200/70 border-t border-zinc-200/70 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-zinc-800/70 dark:border-zinc-800/70">
              {c.metrics.map((m, idx) => (
                <SpringReveal
                  key={m.label}
                  delay={idx * 0.08}
                  className="py-8 sm:px-8 sm:py-10 first:sm:pl-0 last:sm:pr-0"
                >
                  <div className="font-mono text-[38px] font-semibold leading-none tracking-[-0.04em] text-zinc-950 sm:text-[44px] dark:text-white">
                    <RollingCounter value={m.value} suffix={m.suffix} />
                  </div>
                  <div className="mt-2.5 text-[13.5px] text-zinc-500 dark:text-zinc-400">
                    {m.label}
                  </div>
                </SpringReveal>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Family-Style Staggered Spring Editorial Ledger with Animated Geometric Glyphs */}
        <section id="features" className="border-b border-zinc-200/70 py-20 sm:py-28 dark:border-zinc-800/70">
          <div className="mx-auto max-w-5xl px-6 sm:px-8">
            <SpringReveal>
              <h2 className="text-[14px] font-medium text-zinc-400 dark:text-zinc-500">
                {c.ledgerHeading}
              </h2>
            </SpringReveal>

            <div className="mt-8 divide-y divide-zinc-200/70 border-y border-zinc-200/70 dark:divide-zinc-800/70 dark:border-zinc-800/70">
              {c.rows.map((row, idx) => (
                <SpringReveal key={row.index} delay={idx * 0.08}>
                  <div className="group relative grid gap-6 py-12 sm:py-16 md:grid-cols-12">
                    {/* Expanding spring hairline accent on hover */}
                    <span
                      aria-hidden="true"
                      className="absolute -left-4 inset-y-6 hidden w-[2px] origin-center scale-y-0 rounded-full bg-emerald-500 transition-transform duration-300 ease-out group-hover:scale-y-100 sm:block"
                    />

                    <div className="flex items-center gap-3.5 self-start pt-1 md:col-span-4">
                      <PillarGlyph variant={idx as 0 | 1 | 2} />
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono text-[12px] text-zinc-400 transition-colors group-hover:text-emerald-600 dark:text-zinc-500 dark:group-hover:text-emerald-400">
                          {row.index}
                        </span>
                        <span className="text-[15px] font-medium text-zinc-900 transition-transform duration-300 ease-out group-hover:translate-x-1 dark:text-zinc-200">
                          {row.label}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3 md:col-span-8">
                      <h3 className="text-[22px] font-medium leading-[1.3] tracking-[-0.025em] text-zinc-950 transition-transform duration-300 ease-out group-hover:translate-x-1 sm:text-[26px] dark:text-white">
                        {row.lead}
                      </h3>
                      <p className="max-w-xl text-[15px] leading-[1.75] text-zinc-500 dark:text-zinc-400">
                        {row.body}
                      </p>
                    </div>
                  </div>
                </SpringReveal>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Chronicle-Style Sticky Scroll 2-Step Setup */}
        <section
          id="integrate"
          ref={setupSectionRef}
          className="border-b border-zinc-200/70 py-20 sm:py-32 dark:border-zinc-800/70"
        >
          <div className="mx-auto grid max-w-5xl gap-14 px-6 sm:px-8 lg:grid-cols-12 lg:gap-16">
            {/* Sticky Left Heading + Live Illuminated Vertical Scroll Filament */}
            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-28">
                <SpringReveal>
                  <h2 className="text-[28px] font-semibold leading-[1.18] tracking-[-0.03em] text-zinc-950 sm:text-[34px] dark:text-white">
                    {c.setupHeading}
                  </h2>
                  <p className="mt-4 text-[15px] leading-[1.7] text-zinc-500 dark:text-zinc-400">
                    {c.setupSub}
                  </p>
                </SpringReveal>

                {/* Scroll-linked dynamic step progress indicator */}
                <div className="mt-10 hidden items-center gap-4 lg:flex">
                  <div className="relative h-24 w-[2px] overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <motion.div
                      style={{ scaleY: setupTrackScaleY }}
                      className="h-full w-full origin-top bg-emerald-500"
                    />
                  </div>
                  <div className="flex flex-col justify-between gap-8 font-mono text-[12px]">
                    <motion.span
                      style={{ opacity: step1Opacity }}
                      className="font-medium text-zinc-950 dark:text-white"
                    >
                      01  VPS
                    </motion.span>
                    <motion.span
                      style={{ opacity: step2Opacity }}
                      className="font-medium text-zinc-950 dark:text-white"
                    >
                      02  AI
                    </motion.span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Steps Column */}
            <div className="space-y-12 lg:col-span-7">
              {/* Step 1 */}
              <SpringReveal>
                <div className="border-t border-zinc-200/80 pt-8 dark:border-zinc-800/80">
                  <div className="font-mono text-[13px] font-medium text-zinc-950 dark:text-white">
                    {c.step1Title}
                  </div>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                    {c.step1Body}
                  </p>

                  <div className="mt-6 flex items-start justify-between gap-4 rounded-xl bg-zinc-50 px-5 py-4 font-mono text-[12.5px] leading-relaxed text-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-200">
                    <code className="break-all">
                      <span className="mr-2 select-none text-emerald-600 dark:text-emerald-400">$</span>
                      {QUICK_START_CMD}
                      <motion.span
                        aria-hidden="true"
                        animate={{ opacity: [1, 0, 1] }}
                        transition={{ duration: 1.05, repeat: Infinity, ease: 'linear' }}
                        className="ml-1 inline-block h-3.5 w-[6px] translate-y-[2px] bg-emerald-500/80 align-baseline"
                      />
                    </code>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.88 }}
                      transition={FAMILY_SPRING}
                      onClick={() => copy('step1-cmd', QUICK_START_CMD)}
                      className="shrink-0 rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-200/60 hover:text-zinc-950 dark:hover:bg-zinc-800 dark:hover:text-white"
                      aria-label="Copy command"
                    >
                      {copiedId === 'step1-cmd' ? (
                        <motion.span
                          key="ok1"
                          initial={{ scale: 0.5, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={FAMILY_SPRING}
                          className="block"
                        >
                          <Check className="h-4 w-4 text-emerald-500" />
                        </motion.span>
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </motion.button>
                  </div>
                </div>
              </SpringReveal>

              {/* Step 2 */}
              <SpringReveal delay={0.1}>
                <div className="border-t border-zinc-200/80 pt-8 dark:border-zinc-800/80">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="font-mono text-[13px] font-medium text-zinc-950 dark:text-white">
                      {c.step2Title}
                    </div>
                    <div className="flex items-center gap-5 text-[12.5px]">
                      {(['ai', 'link', 'modal'] as const).map((m) => {
                        const active = integrateMode === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setIntegrateMode(m)}
                            className={`relative pb-1 font-medium transition-colors ${
                              active
                                ? 'text-zinc-950 dark:text-white'
                                : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                            }`}
                          >
                            {c.modes[m].label}
                            {active && (
                              <motion.span
                                layoutId="setupModeLine"
                                transition={FAMILY_SPRING}
                                className="absolute inset-x-0 bottom-0 h-[1.5px] bg-zinc-950 dark:bg-white"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <p className="mt-2 text-[14.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                    {c.step2Body}
                  </p>

                  <motion.div
                    key={integrateMode}
                    initial={{ opacity: 0.45, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={FAMILY_SPRING}
                    className="mt-6 flex items-start justify-between gap-4 rounded-xl bg-zinc-50 px-5 py-4 font-mono text-[12.5px] leading-relaxed text-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-200"
                  >
                    <pre className="overflow-x-auto whitespace-pre-wrap">
                      {c.modes[integrateMode].code}
                    </pre>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.88 }}
                      transition={FAMILY_SPRING}
                      onClick={() => copy('step2-cmd', c.modes[integrateMode].code)}
                      className="shrink-0 rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-200/60 hover:text-zinc-950 dark:hover:bg-zinc-800 dark:hover:text-white"
                      aria-label="Copy snippet"
                    >
                      {copiedId === 'step2-cmd' ? (
                        <motion.span
                          key="ok2"
                          initial={{ scale: 0.5, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={FAMILY_SPRING}
                          className="block"
                        >
                          <Check className="h-4 w-4 text-emerald-500" />
                        </motion.span>
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </motion.button>
                  </motion.div>
                </div>
              </SpringReveal>
            </div>
          </div>
        </section>

        {/* 5. Clean Open Two-Column Licensing with Staggered Spring Choreography */}
        <section id="pricing" className="py-20 sm:py-32">
          <div className="mx-auto max-w-5xl px-6 sm:px-8">
            <SpringReveal>
              <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-zinc-950 sm:text-[36px] dark:text-white">
                {c.pricingHeading}
              </h2>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                {c.pricingSub}
              </p>
            </SpringReveal>

            <div className="mt-14 grid gap-12 border-t border-zinc-200/70 pt-12 md:grid-cols-2 md:gap-16 dark:border-zinc-800/70">
              {/* Free Open Source */}
              <SpringReveal delay={0.05} className="flex flex-col justify-between">
                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[16px] font-medium text-zinc-950 dark:text-white">
                      {c.freeName}
                    </span>
                    <span className="text-[12.5px] text-zinc-400">{c.freeMeta}</span>
                  </div>

                  <div className="mt-5 font-mono text-[52px] font-semibold leading-none tracking-[-0.04em] text-zinc-950 dark:text-white">
                    <RollingCounter value={0} prefix="$" duration={0.6} />
                  </div>

                  <ul className="mt-8 space-y-3.5 text-[14.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {c.freeItems.map((item, idx) => (
                      <motion.li
                        key={item}
                        initial={{ opacity: 0, x: -8 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true, margin: '-40px' }}
                        transition={{ ...SOFT_SPRING, delay: 0.08 + idx * 0.05 }}
                        className="flex items-start gap-2.5"
                      >
                        <Check className="mt-1 h-4 w-4 shrink-0 text-zinc-400" />
                        <span>{item}</span>
                      </motion.li>
                    ))}
                  </ul>
                </div>

                <div className="mt-10">
                  <MagneticButton className="w-full" strength={0.1}>
                    <a
                      href={GITHUB_RELEASES_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-12 w-full items-center justify-center rounded-full border border-zinc-200 bg-white text-[14px] font-medium text-zinc-900 transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:hover:border-zinc-700"
                    >
                      {c.freeCta}
                    </a>
                  </MagneticButton>
                </div>
              </SpringReveal>

              {/* Pro One-Time */}
              <SpringReveal
                delay={0.12}
                className="flex flex-col justify-between border-t border-zinc-200/70 pt-12 md:border-l md:border-t-0 md:pl-16 md:pt-0 dark:border-zinc-800/70"
              >
                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[16px] font-medium text-zinc-950 dark:text-white">
                      {c.proName}
                    </span>
                    <span className="text-[12.5px] text-emerald-600 dark:text-emerald-400">
                      {c.proMeta}
                    </span>
                  </div>

                  <div className="mt-5 font-mono text-[52px] font-semibold leading-none tracking-[-0.04em] text-zinc-950 dark:text-white">
                    {proPrice && !Number.isNaN(Number(proPrice)) ? (
                      <RollingCounter value={Number(proPrice)} prefix="$" duration={0.9} />
                    ) : (
                      <RollingCounter value={29} prefix="$" duration={0.9} />
                    )}
                  </div>

                  <ul className="mt-8 space-y-3.5 text-[14.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {c.proItems.map((item, idx) => (
                      <motion.li
                        key={item}
                        initial={{ opacity: 0, x: -8 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true, margin: '-40px' }}
                        transition={{ ...SOFT_SPRING, delay: 0.14 + idx * 0.05 }}
                        className="flex items-start gap-2.5"
                      >
                        <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>{item}</span>
                      </motion.li>
                    ))}
                  </ul>
                </div>

                <div className="mt-10">
                  <MagneticButton className="w-full" strength={0.1}>
                    <button
                      type="button"
                      onClick={() => {
                        if (!proCheckoutUrl) {
                          onNavigate('/docs#pro-guide');
                          return;
                        }
                        if (proCheckoutUrl.startsWith('/')) {
                          onNavigate(proCheckoutUrl);
                        } else {
                          window.open(proCheckoutUrl, '_blank', 'noopener,noreferrer');
                        }
                      }}
                      className="inline-flex h-12 w-full items-center justify-center rounded-full bg-zinc-950 text-[14px] font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                    >
                      {proCheckoutUrl ? c.proCta : c.secondaryCta}
                    </button>
                  </MagneticButton>
                </div>
              </SpringReveal>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-zinc-200/70 dark:border-zinc-800/70">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-6 py-10 text-[13px] text-zinc-400 sm:flex-row sm:px-8">
          <div className="flex items-center gap-2.5">
            <MintrailLogo className="h-5 w-5" />
            <span className="font-medium text-zinc-800 dark:text-zinc-200">Mintrail</span>
            <span className="text-zinc-300 dark:text-zinc-700">/</span>
            <span>{c.footerNote}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate('/docs')}
              className="transition-colors hover:text-zinc-900 dark:hover:text-white"
            >
              {c.navDocs}
            </button>
            <a
              href={blogHref}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(blogHref);
              }}
              className="transition-colors hover:text-zinc-900 dark:hover:text-white"
            >
              {c.navBlog}
            </a>
            <a
              href="/llms.txt"
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[12px] transition-colors hover:text-zinc-900 dark:hover:text-white"
            >
              llms.txt
            </a>
            <button
              type="button"
              onClick={() => setShowLegal(true)}
              className="transition-colors hover:text-zinc-900 dark:hover:text-white"
            >
              {t('landing.legalLink')}
            </button>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-zinc-900 dark:hover:text-white"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>

      {/* Legal Notice Modal */}
      <AnimatePresence>
        {showLegal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLegal(false)}
              className="fixed inset-0 bg-zinc-950/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={FAMILY_SPRING}
              className="relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                  {t('legal.title')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowLegal(false)}
                  className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-4 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                <div>
                  <h4 className="font-semibold text-zinc-900 dark:text-zinc-100">{t('legal.p1Title')}</h4>
                  <p className="mt-1">{t('legal.p1Body')}</p>
                </div>
                <div>
                  <h4 className="font-semibold text-zinc-900 dark:text-zinc-100">{t('legal.p2Title')}</h4>
                  <p className="mt-1">{t('legal.p2Body')}</p>
                </div>
                <div>
                  <h4 className="font-semibold text-zinc-900 dark:text-zinc-100">{t('legal.p3Title')}</h4>
                  <p className="mt-1">{t('legal.p3Body')}</p>
                </div>
                <div>
                  <h4 className="font-semibold text-zinc-900 dark:text-zinc-100">{t('legal.p4Title')}</h4>
                  <p className="mt-1">{t('legal.p4Body')}</p>
                </div>
              </div>
              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowLegal(false)}
                  className="rounded-full bg-zinc-950 px-5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                >
                  {t('common.close')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
