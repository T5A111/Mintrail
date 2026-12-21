import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Copy, Rss, Terminal } from 'lucide-react';
import { MintrailLogo } from '../components/BrandAndChainIcons';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { ThemeToggle } from '../components/ThemeToggle';
import { FAMILY_SPRING, ScrollProgressBar, SpringReveal } from '../components/LandingMotion';
import { pickLocale, useI18n, type Locale } from '../lib/i18n';

interface ComparisonRow {
  feature: string;
  mintrail: string;
  other: string;
}

interface Section {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  code_title?: string;
  code?: string;
}

interface FAQItem {
  question: string;
  answer: string;
}

interface AlternateLink {
  lang: string;
  hreflang: string;
  label: string;
  path: string;
}

interface SeoPageDTO {
  path: string;
  slug?: string;
  category: string;
  lang?: string;
  title: string;
  description: string;
  badge: string;
  headline: string;
  subtitle: string;
  updated_at: string;
  tags?: string[];
  alternates?: AlternateLink[];
  competitor_name?: string;
  comparison_rows?: ComparisonRow[];
  sections?: Section[];
  faqs?: FAQItem[];
}

interface Props {
  pathname: string;
  onNavigate: (path: string) => void;
}

function localePrefix(loc: Locale): string {
  switch (loc) {
    case 'zh-TW':
      return '/zh-tw';
    case 'zh-CN':
      return '/zh-cn';
    case 'ja':
      return '/ja';
    case 'ko':
      return '/ko';
    default:
      return '';
  }
}

function getBootstrappedSeoPage(pathname: string): SeoPageDTO | null {
  const win = window as unknown as { __MINTRAIL_SEO_BOOTSTRAP__?: { page?: SeoPageDTO } };
  const candidate = win.__MINTRAIL_SEO_BOOTSTRAP__?.page;
  if (candidate && candidate.path === pathname) {
    return candidate;
  }
  return null;
}

export function SeoArticlePage({ pathname, onNavigate }: Props) {
  const { locale, setLocale } = useI18n();
  const initialBoot = getBootstrappedSeoPage(pathname);
  const [page, setPage] = useState<SeoPageDTO | null>(initialBoot);
  const [allPages, setAllPages] = useState<SeoPageDTO[]>([]);
  const [loading, setLoading] = useState(!initialBoot);
  const [notFound, setNotFound] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [hubTab, setHubTab] = useState<'all' | 'blog' | 'vs' | 'guides'>('all');
  const prevLocaleRef = useRef<Locale>(locale);

  useEffect(() => {
    let active = true;
    const boot = getBootstrappedSeoPage(pathname);
    if (boot) {
      setPage(boot);
      setLoading(false);
      setNotFound(false);
      document.title = boot.title;
    } else {
      setLoading(true);
      setNotFound(false);
    }
    fetch(`/api/v1/public/seo/page?path=${encodeURIComponent(pathname)}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.json() as Promise<{ page: SeoPageDTO; pages: SeoPageDTO[] }>;
      })
      .then((data) => {
        if (!active) return;
        setPage(data.page);
        setAllPages(data.pages || []);
        document.title = data.page.title;
        if (
          data.page.lang &&
          (['en', 'zh-TW', 'zh-CN', 'ja', 'ko'] as string[]).includes(data.page.lang)
        ) {
          const pageLoc = data.page.lang as Locale;
          prevLocaleRef.current = pageLoc;
          if (pageLoc !== locale) {
            setLocale(pageLoc);
          }
        }
      })
      .catch(() => {
        if (active && !boot) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    if (prevLocaleRef.current === locale) return;
    prevLocaleRef.current = locale;
    if (!page || !page.alternates || page.alternates.length === 0) return;
    const target = page.alternates.find((a) => a.lang === locale);
    if (target && target.path !== page.path) {
      onNavigate(target.path);
    }
  }, [locale, page, onNavigate]);

  const copyCode = (idx: number, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  const ui = pickLocale(locale, {
    en: {
      backHome: 'Home',
      backBlog: 'All Articles',
      headerTitle: 'Blog',
      tabAll: 'All',
      tabArticles: 'Articles',
      tabVs: 'Comparisons',
      tabGuides: 'Developer Guides',
      updated: 'Updated',
      faqTitle: 'Frequently Asked Questions',
      ctaTitle: 'Ready to run your own payment system?',
      ctaDesc: 'Deploy on your own server in 2 minutes. Zero platform cuts, settled straight to your account.',
      ctaGithub: 'Download on GitHub',
      ctaDocs: 'Documentation',
      copy: 'Copy',
      copied: 'Copied',
    },
    'zh-TW': {
      backHome: '首頁',
      backBlog: '全部文章',
      headerTitle: '部落格',
      tabAll: '全部',
      tabArticles: '技術文章',
      tabVs: '競品對比',
      tabGuides: '開發指南',
      updated: '更新於',
      faqTitle: '常見問題',
      ctaTitle: '準備好架設你自己的收銀台了嗎？',
      ctaDesc: '兩分鐘部署到自己的主機，沒有平台抽成，每一筆款項直達你的帳戶。',
      ctaGithub: '前往 GitHub 下載',
      ctaDocs: '閱讀使用說明',
      copy: '複製',
      copied: '已複製',
    },
    'zh-CN': {
      backHome: '首页',
      backBlog: '全部文章',
      headerTitle: '博客',
      tabAll: '全部',
      tabArticles: '技术文章',
      tabVs: '竞品对比',
      tabGuides: '开发指南',
      updated: '更新于',
      faqTitle: '常见问题',
      ctaTitle: '准备好搭建你自己的收银台了吗？',
      ctaDesc: '两分钟部署到自己的服务器，没有平台抽成，每一笔款项直达你的账户。',
      ctaGithub: '前往 GitHub 下载',
      ctaDocs: '阅读使用说明',
      copy: '复制',
      copied: '已复制',
    },
    ja: {
      backHome: 'ホーム',
      backBlog: '記事一覧',
      headerTitle: 'ブログ',
      tabAll: 'すべて',
      tabArticles: '記事',
      tabVs: '比較',
      tabGuides: '開発ガイド',
      updated: '更新日',
      faqTitle: 'よくある質問',
      ctaTitle: 'あなた自身の決済基盤を始めませんか？',
      ctaDesc: '自分のサーバーに 2 分でデプロイ。仲介手数料ゼロで売上は直接あなたの手元へ。',
      ctaGithub: 'GitHub からダウンロード',
      ctaDocs: '使用ガイド',
      copy: 'コピー',
      copied: 'コピー済',
    },
    ko: {
      backHome: '홈',
      backBlog: '전체 글',
      headerTitle: '블로그',
      tabAll: '전체',
      tabArticles: '아티클',
      tabVs: '비교',
      tabGuides: '개발자 가이드',
      updated: '업데이트',
      faqTitle: '자주 묻는 질문',
      ctaTitle: '나만의 결제 인프라를 시작해 보세요',
      ctaDesc: '내 서버에 2분 만에 배포하고 수수료 없이 내 지갑으로 바로 정산받으세요.',
      ctaGithub: 'GitHub에서 다운로드',
      ctaDocs: '사용 가이드',
      copy: '복사',
      copied: '복사됨',
    },
  });

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm text-zinc-400 dark:bg-[#09090B] dark:text-zinc-500">
        Loading...
      </div>
    );
  }

  if (notFound || !page) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white px-4 text-center dark:bg-[#09090B]">
        <h1 className="text-2xl font-semibold text-zinc-950 dark:text-white">Page Not Found</h1>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 rounded-full bg-zinc-950 px-5 py-2 text-sm font-medium text-white dark:bg-white dark:text-zinc-950"
        >
          <ArrowLeft className="h-4 w-4" />
          {ui.backHome}
        </button>
      </div>
    );
  }

  const activeLang = page.lang || locale;
  const vsPages = allPages.filter((p) => p.category === 'vs' && (p.lang || 'en') === activeLang);
  const guidePages = allPages.filter((p) => p.category === 'guides' && (p.lang || 'en') === activeLang);
  const blogPagesInLang = allPages.filter((p) => p.category === 'blog' && (p.lang || 'en') === activeLang);
  const blogHubPath = `${localePrefix(locale)}/blog`;

  const isHub = page.category.startsWith('hub-');
  const hubItems =
    page.category === 'hub-blog'
      ? hubTab === 'blog'
        ? blogPagesInLang
        : hubTab === 'vs'
        ? vsPages
        : hubTab === 'guides'
        ? guidePages
        : [...blogPagesInLang, ...vsPages, ...guidePages]
      : page.category === 'hub-guides'
      ? guidePages
      : page.category === 'hub-vs'
      ? vsPages
      : [];

  return (
    <div className="min-h-screen bg-white text-zinc-950 antialiased selection:bg-zinc-950 selection:text-white dark:bg-[#09090B] dark:text-zinc-100 dark:selection:bg-white dark:selection:text-zinc-950">
      <ScrollProgressBar />

      {/* Unified Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/80 backdrop-blur-xl dark:border-zinc-800/70 dark:bg-[#09090B]/80">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6 sm:px-8">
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
            <span className="text-zinc-300 dark:text-zinc-700">/</span>
            <button
              type="button"
              onClick={() => onNavigate(isHub ? '/' : blogHubPath)}
              className="inline-flex items-center gap-1 text-[13.5px] text-zinc-500 transition-colors hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
            >
              {!isHub && <ArrowLeft className="h-3.5 w-3.5" />}
              <span>{isHub ? ui.headerTitle : ui.backBlog}</span>
            </button>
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

      <main className="mx-auto max-w-4xl px-6 py-16 sm:px-8 sm:py-20">
        {/* Clean Editorial Header (Zero Pill Badges) */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="border-b border-zinc-200/70 pb-10 dark:border-zinc-800/70"
        >
          <div className="flex flex-wrap items-center gap-3 font-mono text-[12px] text-zinc-400 dark:text-zinc-500">
            <span className="font-medium text-emerald-600 dark:text-emerald-400">{page.badge}</span>
            <span>/</span>
            <span>
              {ui.updated} {page.updated_at}
            </span>
          </div>

          <h1 className="mt-4 text-[32px] font-semibold leading-[1.15] tracking-[-0.035em] text-zinc-950 sm:text-[44px] dark:text-white">
            {page.headline}
          </h1>

          <p className="mt-5 max-w-2xl text-[16px] leading-[1.75] text-zinc-500 dark:text-zinc-400">
            {page.subtitle}
          </p>

          {page.tags && page.tags.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11.5px] text-zinc-400 dark:text-zinc-500">
              {page.tags.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </div>
          )}
        </motion.div>

        {/* Blog Hub Editorial List (Zero Nested Cards) */}
        {isHub && (
          <section className="mt-10">
            {page.category === 'hub-blog' && (
              <div className="flex flex-wrap items-center gap-6 border-b border-zinc-200/70 pb-3 text-[13.5px] dark:border-zinc-800/70">
                {(
                  [
                    { id: 'all', label: `${ui.tabAll} (${blogPagesInLang.length + vsPages.length + guidePages.length})` },
                    { id: 'blog', label: `${ui.tabArticles} (${blogPagesInLang.length})` },
                    { id: 'vs', label: `${ui.tabVs} (${vsPages.length})` },
                    { id: 'guides', label: `${ui.tabGuides} (${guidePages.length})` },
                  ] as const
                ).map((tab) => {
                  const active = hubTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setHubTab(tab.id)}
                      className={`relative pb-3 -mb-[13px] font-medium transition-colors ${
                        active
                          ? 'text-zinc-950 dark:text-white'
                          : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                      }`}
                    >
                      {tab.label}
                      {active && (
                        <motion.span
                          layoutId="blogHubTabLine"
                          transition={FAMILY_SPRING}
                          className="absolute inset-x-0 bottom-0 h-[1.5px] bg-zinc-950 dark:bg-white"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {hubItems.map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.path);
                  }}
                  className="group relative block py-8 transition-colors"
                >
                  <span
                    aria-hidden="true"
                    className="absolute -left-4 inset-y-6 hidden w-[2px] origin-center scale-y-0 rounded-full bg-emerald-500 transition-transform duration-300 ease-out group-hover:scale-y-100 sm:block"
                  />
                  <div className="flex items-center justify-between gap-3 font-mono text-[11.5px] text-zinc-400 dark:text-zinc-500">
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">{item.badge}</span>
                    <span>{item.updated_at}</span>
                  </div>
                  <h2 className="mt-2.5 text-[20px] font-semibold tracking-[-0.02em] text-zinc-950 transition-transform duration-300 ease-out group-hover:translate-x-1 group-hover:text-emerald-600 dark:text-white dark:group-hover:text-emerald-400">
                    {item.headline}
                  </h2>
                  <p className="mt-2 max-w-2xl text-[14.5px] leading-[1.7] text-zinc-500 dark:text-zinc-400">
                    {item.description}
                  </p>
                </a>
              ))}
            </div>
          </section>
        )}

        {/* Comparison Table (Clean Hairline Typography) */}
        {page.comparison_rows && page.comparison_rows.length > 0 && (
          <SpringReveal className="mt-12">
            <div className="overflow-x-auto border-y border-zinc-200/80 dark:border-zinc-800/80">
              <table className="w-full text-left text-[14px]">
                <thead className="border-b border-zinc-200/80 text-[12px] font-mono uppercase tracking-wider text-zinc-400 dark:border-zinc-800/80 dark:text-zinc-500">
                  <tr>
                    <th className="py-4 pr-6 font-medium">Capability</th>
                    <th className="px-4 py-4 font-semibold text-emerald-600 dark:text-emerald-400">Mintrail</th>
                    <th className="py-4 pl-4 font-medium">{page.competitor_name || 'Alternative'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/60 dark:divide-zinc-800/60">
                  {page.comparison_rows.map((row) => (
                    <tr key={row.feature}>
                      <td className="py-4 pr-6 font-medium text-zinc-950 dark:text-zinc-100">{row.feature}</td>
                      <td className="px-4 py-4 font-medium text-emerald-700 dark:text-emerald-300">{row.mintrail}</td>
                      <td className="py-4 pl-4 text-zinc-500 dark:text-zinc-400">{row.other}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SpringReveal>
        )}

        {/* Article Body Sections */}
        {page.sections && page.sections.length > 0 && (
          <div className="mt-12 space-y-12">
            {page.sections.map((sec, idx) => (
              <section key={sec.heading || idx} className="space-y-4">
                {sec.heading && (
                  <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">
                    {sec.heading}
                  </h2>
                )}
                {sec.paragraphs?.map((p) => (
                  <p key={p} className="text-[15.5px] leading-[1.85] text-zinc-600 dark:text-zinc-300">
                    {p}
                  </p>
                ))}
                {sec.bullets && sec.bullets.length > 0 && (
                  <ul className="space-y-2.5 border-l-2 border-zinc-200 pl-5 text-[15px] leading-relaxed text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
                    {sec.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2.5">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {sec.code && (
                  <div className="overflow-hidden rounded-xl bg-zinc-950 text-zinc-100 dark:border dark:border-zinc-800">
                    <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-2.5 text-[11.5px] text-zinc-400">
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                        {sec.code_title || 'Code'}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyCode(idx, sec.code!)}
                        className="inline-flex items-center gap-1 text-[11.5px] text-zinc-400 transition-colors hover:text-white"
                      >
                        {copiedIdx === idx ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedIdx === idx ? ui.copied : ui.copy}
                      </button>
                    </div>
                    <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed">{sec.code}</pre>
                  </div>
                )}
              </section>
            ))}
          </div>
        )}

        {/* Editorial FAQ List (Zero Cards) */}
        {page.faqs && page.faqs.length > 0 && (
          <section className="mt-16 border-t border-zinc-200/70 pt-12 dark:border-zinc-800/70">
            <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">
              {ui.faqTitle}
            </h2>
            <div className="mt-6 divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {page.faqs.map((faq) => (
                <div key={faq.question} className="py-6">
                  <h3 className="text-[15.5px] font-semibold text-zinc-950 dark:text-white">{faq.question}</h3>
                  <p className="mt-2 text-[14.5px] leading-[1.75] text-zinc-500 dark:text-zinc-400">{faq.answer}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Clean Open Editorial CTA (Zero Tinted Card) */}
        <section className="mt-16 border-t border-zinc-200/70 pt-12 dark:border-zinc-800/70">
          <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">
            {ui.ctaTitle}
          </h2>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            {ui.ctaDesc}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href="https://github.com/T5A111/Mintrail"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-1.5 rounded-full bg-zinc-950 px-6 text-[13.5px] font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {ui.ctaGithub}
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/docs')}
              className="inline-flex h-11 items-center rounded-full border border-zinc-200 bg-white px-6 text-[13.5px] font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white"
            >
              {ui.ctaDocs}
            </button>
            <a
              href="/rss.xml"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium text-zinc-500 transition-colors hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
            >
              <Rss className="h-3.5 w-3.5 text-emerald-500" />
              RSS
            </a>
          </div>
        </section>

        {/* Compact Related Links Footer */}
        <nav className="mt-16 grid gap-8 border-t border-zinc-200/70 pt-10 text-[13px] sm:grid-cols-3 dark:border-zinc-800/70">
          <div className="min-w-0">
            <div className="mb-3 font-medium text-zinc-950 dark:text-white">{ui.tabArticles}</div>
            <ul className="space-y-2.5 text-zinc-500 dark:text-zinc-400">
              {blogPagesInLang
                .filter((p) => p.path !== page.path)
                .slice(0, 4)
                .map((p) => (
                  <li key={p.path}>
                    <a
                      href={p.path}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(p.path);
                      }}
                      title={p.headline}
                      className="block truncate transition-colors hover:text-zinc-950 dark:hover:text-white"
                    >
                      {p.headline}
                    </a>
                  </li>
                ))}
            </ul>
            {blogPagesInLang.length > 4 && (
              <a
                href={blogHubPath}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(blogHubPath);
                }}
                className="mt-3.5 inline-block font-medium text-emerald-600 transition-colors hover:text-emerald-500 dark:text-emerald-400"
              >
                {pickLocale(locale, {
                  en: `View all ${blogPagesInLang.length} articles →`,
                  'zh-TW': `查看全部 ${blogPagesInLang.length} 篇文章 →`,
                  'zh-CN': `查看全部 ${blogPagesInLang.length} 篇文章 →`,
                  ja: `全 ${blogPagesInLang.length} 件の記事を見る →`,
                  ko: `전체 ${blogPagesInLang.length}개 글 보기 →`,
                })}
              </a>
            )}
          </div>
          <div className="min-w-0">
            <div className="mb-3 font-medium text-zinc-950 dark:text-white">{ui.tabVs}</div>
            <ul className="space-y-2.5 text-zinc-500 dark:text-zinc-400">
              {vsPages
                .filter((p) => p.path !== page.path)
                .slice(0, 4)
                .map((p) => (
                  <li key={p.path}>
                    <a
                      href={p.path}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(p.path);
                      }}
                      title={p.title}
                      className="block truncate transition-colors hover:text-zinc-950 dark:hover:text-white"
                    >
                      {p.title}
                    </a>
                  </li>
                ))}
            </ul>
          </div>
          <div className="min-w-0">
            <div className="mb-3 font-medium text-zinc-950 dark:text-white">{ui.tabGuides}</div>
            <ul className="space-y-2.5 text-zinc-500 dark:text-zinc-400">
              {guidePages
                .filter((p) => p.path !== page.path)
                .slice(0, 4)
                .map((p) => (
                  <li key={p.path}>
                    <a
                      href={p.path}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(p.path);
                      }}
                      title={p.title}
                      className="block truncate transition-colors hover:text-zinc-950 dark:hover:text-white"
                    >
                      {p.title}
                    </a>
                  </li>
                ))}
            </ul>
          </div>
        </nav>
      </main>
    </div>
  );
}
