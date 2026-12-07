import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Cpu,
  Download,
  Layers,
  Link2,
  ShieldCheck,
  Star,
  Terminal,
  Wallet,
  Webhook,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { pickLocale, useI18n } from '../lib/i18n';
import { ThemeToggle } from '../components/ThemeToggle';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { ChainIcon, MintrailLogo } from '../components/BrandAndChainIcons';
import {
  IllustrationCheckout,
  IllustrationEmbedModal,
  IllustrationMultiChain,
  IllustrationSingleBinary,
  IllustrationWebhook,
  IllustrationXPub,
} from '../components/BentoIllustrations';
import { KineticRailBackground } from '../components/HeroInteractiveRail';
import { FundFlowDiagram } from '../components/DocsDiagrams';

interface LandingPageProps {
  onNavigate: (path: string) => void;
}

type IntegrateMode = 'link' | 'modal' | 'ai';

const GITHUB_REPO_URL = 'https://github.com/T5A111/Mintrail';
const GITHUB_RELEASES_URL = 'https://github.com/T5A111/Mintrail/releases';
const QUICK_START_CMD = 'git clone https://github.com/T5A111/Mintrail.git && cd Mintrail && docker compose up -d';

export function LandingPage({ onNavigate }: LandingPageProps) {
  const { locale, t } = useI18n();
  const [proCheckoutUrl, setProCheckoutUrl] = useState<string>('');
  const [proPrice, setProPrice] = useState<string>('');
  const [ghStars, setGhStars] = useState<number | null>(null);
  const [integrateMode, setIntegrateMode] = useState<IntegrateMode>('link');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showLegal, setShowLegal] = useState(false);

  const releaseLabels = pickLocale(locale, {
    en: { nav: 'Releases', cta: 'Download on GitHub' },
    'zh-TW': { nav: 'GitHub 下載', cta: '前往 GitHub 下載' },
    'zh-CN': { nav: 'GitHub 下载', cta: '前往 GitHub 下载' },
    ja: { nav: 'GitHub リリース', cta: 'GitHub からダウンロード' },
    ko: { nav: 'GitHub 릴리스', cta: 'GitHub에서 다운로드' },
  });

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
    fetch('https://api.github.com/repos/T5A111/Mintrail')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.stargazers_count === 'number') {
          setGhStars(data.stargazers_count);
        }
      })
      .catch(() => {});
  }, []);

  const origin = 'https://pay.yourdomain.com';

  const copy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const integrateModes: Record<
    IntegrateMode,
    { label: string; title: string; desc: string; code: string }
  > = pickLocale(locale, {
    en: {
      link: {
        label: 'Payment Link',
        title: 'Create a product and share the URL',
        desc: 'Set an amount and redirect URL in Admin, then share your /p/slug link anywhere.',
        code: `# Create Slug "pro-plan" ($29.00) in Admin
${origin}/p/pro-plan

# Each visit generates an order and redirects after payment`,
      },
      modal: {
        label: 'Embed Modal',
        title: 'Open checkout without leaving your page',
        desc: 'Load /embed.js and add data-mintrail-slug to any button.',
        code: `<script src="${origin}/embed.js" defer></script>

<button data-mintrail-slug="pro-plan">
  Pay with USDC / USDT ($29)
</button>`,
      },
      ai: {
        label: 'AI Assistant',
        title: 'Give /llms.txt to your coding assistant',
        desc: 'Point Cursor, Claude, or Antigravity to /llms.txt to generate order & webhook code.',
        code: `Please integrate Mintrail stablecoin payments into this project.
Read the API and HMAC Webhook specification at:
${origin}/llms.txt`,
      },
    },
    'zh-TW': {
      link: {
        label: '收款連結',
        title: '建立商品後直接分享網址',
        desc: '在後台設定金額與跳轉頁，即可將 /p/slug 連結貼到官網或社群開始收款。',
        code: `# 後台建立 Slug "pro-plan" ($29.00) 後產生固定連結
${origin}/p/pro-plan

# 買家開啟時自動建立獨立訂單，付款完成後導向指定頁面`,
      },
      modal: {
        label: '內嵌彈窗',
        title: '在現有頁面點擊彈出結帳視窗',
        desc: '引入 /embed.js 並替按鈕加上 data-mintrail-slug，無須跳離原本頁面。',
        code: `<script src="${origin}/embed.js" defer></script>

<button data-mintrail-slug="pro-plan">
  以 USDC / USDT 購買 ($29)
</button>`,
      },
      ai: {
        label: 'AI 輔助串接',
        title: '提供 /llms.txt 規格給開發工具',
        desc: '將內建規格網址提供給 Cursor、Claude 或 Antigravity，協助生成建單與 Webhook 驗簽程式碼。',
        code: `請幫我將 Mintrail 穩定幣收款整合進目前的專案。
API 與 HMAC Webhook 規格請讀取：
${origin}/llms.txt`,
      },
    },
    'zh-CN': {
      link: {
        label: '收款链接',
        title: '创建商品后直接分享网址',
        desc: '在后台设置金额与跳转页，即可将 /p/slug 链接贴到官网或社群开始收款。',
        code: `# 后台创建 Slug "pro-plan" ($29.00) 后生成固定链接
${origin}/p/pro-plan

# 买家打开时自动创建独立订单，付款完成后导向指定页面`,
      },
      modal: {
        label: '内嵌弹窗',
        title: '在现有页面点击弹出结账窗口',
        desc: '引入 /embed.js 并为按钮加上 data-mintrail-slug，无需跳离原本页面。',
        code: `<script src="${origin}/embed.js" defer></script>

<button data-mintrail-slug="pro-plan">
  使用 USDC / USDT 购买 ($29)
</button>`,
      },
      ai: {
        label: 'AI 辅助对接',
        title: '提供 /llms.txt 规格给开发工具',
        desc: '将内置规格网址提供给 Cursor、Claude 或 Antigravity，协助生成建单与 Webhook 验签代码。',
        code: `请帮我将 Mintrail 稳定币收款整合进当前项目。
API 与 HMAC Webhook 规格请读取：
${origin}/llms.txt`,
      },
    },
    ja: {
      link: {
        label: '決済リンク',
        title: '商品を作成して URL を共有するだけ',
        desc: '管理画面で金額とリダイレクト先を設定し、/p/slug を共有して受け付けます。',
        code: `# 管理画面で Slug "pro-plan" ($29.00) を作成
${origin}/p/pro-plan`,
      },
      modal: {
        label: '埋め込みモーダル',
        title: '既存ページのまま決済モーダルを表示',
        desc: '/embed.js を読み込み、ボタンに data-mintrail-slug を付与するだけです。',
        code: `<script src="${origin}/embed.js" defer></script>

<button data-mintrail-slug="pro-plan">
  USDC / USDT で購入 ($29)
</button>`,
      },
      ai: {
        label: 'AI 連携',
        title: '/llms.txt 仕様を開発ツールへ渡す',
        desc: 'Cursor や Claude に /llms.txt を渡して注文作成と Webhook 検証コードを生成できます。',
        code: `このプロジェクトに Mintrail ステーブルコイン決済を組み込んでください。
API と Webhook 仕様：${origin}/llms.txt`,
      },
    },
    ko: {
      link: {
        label: '결제 링크',
        title: '상품 생성 후 URL 바로 공유',
        desc: '관리자 화면에서 금액과 리다이렉트 주소를 설정하고 /p/slug 링크를 공유하세요.',
        code: `# 관리자 화면에서 Slug "pro-plan" ($29.00) 생성
${origin}/p/pro-plan`,
      },
      modal: {
        label: '임베드 모달',
        title: '페이지 이동 없이 결제창 열기',
        desc: '/embed.js를 추가하고 버튼에 data-mintrail-slug 속성을 넣으면 됩니다.',
        code: `<script src="${origin}/embed.js" defer></script>

<button data-mintrail-slug="pro-plan">
  USDC / USDT로 결제 ($29)
</button>`,
      },
      ai: {
        label: 'AI 연동',
        title: '개발 도구에 /llms.txt 사양 제공',
        desc: 'Cursor, Claude 등에 /llms.txt를 제공해 주문 생성 및 Webhook 검증 코드를 생성하세요.',
        code: `이 프로젝트에 Mintrail 스테이블코인 결제를 연동해 주세요.
API 및 Webhook 사양: ${origin}/llms.txt`,
      },
    },
  });

  const activeMode = integrateModes[integrateMode];

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur dark:border-zinc-800/80 dark:bg-zinc-950/90">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex items-center gap-3 text-left"
          >
            <MintrailLogo className="h-8 w-8" />
            <span className="text-base font-bold tracking-tight text-zinc-950 dark:text-white">
              Mintrail
            </span>
          </button>

          <nav className="hidden items-center gap-7 text-sm font-medium text-zinc-600 md:flex dark:text-zinc-400">
            <a href="#features" className="transition hover:text-zinc-950 dark:hover:text-white">
              {t('landing.navFeatures')}
            </a>
            <a href="#integrate" className="transition hover:text-zinc-950 dark:hover:text-white">
              {t('landing.navIntegrate')}
            </a>
            <a href="#pricing" className="transition hover:text-zinc-950 dark:hover:text-white">
              {t('landing.navPricing')}
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/docs')}
              className="inline-flex items-center gap-1.5 transition hover:text-zinc-950 dark:hover:text-white"
            >
              <BookOpen className="h-4 w-4" />
              {t('landing.navDocs')}
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <LanguageSwitcher />
            <ThemeToggle />
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-950 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:border-zinc-700 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
              </svg>
              <span>GitHub</span>
              <span className="ml-0.5 inline-flex items-center gap-1 rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-900/15">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {ghStars !== null ? ghStars.toLocaleString() : 'Star'}
              </span>
            </a>
          </div>
        </div>
      </header>

      {/* 1. Full-Viewport Centered Hero with Kinetic Rail Background */}
      <section className="relative flex min-h-[calc(100vh-72px)] flex-col items-center justify-center overflow-hidden border-b border-zinc-200/80 bg-white dark:border-zinc-800/80 dark:bg-zinc-950">
        <KineticRailBackground />

        <div className="relative mx-auto w-full max-w-5xl px-4 py-16 text-center sm:px-6 sm:py-20">
          <div className="mb-8 inline-flex items-center gap-2.5 rounded-full border border-zinc-200 bg-white/90 px-4 py-1.5 text-sm font-medium text-zinc-700 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-300">
            <span className="flex items-center -space-x-1">
              <ChainIcon chainId="base" className="h-5 w-5 rounded-full ring-2 ring-white dark:ring-zinc-900" />
              <ChainIcon chainId="arbitrum" className="h-5 w-5 rounded-full ring-2 ring-white dark:ring-zinc-900" />
              <ChainIcon chainId="polygon" className="h-5 w-5 rounded-full ring-2 ring-white dark:ring-zinc-900" />
            </span>
            <span>{t('landing.badge')}</span>
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-zinc-950 sm:text-6xl lg:text-[68px] lg:leading-[1.12] dark:text-white">
            {t('landing.heroTitle1')}
            <br />
            {t('landing.heroTitle2')}
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-zinc-600 sm:text-lg lg:text-xl dark:text-zinc-400">
            {t('landing.heroDesc')}
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2.5 rounded-xl bg-zinc-950 px-7 py-3.5 text-base font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <Download className="h-4 w-4" />
              {releaseLabels.cta}
              <ArrowRight className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/docs')}
              className="inline-flex items-center gap-2.5 rounded-xl border border-zinc-200 bg-white px-7 py-3.5 text-base font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <BookOpen className="h-4 w-4 text-zinc-500" />
              {t('landing.ctaDocs')}
            </button>
          </div>

          {/* Quick deploy command — fits full command on one line without scrollbar on desktop */}
          <div className="mx-auto mt-10 inline-flex w-fit max-w-full items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/90 px-5 py-3.5 font-mono text-xs text-zinc-700 backdrop-blur sm:text-[13px] dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-300">
            <span className="flex min-w-0 items-center gap-2.5 overflow-x-auto whitespace-nowrap">
              <Terminal className="h-4 w-4 shrink-0 text-emerald-500" />
              <span>{QUICK_START_CMD}</span>
            </span>
            <button
              type="button"
              onClick={() => copy('docker', QUICK_START_CMD)}
              className="shrink-0 rounded-md border border-zinc-200 bg-white px-3 py-1 font-sans text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
            >
              {copiedId === 'docker' ? t('common.copied') : t('common.copy')}
            </button>
          </div>
        </div>

        <a
          href="#features"
          aria-label="Scroll to features"
          className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full p-2 text-zinc-400 transition hover:text-zinc-700 dark:hover:text-zinc-200"
        >
          <ChevronDown className="h-5 w-5 animate-bounce" />
        </a>
      </section>

      {/* 2. Hover-Alive Bento Features */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-10 max-w-xl">
          <h2 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
            {t('landing.bentoTitle')}
          </h2>
          <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
            {t('landing.bentoSub')}
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              Visual: IllustrationXPub,
              title: t('landing.bento1Title'),
              desc: t('landing.bento1Desc'),
            },
            {
              icon: Layers,
              Visual: IllustrationMultiChain,
              title: t('landing.bento2Title'),
              desc: t('landing.bento2Desc'),
            },
            {
              icon: Wallet,
              Visual: IllustrationCheckout,
              title: t('landing.bento4Title'),
              desc: t('landing.bento4Desc'),
            },
            {
              icon: Link2,
              Visual: IllustrationEmbedModal,
              title: t('landing.bento5Title'),
              desc: t('landing.bento5Desc'),
            },
            {
              icon: Webhook,
              Visual: IllustrationWebhook,
              title: t('landing.bento6Title'),
              desc: t('landing.bento6Desc'),
            },
            {
              icon: Cpu,
              Visual: IllustrationSingleBinary,
              title: t('landing.bento3Title'),
              desc: t('landing.bento3Desc'),
            },
          ].map((feat) => {
            const Icon = feat.icon;
            const Visual = feat.Visual;
            return (
              <div
                key={feat.title}
                className="group flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 transition-colors hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700"
              >
                <Visual />
                <div className="mt-4">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                    <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                      {feat.title}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {feat.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2.5 Zero-Custody Security & Fund Flow Visual */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">
              {pickLocale(locale, {
                en: 'Why the server can never touch your funds',
                'zh-TW': '為什麼伺服器碰不到你的資金？',
                'zh-CN': '为什么服务器碰不到你的资金？',
                ja: 'サーバーが資金に触れられない理由',
                ko: '서버가 자금에 접근할 수 없는 이유',
              })}
            </h2>
            <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
              {pickLocale(locale, {
                en: 'Payments go directly to your own wallet or exchange. Mintrail only reads public blockchain records and notifies your site.',
                'zh-TW': '買家付款直接進入你的個人錢包或交易所，Mintrail 只負責核對公開鏈上紀錄並通知發貨。',
                'zh-CN': '买家付款直接进入你的个人钱包或交易所，Mintrail 只负责核对公开链上记录并通知发货。',
                ja: '支払いは直接あなたのウォレットや取引所へ届きます。Mintrailは公開ブロックチェーンの着金を確認して通知するだけです。',
                ko: '결제 대금은 본인 지갑이나 거래소로 직접 입금됩니다. Mintrail은 공개 블록체인 기록만 확인하고 알림을 보냅니다.',
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/docs')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <BookOpen className="h-3.5 w-3.5" />
            {pickLocale(locale, {
              en: 'Read Security & Deployment Guide',
              'zh-TW': '閱讀完整安全與部署說明',
              'zh-CN': '阅读完整安全与部署说明',
              ja: 'セキュリティと導入ガイドを読む',
              ko: '보안 및 배포 가이드 보기',
            })}
          </button>
        </div>
        <FundFlowDiagram compact />
      </section>

      {/* 3. Interactive 3-Mode Integration Switcher */}
      <section id="integrate" className="border-y border-zinc-200/80 bg-white py-16 dark:border-zinc-800/80 dark:bg-[#0D0E11]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">{t('landing.integrateTitle')}</h2>
              <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                {t('landing.integrateSub')}
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100/80 p-1 dark:border-zinc-800 dark:bg-zinc-900">
              {(['link', 'modal', 'ai'] as const).map((m) => {
                const active = integrateMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setIntegrateMode(m)}
                    className={`relative rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active ? 'text-zinc-950 dark:text-white' : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="integrateModePill"
                        transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                        className="absolute inset-0 rounded-md bg-white shadow-sm dark:bg-zinc-800"
                      />
                    )}
                    <span className="relative z-10">{integrateModes[m].label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={integrateMode}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="grid items-center gap-6 rounded-xl border border-zinc-200 bg-zinc-50/70 p-6 lg:grid-cols-12 dark:border-zinc-800 dark:bg-zinc-950/60"
            >
              <div className="space-y-2 lg:col-span-5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <Code2 className="h-3.5 w-3.5" />
                  {activeMode.label}
                </div>
                <h3 className="text-lg font-semibold text-zinc-950 dark:text-white">
                  {activeMode.title}
                </h3>
                <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {activeMode.desc}
                </p>
              </div>

              <div className="relative overflow-hidden rounded-lg bg-zinc-950 p-4 text-zinc-100 lg:col-span-7">
                <button
                  type="button"
                  onClick={() => copy('integrate', activeMode.code)}
                  className="absolute right-3 top-3 inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  {copiedId === 'integrate' ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" /> {t('common.copied')}
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> {t('common.copy')}
                    </>
                  )}
                </button>
                <pre className="overflow-x-auto pr-16 font-mono text-xs leading-relaxed">
                  <code>{activeMode.code}</code>
                </pre>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* 4. Clean Open-Core Pricing */}
      <section id="pricing" className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="mb-10 text-center">
          <h2 className="text-2xl font-bold tracking-tight">{t('landing.pricingTitle')}</h2>
          <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
            {t('landing.pricingSub')}
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-7 dark:border-zinc-800 dark:bg-zinc-900/70">
            <div>
              <span className="rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                {t('landing.freeBadge')}
              </span>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold">$0</span>
                <span className="text-xs text-zinc-400">{t('landing.freeSub')}</span>
              </div>
              <ul className="mt-6 space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                {pickLocale(locale, {
                  en: [
                    'Single-address & xPub dual receiving modes (with local sweep)',
                    'Base / Arbitrum / Polygon / BSC / TRON / Solana USDC & USDT',
                    'Setup wizard, payment links, embed modal & EPay compatibility',
                    'REST API, signed Webhooks, Telegram / Discord alerts & 2FA',
                  ],
                  'zh-TW': [
                    '單一地址與 xPub 雙模式收款（含瀏覽器本機歸集工具）',
                    'Base / Arbitrum / Polygon / BSC / TRON / Solana 多鏈收款',
                    '網頁設定精靈、多幣別收款連結、內嵌彈窗與 EPay 相容介面',
                    'REST API、Webhook 投遞紀錄、Telegram 通知與 2FA 驗證',
                  ],
                  'zh-CN': [
                    '单一地址与 xPub 双模式收款（含浏览器本机归集工具）',
                    'Base / Arbitrum / Polygon / BSC / TRON / Solana 多链收款',
                    '网页设置向导、多币种收款链接、内嵌弹窗与 EPay 兼容接口',
                    'REST API、Webhook 投递记录、Telegram 通知与 2FA 验证',
                  ],
                  ja: [
                    '単一アドレス & xPub 独立アドレス（ローカル集約付き）',
                    'Base / Arbitrum / Polygon / BSC / TRON / Solana 対応',
                    '設定ウィザード、決済リンク、埋め込みモーダル、EPay 互換',
                    'REST API、署名付き Webhook、Telegram 通知、2FA 認証',
                  ],
                  ko: [
                    '단일 주소 및 xPub 독립 주소 모드 (로컬 집금 포함)',
                    'Base / Arbitrum / Polygon / BSC / TRON / Solana 멀티체인 지원',
                    '설정 마법사, 결제 링크, 임베드 모달 및 EPay 호환',
                    'REST API, 서명된 Webhook, Telegram 알림 및 2FA 인증',
                  ],
                }).map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-8 block w-full rounded-lg border border-zinc-200 py-2.5 text-center text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-white dark:hover:bg-zinc-800"
            >
              {t('landing.freeBtn')}
            </a>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-zinc-950 bg-white p-7 dark:border-zinc-200 dark:bg-zinc-900">
            <div>
              <span className="rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {t('landing.proBadge')}
              </span>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold">{proPrice ? `$${proPrice}` : '$29'}</span>
                <span className="text-xs text-zinc-400">{t('landing.proSub')}</span>
              </div>
              <ul className="mt-6 space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                {pickLocale(locale, {
                  en: [
                    'Includes all Free Open-Source Edition features',
                    'White-label checkout (removes Powered by Mintrail)',
                    'Multi-store branding, License Key fulfillment & PDF receipts',
                    'Automated subscription renewal reminders via SMTP',
                  ],
                  'zh-TW': [
                    '包含所有開源免費版功能',
                    '移除結帳頁 Powered by Mintrail 標示',
                    '多店鋪管理、自動發卡 / 序號池與 PDF 商業收據',
                    '訂閱續費提醒與自動化通知信件',
                  ],
                  'zh-CN': [
                    '包含所有开源免费版功能',
                    '移除结账页 Powered by Mintrail 标识',
                    '多店铺管理、自动发卡 / 序列号池与 PDF 商业收据',
                    '订阅续费提醒与自动化通知邮件',
                  ],
                  ja: [
                    '無料オープンソース版の全機能を含む',
                    '決済画面の Powered by Mintrail 表記を削除',
                    'マルチストア、ライセンスキー自動配布、PDF 領収書',
                    'SMTP によるサブスクリプション更新リマインダー',
                  ],
                  ko: [
                    '무료 오픈소스판의 모든 기능 포함',
                    '결제 화면의 Powered by Mintrail 표기 제거',
                    '멀티 스토어, 라이선스 키 자동 발급 및 PDF 영수증',
                    'SMTP 기반 구독 갱신 알림 이메일 자동 발송',
                  ],
                }).map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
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
              className="mt-8 w-full rounded-lg bg-zinc-950 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {proCheckoutUrl ? t('landing.proBuyBtn') : t('landing.proDocsBtn')}
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-200/80 py-8 text-xs text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <MintrailLogo className="h-5 w-5" />
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">Mintrail</span>
            <span>· Non-Custodial Stablecoin Payment Gateway</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <button
              type="button"
              onClick={() => setShowLegal(true)}
              className="hover:text-emerald-500"
            >
              {t('landing.legalLink')}
            </button>
            <a href="/llms.txt" target="_blank" rel="noreferrer" className="font-mono hover:text-emerald-500">
              /llms.txt
            </a>
            <button type="button" onClick={() => onNavigate('/docs')} className="hover:text-emerald-500">
              {t('common.docs')}
            </button>
            <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" className="hover:text-emerald-500">
              GitHub
            </a>
          </div>
        </div>
      </footer>

      {/* Legal Notice & Disclaimer Modal */}
      <AnimatePresence>
        {showLegal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLegal(false)}
              className="fixed inset-0 bg-zinc-950/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                  {t('legal.title')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowLegal(false)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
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
                  className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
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
