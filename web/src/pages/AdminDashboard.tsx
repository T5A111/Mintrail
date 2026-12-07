import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Layers,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Palette,
  PanelLeft,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  Wallet,
  Webhook,
  X,
} from 'lucide-react';
import {
  api,
  type AdminChainConfig,
  type AdminSettingsDTO,
  type OrderDTO,
  type PaymentLinkDTO,
  type ProStoreDTO,
  type UpdateCheckDTO,
  type WebhookDeliveryDTO,
  type WebhookTestResultDTO,
} from '../lib/api';
import { ThemeToggle } from '../components/ThemeToggle';
import { OrderWebhookLogsPanel, SystemHealthAndBackupCard, TwoFactorCard } from '../components/AdminOpsTools';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { pickLocale, useI18n } from '../lib/i18n';
import { getAdminStrings } from '../lib/adminI18n';
import { XPubGuideAccordion } from '../components/XPubGuideAccordion';
import { OfflineWalletGenerator } from '../components/OfflineWalletGenerator';
import { LocalSweepModal } from '../components/LocalSweepModal';
import {
  LicenseKeysView,
  ProLicenseCard,
  StoresView,
  SubscriptionsView,
} from '../components/ProSuitePanel';
import {
  ChainIcon,
  MintrailLogo,
  TokenChainBadge,
} from '../components/BrandAndChainIcons';

type AdminTab = 'orders' | 'links' | 'subscriptions' | 'keys' | 'stores' | 'developers' | 'settings';
type OrderFilter = 'all' | 'paid' | 'pending' | 'expired';
type CodeSnippetTab = 'modal' | 'curl' | 'node' | 'go';

declare global {
  interface Window {
    Mintrail?: {
      open: (opts: { slug?: string; orderId?: string; baseUrl?: string }) => void;
      close: () => void;
    };
  }
}

function RevenueChart({ orders }: { orders: OrderDTO[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    const days: { label: string; key: string; units: bigint }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = `${d.getMonth() + 1}/${d.getDate()}`;
      days.push({ label, key, units: BigInt(0) });
    }
    const map = new Map(days.map((d) => [d.key, d]));
    for (const o of orders) {
      if (o.status !== 'paid') continue;
      const dayKey = (o.paid_at || o.created_at || '').slice(0, 10);
      const entry = map.get(dayKey);
      if (entry) {
        try {
          entry.units += BigInt(o.amount_units || '0');
        } catch {
          // ignore
        }
      }
    }
    return days.map((d) => ({
      ...d,
      usd: Number(d.units) / 1_000_000,
    }));
  }, [orders]);

  const maxVal = Math.max(10, ...series.map((s) => s.usd));
  const width = 640;
  const height = 132;
  const padX = 16;
  const padY = 14;

  const points = series.map((s, idx) => {
    const x = padX + (idx * (width - padX * 2)) / (series.length - 1);
    const y = height - padY - (s.usd / maxVal) * (height - padY * 2);
    return { x, y, ...s };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - padY} L ${points[0].x} ${height - padY} Z`;
  const activePoint = hoverIdx !== null ? points[hoverIdx] : points[points.length - 1];

  const { locale } = useI18n();
  const chartText = pickLocale(locale, {
    en: { title: 'Settled Revenue (Last 7 Days)', hint: 'Hover points for daily breakdown' },
    'zh-TW': { title: '近 7 日已結算收款', hint: '滑鼠移至節點檢視每日明細' },
    'zh-CN': { title: '近 7 日已结算收款', hint: '鼠标移至节点查看每日明细' },
    ja: { title: '直近 7 日間の決済売上', hint: 'ポイントにカーソルを合わせて日別明細を表示' },
    ko: { title: '최근 7일 정산 매출', hint: '포인트에 마우스를 올려 일별 내역 확인' },
  });

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="mb-3 flex items-baseline justify-between">
        <div>
          <h3 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{chartText.title}</h3>
          <div className="mt-0.5 tabular-nums text-lg font-semibold text-zinc-950 dark:text-white">
            ${activePoint.usd.toFixed(2)}
            <span className="ml-2 text-xs font-normal text-zinc-400">{activePoint.label}</span>
          </div>
        </div>
        <span className="text-[11px] text-zinc-400">{chartText.hint}</span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="h-32 w-full overflow-visible">
        <defs>
          <linearGradient id="mintrailArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          className="stroke-zinc-200 dark:stroke-zinc-800"
          strokeWidth="1"
        />
        <path d={areaPath} fill="url(#mintrailArea)" />
        <path d={linePath} fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, idx) => (
          <g
            key={p.key}
            onMouseEnter={() => setHoverIdx(idx)}
            onMouseLeave={() => setHoverIdx(null)}
            className="cursor-pointer"
          >
            <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
            <circle
              cx={p.x}
              cy={p.y}
              r={hoverIdx === idx ? 4.5 : 3}
              className="fill-emerald-500 stroke-white dark:stroke-zinc-950"
              strokeWidth="2"
            />
          </g>
        ))}
      </svg>

      <div className="mt-1 flex justify-between px-2 font-mono text-[10px] text-zinc-400">
        {series.map((s) => (
          <span key={s.key}>{s.label}</span>
        ))}
      </div>
    </div>
  );
}

export function AdminDashboard({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { locale, t } = useI18n();
  const a = getAdminStrings(locale);
  const ui = pickLocale(locale, {
    en: {
      todayRev: 'Today Revenue (UTC)',
      d7d30Rev: 'Last 7d / 30d',
      totalRev: 'Total Volume / Paid',
      activeChains: 'Enabled Networks',
      chainsUnit: 'chains',
      fAll: 'All',
      fPaid: 'Paid',
      fPending: 'Active',
      fExpired: 'Expired',
      searchPh: 'Search Order ID / TxHash / Product...',
      allChains: 'All Networks',
      totalCount: (n: number) => `${n} orders`,
      exportCsv: 'Export CSV',
      emptyOrders: 'No matching orders yet. Create a payment link or submit an order via REST API.',
      thItem: 'Product & ID',
      thAmt: 'Amount',
      thStatus: 'Status',
      thAsset: 'Settlement Asset',
      thAddr: 'Receive Address',
      thAct: 'Action',
      awaitChain: 'Awaiting buyer',
      checkoutBtn: 'Checkout',
      prevPage: 'Prev',
      nextPage: 'Next',
      manualPaidBtn: 'Manual Mark Paid (Force Complete)',
      processing: 'Processing...',
      downloadPdf: 'Download PDF Receipt',
      openCheckout: 'Open Checkout',
      close: 'Close',
    },
    'zh-TW': {
      todayRev: '今日營收 (UTC)',
      d7d30Rev: '近 7 天 / 30 天',
      totalRev: '累計總額 / 成交',
      activeChains: '啟用監聽鏈',
      chainsUnit: '條',
      fAll: '全部',
      fPaid: '已付款',
      fPending: '進行中',
      fExpired: '已逾時',
      searchPh: '搜尋訂單號 / TxHash / 商品...',
      allChains: '全部網路',
      totalCount: (n: number) => `共 ${n} 筆`,
      exportCsv: '匯出 CSV',
      emptyOrders: '目前沒有符合條件的訂單。前往「收款連結」建立商品或透過 REST API 發起結帳。',
      thItem: '商品與編號',
      thAmt: '金額',
      thStatus: '狀態',
      thAsset: '結算資產',
      thAddr: '專屬收款地址',
      thAct: '操作',
      awaitChain: '待買家選鏈',
      checkoutBtn: '結帳頁',
      prevPage: '上一頁',
      nextPage: '下一頁',
      manualPaidBtn: '手動補單（強制標記為已付款）',
      processing: '處理中...',
      downloadPdf: '下載 PDF 收據',
      openCheckout: '開啟結帳頁',
      close: '關閉',
    },
    'zh-CN': {
      todayRev: '今日营收 (UTC)',
      d7d30Rev: '近 7 天 / 30 天',
      totalRev: '累计总额 / 成交',
      activeChains: '启用监听链',
      chainsUnit: '条',
      fAll: '全部',
      fPaid: '已付款',
      fPending: '进行中',
      fExpired: '已过期',
      searchPh: '搜索订单号 / TxHash / 商品...',
      allChains: '全部网络',
      totalCount: (n: number) => `共 ${n} 笔`,
      exportCsv: '导出 CSV',
      emptyOrders: '目前没有符合条件的订单。前往「收款链接」创建商品或通过 REST API 发起结账。',
      thItem: '商品与编号',
      thAmt: '金额',
      thStatus: '状态',
      thAsset: '结算资产',
      thAddr: '专属收款地址',
      thAct: '操作',
      awaitChain: '待买家选链',
      checkoutBtn: '结账页',
      prevPage: '上一页',
      nextPage: '下一页',
      manualPaidBtn: '手动补单（强制标记为已付款）',
      processing: '处理中...',
      downloadPdf: '下载 PDF 收据',
      openCheckout: '打开结账页',
      close: '关闭',
    },
    ja: {
      todayRev: '本日の売上 (UTC)',
      d7d30Rev: '直近 7日 / 30日',
      totalRev: '累計売上 / 決済数',
      activeChains: '有効ネットワーク',
      chainsUnit: '件',
      fAll: 'すべて',
      fPaid: '完了',
      fPending: '進行中',
      fExpired: '期限切れ',
      searchPh: '注文ID / TxHash / 商品名で検索...',
      allChains: '全ネットワーク',
      totalCount: (n: number) => `全 ${n} 件`,
      exportCsv: 'CSV 出力',
      emptyOrders: '該当する注文がありません。決済リンクを作成するか REST API から注文を発行してください。',
      thItem: '商品と注文ID',
      thAmt: '金額',
      thStatus: '状態',
      thAsset: '決済資産',
      thAddr: '受取アドレス',
      thAct: '操作',
      awaitChain: '選択待ち',
      checkoutBtn: '決済画面',
      prevPage: '前へ',
      nextPage: '次へ',
      manualPaidBtn: '手動で完了にする（強制マーク）',
      processing: '処理中...',
      downloadPdf: 'PDF 領収書',
      openCheckout: '決済画面を開く',
      close: '閉じる',
    },
    ko: {
      todayRev: '오늘 매출 (UTC)',
      d7d30Rev: '최근 7일 / 30일',
      totalRev: '누적 매출 / 건수',
      activeChains: '활성 네트워크',
      chainsUnit: '개',
      fAll: '전체',
      fPaid: '결제완료',
      fPending: '진행중',
      fExpired: '만료됨',
      searchPh: '주문번호 / TxHash / 상품 검색...',
      allChains: '전체 네트워크',
      totalCount: (n: number) => `총 ${n}건`,
      exportCsv: 'CSV 내보내기',
      emptyOrders: '일치하는 주문이 없습니다. 결제 링크를 만들거나 REST API로 주문을 생성하세요.',
      thItem: '상품 및 주문번호',
      thAmt: '금액',
      thStatus: '상태',
      thAsset: '결제 자산',
      thAddr: '입금 주소',
      thAct: '작업',
      awaitChain: '선택 대기',
      checkoutBtn: '결제창',
      prevPage: '이전',
      nextPage: '다음',
      manualPaidBtn: '수동 완료 처리 (강제 결제완료)',
      processing: '처리 중...',
      downloadPdf: 'PDF 영수증',
      openCheckout: '결제창 열기',
      close: '닫기',
    },
  });
  const [authState, setAuthState] = useState<'loading' | 'unauthenticated' | 'authenticated'>('loading');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginTotp, setLoginTotp] = useState('');
  const [requires2FA, setRequires2FA] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('orders');
  const [settingsSection, setSettingsSection] = useState<'wallet' | 'branding' | 'security' | 'license'>('wallet');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderChainFilter, setOrderChainFilter] = useState('all');
  const [orderPage, setOrderPage] = useState(0);
  const [orderTotal, setOrderTotal] = useState(0);
  const [serverStats, setServerStats] = useState<{
    today_usd: string;
    today_count: number;
    last_7d_usd: string;
    last_7d_count: number;
    last_30d_usd: string;
    last_30d_count: number;
    total_usd: string;
    total_paid_count: number;
  } | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderDTO | null>(null);

  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [links, setLinks] = useState<PaymentLinkDTO[]>([]);
  const [proStores, setProStores] = useState<ProStoreDTO[]>([]);
  const [chains, setChains] = useState<AdminChainConfig[]>([]);
  const [settings, setSettings] = useState<AdminSettingsDTO | null>(null);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryDTO[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string>('');

  // Create / Edit Payment Link form
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [newSlug, setNewSlug] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newCurrency, setNewCurrency] = useState('USD');
  const [newRedirect, setNewRedirect] = useState('');
  const [newStoreId, setNewStoreId] = useState('');
  const [newIsRecurring, setNewIsRecurring] = useState(false);
  const [newIntervalDays, setNewIntervalDays] = useState('30');
  const [creatingLink, setCreatingLink] = useState(false);
  const [linkError, setLinkError] = useState('');

  // Chain editor state
  const [chainDrafts, setChainDrafts] = useState<Record<string, { enabled: boolean; rpcs: string; confs: number }>>({});
  const [savingChain, setSavingChain] = useState<string | null>(null);

  // Settings & Webhook state
  const [brandName, setBrandName] = useState('');
  const [brandLogo, setBrandLogo] = useState('');
  const [brandColor, setBrandColor] = useState('#10b981');
  const [supportUrl, setSupportUrl] = useState('');
  const [webhookURL, setWebhookURL] = useState('');
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('');
  const [onRampProvider, setOnRampProvider] = useState('');
  const [onRampApiKey, setOnRampApiKey] = useState('');
  const [onRampSecretKey, setOnRampSecretKey] = useState('');
  const [tgBotToken, setTgBotToken] = useState('');
  const [tgChatId, setTgChatId] = useState('');
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState('');
  const [tronAddr, setTronAddr] = useState('');
  const [solanaAddr, setSolanaAddr] = useState('');
  const [testingNotify, setTestingNotify] = useState(false);
  const [markingPaid, setMarkingPaid] = useState(false);
  const [smtpTestTo, setSmtpTestTo] = useState('');
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [rotatedKey, setRotatedKey] = useState('');
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [webhookTestResult, setWebhookTestResult] = useState<WebhookTestResultDTO | null>(null);
  const [snippetTab, setSnippetTab] = useState<CodeSnippetTab>('modal');

  // Wallet mode, xPub rotation & password change state
  const [walletEditMode, setWalletEditMode] = useState<'address' | 'xpub'>('xpub');
  const [newStaticAddr, setNewStaticAddr] = useState('');
  const [updatingStaticAddr, setUpdatingStaticAddr] = useState(false);
  const [staticAddrErr, setStaticAddrErr] = useState('');
  const [newXPub, setNewXPub] = useState('');
  const [xpubPreview, setXPubPreview] = useState<string[]>([]);
  const [xpubValidating, setXPubValidating] = useState(false);
  const [xpubErr, setXPubErr] = useState('');
  const [updatingXPub, setUpdatingXPub] = useState(false);
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmNewPwd, setConfirmNewPwd] = useState('');
  const [pwdErr, setPwdErr] = useState('');
  const [updatingPwd, setUpdatingPwd] = useState(false);

  // Release update checker state
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckDTO | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  const loadAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const [ordRes, lnkRes, chRes, setRes, delRes] = await Promise.all([
        api.adminListOrders({ limit: 25, offset: 0 }),
        api.adminListLinks(),
        api.adminListChains(),
        api.adminGetSettings(),
        api.adminListWebhookDeliveries(),
      ]);
      setOrders(ordRes.orders || []);
      setOrderTotal(ordRes.total ?? (ordRes.orders || []).length);
      if (ordRes.stats) setServerStats(ordRes.stats);
      setLinks(lnkRes.links || []);
      setChains(chRes.chains || []);
      setSettings(setRes);
      setDeliveries(delRes.deliveries || []);
      if (setRes.flags.multi_store) {
        api.proListStores().then((r) => setProStores(r.stores || [])).catch(() => {});
      }

      setBrandName(setRes.brand_name);
      setBrandLogo(setRes.brand_logo_url);
      setBrandColor(setRes.brand_primary_color || '#10b981');
      setSupportUrl(setRes.support_url || '');
      setWebhookURL(setRes.webhook_url);
      setSmtpHost(setRes.smtp_host || '');
      setSmtpPort(setRes.smtp_port || '');
      setSmtpUser(setRes.smtp_user || '');
      setSmtpFrom(setRes.smtp_from || '');
      setOnRampProvider(setRes.onramp_provider || '');
      setOnRampApiKey(setRes.onramp_api_key || '');
      setTgChatId(setRes.telegram_chat_id || '');
      setDiscordWebhookUrl(setRes.discord_webhook_url || '');
      setTronAddr(setRes.tron_address || '');
      setSolanaAddr(setRes.solana_address || '');
      setWalletEditMode(setRes.receive_mode || 'xpub');
      setNewStaticAddr(setRes.static_address || '');

      const drafts: Record<string, { enabled: boolean; rpcs: string; confs: number }> = {};
      for (const c of chRes.chains || []) {
        drafts[c.chain_id] = {
          enabled: c.enabled,
          rpcs: (c.rpc_urls || []).join('\n'),
          confs: c.required_confirmations,
        };
      }
      setChainDrafts(drafts);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    api
      .getSetupStatus()
      .then((st) => {
        if (!st.setup_completed) {
          onNavigate('/setup');
          return;
        }
        return api.adminMe().then(() => {
          setAuthState('authenticated');
          api.adminCheckUpdate().then(setUpdateInfo).catch(() => {});
          return loadAll();
        });
      })
      .catch(() => setAuthState('unauthenticated'));
  }, [onNavigate, loadAll]);

  useEffect(() => {
    if (document.querySelector('script[data-mintrail-embed]')) return;
    const s = document.createElement('script');
    s.src = '/embed.js';
    s.async = true;
    s.setAttribute('data-mintrail-embed', 'true');
    document.body.appendChild(s);
  }, []);

  const fetchFilteredOrders = useCallback(
    async (q: string, status: OrderFilter, chainId: string, page: number) => {
      try {
        const res = await api.adminListOrders({
          q: q.trim() || undefined,
          status: status === 'all' ? undefined : status,
          chain: chainId === 'all' ? undefined : chainId,
          limit: 25,
          offset: page * 25,
        });
        setOrders(res.orders || []);
        setOrderTotal(res.total ?? (res.orders || []).length);
        if (res.stats) setServerStats(res.stats);
      } catch {
        // ignore transient query errors
      }
    },
    []
  );

  useEffect(() => {
    if (authState !== 'authenticated') return;
    const timer = setTimeout(() => {
      void fetchFilteredOrders(orderSearch, orderFilter, orderChainFilter, orderPage);
    }, 220);
    return () => clearTimeout(timer);
  }, [authState, orderSearch, orderFilter, orderChainFilter, orderPage, fetchFilteredOrders]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await api.adminLogin(loginPassword, loginTotp);
      if (res.requires_2fa) {
        setRequires2FA(true);
        setLoginError(res.error || '請輸入 Google Authenticator 6 位數驗證碼');
        return;
      }
      setLoginPassword('');
      setLoginTotp('');
      setRequires2FA(false);
      setAuthState('authenticated');
      await loadAll();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : '密碼錯誤');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await api.adminLogout();
    setAuthState('unauthenticated');
  };

  const copyText = async (key: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const resetLinkForm = () => {
    setEditingLinkId(null);
    setNewSlug('');
    setNewTitle('');
    setNewAmount('');
    setNewCurrency('USD');
    setNewRedirect('');
    setNewStoreId('');
    setNewIsRecurring(false);
    setNewIntervalDays('30');
    setLinkError('');
  };

  const startEditLink = (l: PaymentLinkDTO) => {
    setEditingLinkId(l.id);
    setNewSlug(l.slug);
    setNewTitle(l.title);
    setNewCurrency(l.currency || 'USD');
    setNewAmount(l.currency && l.currency !== 'USD' && l.fiat_amount ? l.fiat_amount : l.amount_usd);
    setNewRedirect(l.redirect_url || '');
    setNewStoreId(l.store_id || '');
    setNewIsRecurring(Boolean(l.billing_interval_days && l.billing_interval_days > 0));
    setNewIntervalDays(String(l.billing_interval_days && l.billing_interval_days > 0 ? l.billing_interval_days : 30));
    setLinkError('');
  };

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError('');
    setCreatingLink(true);
    try {
      if (editingLinkId) {
        const updated = await api.adminUpdateLink(editingLinkId, {
          title: newTitle.trim(),
          amount_usd: newAmount.trim(),
          currency: newCurrency,
          redirect_url: newRedirect.trim(),
          store_id: newStoreId,
          billing_interval_days: newIsRecurring ? Math.max(1, Number(newIntervalDays) || 30) : 0,
        });
        setLinks((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
        resetLinkForm();
        showToast(`已更新收款連結 /p/${updated.slug}`);
      } else {
        const created = await api.adminCreateLink({
          slug: newSlug.trim(),
          title: newTitle.trim(),
          amount_usd: newAmount.trim(),
          currency: newCurrency,
          redirect_url: newRedirect.trim(),
          store_id: newStoreId || undefined,
          billing_interval_days: newIsRecurring ? Math.max(1, Number(newIntervalDays) || 30) : 0,
        });
        setLinks((prev) => [created, ...prev]);
        resetLinkForm();
        showToast(`已建立收款連結 /p/${created.slug}`);
      }
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : editingLinkId ? '更新失敗' : '建立失敗');
    } finally {
      setCreatingLink(false);
    }
  };

  const handleToggleLink = async (link: PaymentLinkDTO) => {
    const updated = await api.adminUpdateLink(link.id, { active: !link.active });
    setLinks((prev) => prev.map((l) => (l.id === link.id ? updated : l)));
  };

  const handleDeleteLink = async (link: PaymentLinkDTO) => {
    const confirmMsg = pickLocale(locale, {
      en: `Delete payment link "${link.title}" (/p/${link.slug})? This cannot be undone.`,
      'zh-TW': `確定要刪除收款連結「${link.title}」（/p/${link.slug}）嗎？刪除後原連結將立即失效且無法復原。`,
      'zh-CN': `确定要删除收款链接「${link.title}」（/p/${link.slug}）吗？删除后原链接将立即失效且无法恢复。`,
      ja: `決済リンク「${link.title}」（/p/${link.slug}）を削除しますか？この操作は取り消せません。`,
      ko: `결제 링크 "${link.title}" (/p/${link.slug})을(를) 삭제하시겠습니까? 삭제 후 복구할 수 없습니다.`,
    });
    if (!window.confirm(confirmMsg)) return;
    await api.adminDeleteLink(link.id);
    setLinks((prev) => prev.filter((l) => l.id !== link.id));
    if (editingLinkId === link.id) {
      resetLinkForm();
    }
    showToast('已刪除收款連結');
  };

  const handleToggleChainQuick = async (chain: AdminChainConfig, enabled: boolean) => {
    setSavingChain(chain.chain_id);
    try {
      const updated = await api.adminUpdateChain(chain.chain_id, { enabled });
      setChains((prev) => prev.map((c) => (c.chain_id === chain.chain_id ? updated : c)));
      setChainDrafts((prev) => ({
        ...prev,
        [chain.chain_id]: {
          enabled: updated.enabled,
          rpcs: (updated.rpc_urls || []).join('\n'),
          confs: updated.required_confirmations,
        },
      }));
      showToast(`已${enabled ? '啟用' : '停用'} ${updated.name}`);
    } finally {
      setSavingChain(null);
    }
  };

  const handleSaveChain = async (chainId: string) => {
    const draft = chainDrafts[chainId];
    if (!draft) return;
    setSavingChain(chainId);
    try {
      const rpcs = draft.rpcs
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const updated = await api.adminUpdateChain(chainId, {
        enabled: draft.enabled,
        rpc_urls: rpcs,
        required_confirmations: draft.confs,
      });
      setChains((prev) => prev.map((c) => (c.chain_id === chainId ? updated : c)));
      showToast(`已儲存 ${updated.name} 並重載監聽器`);
    } finally {
      setSavingChain(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await api.adminUpdateSettings({
        brand_name: brandName,
        brand_logo_url: brandLogo,
        brand_primary_color: brandColor,
        support_url: supportUrl,
        webhook_url: webhookURL,
        smtp_host: smtpHost,
        smtp_port: smtpPort,
        smtp_user: smtpUser,
        smtp_pass: smtpPass || undefined,
        smtp_from: smtpFrom,
        onramp_provider: onRampProvider,
        onramp_api_key: onRampApiKey,
        onramp_secret_key: onRampSecretKey || undefined,
        telegram_bot_token: tgBotToken || undefined,
        telegram_chat_id: tgChatId,
        discord_webhook_url: discordWebhookUrl,
        tron_address: tronAddr,
        solana_address: solanaAddr,
      });
      setSettings(updated);
      setSmtpPass('');
      setOnRampSecretKey('');
      setTgBotToken('');
      showToast('設定已儲存');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestSMTP = async () => {
    if (!smtpTestTo.trim()) return;
    setTestingSmtp(true);
    try {
      await api.adminTestSMTP(smtpTestTo.trim());
      showToast('測試信件已寄出，請檢查收件匣');
    } catch (err) {
      showToast(err instanceof Error ? `寄信失敗：${err.message}` : '寄信失敗');
    } finally {
      setTestingSmtp(false);
    }
  };

  const handleRotateKey = async () => {
    const res = await api.adminRotateAPIKey();
    setRotatedKey(res.api_key);
    setSettings((prev) => (prev ? { ...prev, api_key_prefix: res.api_key_prefix } : prev));
    showToast('已產生新的 Developer API Key');
  };

  const handlePreviewNewXPub = async (val: string) => {
    setNewXPub(val);
    setXPubPreview([]);
    setXPubErr('');
    const trimmed = val.trim();
    if (trimmed.length < 20) return;
    setXPubValidating(true);
    try {
      const res = await api.validateXPub(trimmed);
      setXPubPreview(res.preview_addresses || []);
    } catch (err) {
      setXPubErr(err instanceof Error ? err.message : '無效的 xPub 格式');
    } finally {
      setXPubValidating(false);
    }
  };

  const handleSaveNewXPub = async (e: React.FormEvent) => {
    e.preventDefault();
    setXPubErr('');
    setUpdatingXPub(true);
    try {
      const res = await api.adminUpdateXPub(newXPub.trim());
      setSettings((prev) =>
        prev ? { ...prev, receive_mode: 'xpub', xpub_masked: res.xpub_masked } : prev
      );
      setNewXPub('');
      setXPubPreview([]);
      showToast(`已切換至新 xPub（第 ${res.generation} 代），舊訂單不受影響`);
    } catch (err) {
      setXPubErr(err instanceof Error ? err.message : '更換失敗');
    } finally {
      setUpdatingXPub(false);
    }
  };

  const handleSaveStaticAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaticAddrErr('');
    setUpdatingStaticAddr(true);
    try {
      const res = await api.adminUpdateStaticAddress(newStaticAddr.trim());
      setSettings((prev) =>
        prev ? { ...prev, receive_mode: 'address', static_address: res.static_address } : prev
      );
      showToast('已更新單一地址收款設定，舊訂單不受影響');
    } catch (err) {
      setStaticAddrErr(err instanceof Error ? err.message : '更新失敗');
    } finally {
      setUpdatingStaticAddr(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdErr('');
    if (newPwd.length < 8) {
      setPwdErr('新密碼至少需要 8 碼');
      return;
    }
    if (newPwd !== confirmNewPwd) {
      setPwdErr('兩次輸入的新密碼不一致');
      return;
    }
    setUpdatingPwd(true);
    try {
      await api.adminUpdatePassword(curPwd, newPwd);
      setCurPwd('');
      setNewPwd('');
      setConfirmNewPwd('');
      showToast('管理員密碼已更新');
    } catch (err) {
      setPwdErr(err instanceof Error ? err.message : '更新密碼失敗');
    } finally {
      setUpdatingPwd(false);
    }
  };

  const handleTestWebhook = async () => {
    setTestingWebhook(true);
    setWebhookTestResult(null);
    try {
      const res = await api.adminTestWebhook(webhookURL);
      setWebhookTestResult(res);
    } catch (err) {
      setWebhookTestResult({
        target_url: webhookURL,
        success: false,
        http_code: 0,
        duration_ms: 0,
        signature: '',
        error: err instanceof Error ? err.message : '發送失敗',
      });
    } finally {
      setTestingWebhook(false);
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8080';
  const sampleSlug = links[0]?.slug || 'pro-plan';

  const aiIntegrationPrompt = useMemo(
    () => `請幫我把 Mintrail 穩定幣收款（USDC / USDT）整合進目前的專案。
完整 API 與 Webhook 簽名規格請參考：${origin}/llms.txt

環境變數（我會填在 .env，請勿寫死金鑰）：
- MINTRAIL_BASE_URL=${origin}
- MINTRAIL_API_KEY=（我的 API Key）
- MINTRAIL_WEBHOOK_SECRET=（我的 Webhook Secret）

請幫我實作：
1. 後端建立結帳訂單 API：呼叫 POST ${origin}/api/v1/orders（帶入目前登入用戶 ID 作為 external_id 與 decimal 字串 amount_usd），回傳 checkout_url 或 orderId。
2. 後端 Webhook 接收端點：以原始 raw body 驗證 X-Mintrail-Signature（HMAC-SHA256，格式 t=<unix>,v1=<hex>，常數時間比對），收到 order.paid 時依 data.external_id 自動開通會員／出貨並回傳 200 OK。
3. 前端結帳按鈕：可導向 checkout_url，或引入 ${origin}/embed.js 呼叫 window.Mintrail.open({ orderId }) 彈出結帳視窗。`,
    [origin]
  );

  const snippets: Record<CodeSnippetTab, { label: string; code: string }> = useMemo(
    () => ({
      modal: {
        label: 'Drop-in Modal',
        code: `<script src="${origin}/embed.js" defer></script>

<button data-mintrail-slug="${sampleSlug}">
  立即付款
</button>`,
      },
      curl: {
        label: 'REST API',
        code: `curl -X POST ${origin}/api/v1/orders \\
  -H "Authorization: Bearer ${rotatedKey || (settings?.api_key_prefix || 'mtr_live_') + '...'}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "external_id": "inv_2026_001",
    "title": "SaaS Pro Plan",
    "amount_usd": "29.99",
    "redirect_url": "https://your-app.com/thanks"
  }'`,
      },
      node: {
        label: pickLocale(locale, {
          en: 'Node.js Verify',
          'zh-TW': 'Node.js 驗簽',
          'zh-CN': 'Node.js 验签',
          ja: 'Node.js 署名検証',
          ko: 'Node.js 서명 검증',
        }),
        code: `import crypto from 'crypto';

function verifyMintrailWebhook(rawBody, signatureHeader, secret) {
  const parts = Object.fromEntries(signatureHeader.split(',').map((p) => p.split('=')));
  const expected = crypto
    .createHmac('sha256', secret)
    .update(\`\${parts.t}.\${rawBody}\`)
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));
}`,
      },
      go: {
        label: pickLocale(locale, {
          en: 'Go Verify',
          'zh-TW': 'Go 驗簽',
          'zh-CN': 'Go 验签',
          ja: 'Go 署名検証',
          ko: 'Go 서명 검증',
        }),
        code: `err := webhook.Verify(
    os.Getenv("MINTRAIL_WEBHOOK_SECRET"),
    r.Header.Get("X-Mintrail-Signature"),
    rawBody,
    time.Now(),
    5*time.Minute,
)`,
      },
    }),
    [locale, origin, sampleSlug, rotatedKey, settings]
  );

  const stats = useMemo(() => {
    let paidCount = 0;
    let pendingCount = 0;
    let totalUnits = BigInt(0);
    for (const o of orders) {
      if (o.status === 'paid') {
        paidCount++;
        try {
          totalUnits += BigInt(o.amount_units || '0');
        } catch {
          // ignore
        }
      } else if (o.status === 'pending' || o.status === 'confirming') {
        pendingCount++;
      }
    }
    const whole = totalUnits / BigInt(1_000_000);
    const frac = (totalUnits % BigInt(1_000_000)).toString().padStart(6, '0').slice(0, 2);
    return {
      paidVolume: `${whole.toString()}.${frac}`,
      paidCount,
      pendingCount,
      enabledChains: chains.filter((c) => c.enabled).length,
    };
  }, [orders, chains]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return orders;
    if (orderFilter === 'pending') return orders.filter((o) => o.status === 'pending' || o.status === 'confirming');
    return orders.filter((o) => o.status === orderFilter);
  }, [orders, orderFilter]);

  const isProBuild = settings?.flags.edition === 'pro';
  const isProLicensed = !!(settings?.flags.pdf_receipts || settings?.flags.multi_store);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navGroups = useMemo(() => {
    const g = pickLocale(locale, {
      en: { trade: 'Commerce', assets: 'Catalog & Stores', system: 'System' },
      'zh-TW': { trade: '交易與收款', assets: '商品與資產', system: '開發與系統' },
      'zh-CN': { trade: '交易与收款', assets: '商品与资产', system: '开发与系统' },
      ja: { trade: '取引・決済', assets: '商品・ストア', system: '開発・システム' },
      ko: { trade: '거래 및 결제', assets: '상품 및 스토어', system: '개발 및 시스템' },
    });
    return [
      {
        title: g.trade,
        items: [
          { id: 'orders' as AdminTab, label: t('admin.navOrders'), icon: Activity },
          { id: 'links' as AdminTab, label: t('admin.navLinks'), icon: Link2 },
          ...(isProLicensed
            ? [{ id: 'subscriptions' as AdminTab, label: t('admin.navSubs'), icon: CalendarClock }]
            : []),
        ],
      },
      ...(isProLicensed
        ? [
            {
              title: g.assets,
              items: [
                { id: 'keys' as AdminTab, label: t('admin.navKeys'), icon: KeyRound },
                { id: 'stores' as AdminTab, label: t('admin.navStores'), icon: Store },
              ],
            },
          ]
        : []),
      {
        title: g.system,
        items: [
          { id: 'developers' as AdminTab, label: t('admin.navDevs'), icon: Webhook },
          { id: 'settings' as AdminTab, label: t('admin.navSettings'), icon: Settings },
        ],
      },
    ];
  }, [locale, isProLicensed, t]);

  const navItems: { id: AdminTab; label: string; icon: typeof Activity }[] = useMemo(
    () => navGroups.flatMap((grp) => grp.items),
    [navGroups]
  );

  if (authState === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (authState === 'unauthenticated') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
        <div className="fixed right-6 top-6 flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-7 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="mb-6 flex items-center gap-3">
            <MintrailLogo className="h-8 w-8" />
            <div>
              <h1 className="text-base font-semibold text-zinc-950 dark:text-white">{t('admin.loginTitle')}</h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t('admin.loginSub')}</p>
            </div>
          </div>

          {loginError && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {loginError}
            </div>
          )}

          <input
            type="password"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
            placeholder={t('admin.loginPlaceholder')}
            autoFocus
            className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:focus:border-zinc-300"
          />
          {requires2FA && (
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={loginTotp}
              onChange={(e) => setLoginTotp(e.target.value)}
              placeholder="輸入 Google Authenticator 6 位數驗證碼"
              autoFocus
              className="mt-3 w-full rounded-lg border border-emerald-400 bg-white px-3.5 py-2.5 font-mono text-sm tracking-widest text-zinc-950 outline-none focus:border-emerald-600 dark:border-emerald-500/60 dark:bg-zinc-950 dark:text-white"
            />
          )}
          <button
            type="submit"
            disabled={loggingIn || !loginPassword}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            {loggingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : t('admin.loginBtn')}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 lg:flex dark:bg-zinc-950 dark:text-zinc-100">
      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed right-6 top-5 z-50 flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fixed Left Sidebar (Vercel / shadcn Style) */}
      <aside
        className={`flex flex-col justify-between border-b border-zinc-200 bg-white transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:border-b-0 lg:border-r dark:border-zinc-800/80 dark:bg-[#111113] ${
          sidebarCollapsed ? 'lg:w-[68px]' : 'lg:w-60'
        }`}
      >
        <div className={sidebarCollapsed ? 'p-3' : 'p-4'}>
          <div className={`mb-5 flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-1.5'}`}>
            <div className="flex min-w-0 items-center gap-2.5">
              <MintrailLogo className="h-7 w-7 shrink-0" />
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold text-zinc-950 dark:text-white">
                      {settings?.brand_name || 'Mintrail'}
                    </span>
                    <span className="rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {isProLicensed ? 'PRO' : 'FREE'}
                    </span>
                  </div>
                  <div className="truncate text-[10px] text-zinc-400">
                    {pickLocale(locale, {
                      en: 'Admin Console',
                      'zh-TW': '管理控制台',
                      'zh-CN': '管理控制台',
                      ja: '管理コンソール',
                      ko: '관리 콘솔',
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:gap-4">
            {navGroups.map((group) => (
              <div key={group.title} className="flex gap-1 lg:flex-col lg:gap-0.5">
                {!sidebarCollapsed && (
                  <div className="hidden px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-zinc-400 uppercase lg:block dark:text-zinc-500">
                    {group.title}
                  </div>
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={sidebarCollapsed ? item.label : undefined}
                      onClick={() => setTab(item.id)}
                      className={`relative flex shrink-0 items-center rounded-lg py-2 text-xs font-medium transition-colors ${
                        sidebarCollapsed ? 'justify-center px-2.5' : 'gap-2.5 px-2.5'
                      } ${
                        active
                          ? 'text-zinc-950 dark:text-white'
                          : 'text-zinc-500 hover:bg-zinc-100/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-100'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="sidebarActiveBg"
                          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                          className="absolute inset-0 rounded-lg bg-zinc-100 dark:bg-zinc-800/90"
                        />
                      )}
                      <Icon className="relative z-10 h-4 w-4 shrink-0" />
                      {!sidebarCollapsed && <span className="relative z-10 truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className={`hidden border-t border-zinc-200 lg:block dark:border-zinc-800/80 ${sidebarCollapsed ? 'p-2.5' : 'p-3.5'}`}>
          {!sidebarCollapsed && (
            <div className="mb-3 rounded-lg border border-zinc-200/80 bg-zinc-50 px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-900/70">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                <Lock className="h-3 w-3 text-emerald-500" />
                {settings?.receive_mode === 'address'
                  ? pickLocale(locale, {
                      en: 'Single-Address Mode',
                      'zh-TW': '單一地址模式',
                      'zh-CN': '单一地址模式',
                      ja: '単一アドレスモード',
                      ko: '단일 주소 모드',
                    })
                  : pickLocale(locale, {
                      en: 'xPub Derived Mode',
                      'zh-TW': 'xPub 派生模式',
                      'zh-CN': 'xPub 派生模式',
                      ja: 'xPub 派生モード',
                      ko: 'xPub 파생 모드',
                    })}
              </div>
              <div className="mt-0.5 truncate font-mono text-[10px] text-zinc-400">
                {settings?.receive_mode === 'address'
                  ? settings.static_address || '—'
                  : settings?.xpub_masked || '—'}
              </div>
            </div>
          )}

          <div className="space-y-1 text-xs">
            {settings?.show_landing && (
              <button
                type="button"
                title={sidebarCollapsed ? t('admin.viewLanding') : undefined}
                onClick={() => onNavigate('/landing')}
                className={`flex w-full items-center rounded-lg px-2.5 py-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white ${
                  sidebarCollapsed ? 'justify-center' : 'gap-2'
                }`}
              >
                <Globe className="h-3.5 w-3.5 shrink-0" />
                {!sidebarCollapsed && <span>{t('admin.viewLanding')}</span>}
              </button>
            )}
            <button
              type="button"
              title={sidebarCollapsed ? t('admin.logout') : undefined}
              onClick={handleLogout}
              className={`flex w-full items-center rounded-lg px-2.5 py-1.5 text-zinc-500 hover:bg-rose-50 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 ${
                sidebarCollapsed ? 'justify-center' : 'gap-2'
              }`}
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              {!sidebarCollapsed && <span>{t('admin.logout')}</span>}
            </button>
          </div>

          {!sidebarCollapsed && (
            <div className="mt-3 flex items-center justify-between border-t border-zinc-200/70 pt-2.5 text-[11px] text-zinc-400 dark:border-zinc-800/80">
              <div className="flex items-center gap-2.5">
                <a
                  href="https://github.com/T5A111/Mintrail"
                  target="_blank"
                  rel="noreferrer"
                  title="GitHub"
                  className="hover:text-zinc-900 dark:hover:text-white"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
                    <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
                  </svg>
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('/docs')}
                  className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-white"
                >
                  <BookOpen className="h-3 w-3" />
                  {t('common.docs')}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setUpdateModalOpen(true)}
                className={
                  updateInfo?.update_available
                    ? 'inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
                    : 'font-mono text-[10px] text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                }
                title={
                  updateInfo?.update_available
                    ? `${updateInfo.current_version} -> ${updateInfo.latest_version}`
                    : updateInfo?.current_version || 'v1.0.0'
                }
              >
                {updateInfo?.update_available
                  ? `${updateInfo.latest_version} ↑`
                  : updateInfo?.current_version || 'v1.0.0'}
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="min-w-0 flex-1">
        {/* Crisp Top Header Bar with Sidebar Toggle & Cmd+K Search */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-zinc-200 bg-white/90 px-5 py-3 backdrop-blur dark:border-zinc-800/80 dark:bg-[#09090B]/90">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900 lg:inline-flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              title="Toggle Sidebar"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCmdQuery('');
                setCmdOpen(true);
              }}
              className="inline-flex h-8 w-44 items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs text-zinc-400 transition hover:border-zinc-300 hover:text-zinc-600 sm:w-60 dark:border-zinc-800 dark:bg-zinc-900/80 dark:hover:border-zinc-700 dark:hover:text-zinc-300"
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                <span>
                  {pickLocale(locale, {
                    en: 'Search...',
                    'zh-TW': '搜尋...',
                    'zh-CN': '搜索...',
                    ja: '検索...',
                    ko: '검색...',
                  })}
                </span>
              </span>
              <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950">
                ⌘K
              </kbd>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAll}
              title={t('admin.sync')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] px-5 py-6 sm:px-8">
          <AnimatePresence mode="wait">
            {tab === 'orders' && (
              <motion.div
                key="orders"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="space-y-6"
              >
                {/* Unified 4-Column Metric Strip */}
                <div className="grid grid-cols-2 divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white md:grid-cols-4 md:divide-x md:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/60">
                  {[
                    {
                      label: ui.todayRev,
                      value: `$${serverStats?.today_usd ?? '0.00'}`,
                    },
                    {
                      label: ui.d7d30Rev,
                      value: `$${serverStats?.last_7d_usd ?? '0.00'} / $${serverStats?.last_30d_usd ?? '0.00'}`,
                    },
                    {
                      label: ui.totalRev,
                      value: `$${serverStats?.total_usd ?? stats.paidVolume} (${serverStats?.total_paid_count ?? stats.paidCount})`,
                    },
                    { label: ui.activeChains, value: `${stats.enabledChains} ${ui.chainsUnit}` },
                  ].map((m) => (
                    <div key={m.label} className="p-5">
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">{m.label}</div>
                      <div className="mt-1.5 tabular-nums text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* 7-Day Settlement Trend Chart */}
                <RevenueChart orders={orders} />

                {/* High-Density Orders Table */}
                <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
                    <div className="inline-flex rounded-lg bg-zinc-100 p-0.5 text-xs dark:bg-zinc-950">
                      {(
                        [
                          { id: 'all', label: ui.fAll },
                          { id: 'paid', label: ui.fPaid },
                          { id: 'pending', label: ui.fPending },
                          { id: 'expired', label: ui.fExpired },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setOrderFilter(f.id);
                            setOrderPage(0);
                          }}
                          className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                            orderFilter === f.id
                              ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white'
                              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={orderSearch}
                        onChange={(e) => {
                          setOrderSearch(e.target.value);
                          setOrderPage(0);
                        }}
                        placeholder={ui.searchPh}
                        className="w-48 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <select
                        value={orderChainFilter}
                        onChange={(e) => {
                          setOrderChainFilter(e.target.value);
                          setOrderPage(0);
                        }}
                        className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                      >
                        <option value="all">{ui.allChains}</option>
                        <option value="base">Base</option>
                        <option value="arbitrum">Arbitrum</option>
                        <option value="polygon">Polygon</option>
                        <option value="bsc">BSC</option>
                        <option value="tron">TRON</option>
                        <option value="solana">Solana</option>
                      </select>
                      <span className="tabular-nums text-xs text-zinc-400">
                        {ui.totalCount(orderTotal)}
                      </span>
                      <a
                        href="/admin/api/orders/export.csv"
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {ui.exportCsv}
                      </a>
                    </div>
                  </div>

                  {filteredOrders.length === 0 ? (
                    <div className="p-10 text-center text-xs text-zinc-400">
                      {ui.emptyOrders}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">{ui.thItem}</th>
                            <th className="px-4 py-2.5 font-medium">{ui.thAmt}</th>
                            <th className="px-4 py-2.5 font-medium">{ui.thStatus}</th>
                            <th className="px-4 py-2.5 font-medium">{ui.thAsset}</th>
                            <th className="px-4 py-2.5 font-medium">{ui.thAddr}</th>
                            <th className="hidden px-4 py-2.5 font-medium xl:table-cell">
                              {pickLocale(locale, {
                                en: 'Created',
                                'zh-TW': '建立時間',
                                'zh-CN': '创建时间',
                                ja: '作成日時',
                                ko: '생성일시',
                              })}
                            </th>
                            <th className="px-4 py-2.5 text-right font-medium">{ui.thAct}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                          {filteredOrders.map((o) => (
                            <tr
                              key={o.id}
                              onClick={() => setSelectedOrder(o)}
                              className="cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                            >
                              <td className="px-4 py-3">
                                <div className="font-medium text-zinc-950 dark:text-white">{o.title}</div>
                                <div className="font-mono text-[11px] text-zinc-400">{o.id}</div>
                              </td>
                              <td className="px-4 py-3 tabular-nums font-mono font-semibold text-zinc-950 dark:text-white">
                                ${o.amount_usd}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                                    o.status === 'paid'
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400'
                                      : o.status === 'confirming'
                                        ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-400'
                                        : o.status === 'expired'
                                          ? 'border-zinc-200 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400'
                                          : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400'
                                  }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      o.status === 'paid'
                                        ? 'bg-emerald-500'
                                        : o.status === 'confirming'
                                          ? 'bg-sky-500'
                                          : o.status === 'expired'
                                            ? 'bg-zinc-400'
                                            : 'bg-amber-500'
                                    }`}
                                  />
                                  {o.status}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                {o.paid_chain_id ? (
                                  <span className="inline-flex items-center gap-2">
                                    <TokenChainBadge
                                      token={o.paid_token || 'USDC'}
                                      chainId={o.paid_chain_id}
                                      size="sm"
                                    />
                                    <span className="text-zinc-600 dark:text-zinc-300">
                                      {o.paid_token}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-zinc-400">{ui.awaitChain}</span>
                                )}
                              </td>
                              <td className="px-4 py-3 font-mono text-[11px] text-zinc-500">
                                {o.receive_address.slice(0, 10)}...{o.receive_address.slice(-8)}
                              </td>
                              <td className="hidden px-4 py-3 font-mono text-[11px] text-zinc-400 xl:table-cell">
                                {new Date(o.created_at).toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <a
                                  href={`/checkout/${o.id}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
                                >
                                  {ui.checkoutBtn} <ExternalLink className="h-3 w-3" />
                                </a>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {orderTotal > 25 && (
                    <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-2.5 text-xs text-zinc-500 dark:border-zinc-800">
                      <span>
                        第 {orderPage + 1} / {Math.max(1, Math.ceil(orderTotal / 25))} 頁（共 {orderTotal} 筆）
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={orderPage === 0}
                          onClick={() => setOrderPage((p) => Math.max(0, p - 1))}
                          className="rounded border border-zinc-200 px-2.5 py-1 hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-800"
                        >
                          {ui.prevPage}
                        </button>
                        <button
                          type="button"
                          disabled={(orderPage + 1) * 25 >= orderTotal}
                          onClick={() => setOrderPage((p) => p + 1)}
                          className="rounded border border-zinc-200 px-2.5 py-1 hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-800"
                        >
                          {ui.nextPage}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {tab === 'links' && (
              <motion.div
                key="links"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="grid gap-6 lg:grid-cols-12"
              >
                <form
                  onSubmit={handleCreateLink}
                  className="h-fit rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                      {editingLinkId ? <Pencil className="h-4 w-4 text-emerald-500" /> : <Plus className="h-4 w-4" />}
                      {editingLinkId
                        ? pickLocale(locale, {
                            en: 'Edit Payment Link',
                            'zh-TW': '編輯收款連結',
                            'zh-CN': '编辑收款链接',
                            ja: '決済リンクを編集',
                            ko: '결제 링크 수정',
                          })
                        : a.createLinkTitle}
                    </h2>
                    {editingLinkId && (
                      <button
                        type="button"
                        onClick={resetLinkForm}
                        className="text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                      >
                        {pickLocale(locale, { en: 'Cancel', 'zh-TW': '取消', 'zh-CN': '取消', ja: 'キャンセル', ko: '취소' })}
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    {a.createLinkDesc}
                  </p>

                  {linkError && (
                    <div className="mt-3 rounded-lg bg-rose-500/10 p-2.5 text-xs text-rose-600 dark:text-rose-400">
                      {linkError}
                    </div>
                  )}

                  <div className="mt-4 space-y-3">
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">{a.slugLabel}</label>
                      <input
                        required
                        disabled={Boolean(editingLinkId)}
                        value={newSlug}
                        onChange={(e) => setNewSlug(e.target.value)}
                        placeholder={a.slugPh}
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-zinc-950 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-300 dark:disabled:bg-zinc-900"
                      />
                      <div className="mt-1 truncate font-mono text-[11px] text-zinc-400">
                        {a.urlPrefix}{origin}/p/{newSlug.trim() || 'pro-plan'}
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">{a.titleLabel}</label>
                      <input
                        required
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder={a.titlePh}
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-300"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">{a.amtLabel}</label>
                      <div className="flex gap-2">
                        <select
                          value={newCurrency}
                          onChange={(e) => setNewCurrency(e.target.value)}
                          className="w-24 shrink-0 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 font-mono text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                        >
                          {['USD', 'TWD', 'JPY', 'KRW', 'CNY', 'EUR', 'HKD', 'GBP', 'SGD'].map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                        <input
                          required
                          value={newAmount}
                          onChange={(e) => setNewAmount(e.target.value)}
                          placeholder={newCurrency === 'USD' ? '29.00' : '1000'}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 tabular-nums font-mono text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-300"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">{a.redirectLabel}</label>
                      <input
                        value={newRedirect}
                        onChange={(e) => setNewRedirect(e.target.value)}
                        placeholder={a.redirectPh}
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-300"
                      />
                      <p className="mt-1 text-[11px] text-zinc-400">
                        {a.redirectHint}
                      </p>
                    </div>
                    {isProLicensed && proStores.length > 0 && (
                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">{a.storeLabel}</label>
                        <select
                          value={newStoreId}
                          onChange={(e) => setNewStoreId(e.target.value)}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                        >
                          <option value="">{a.defaultStore}</option>
                          {proStores.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.name} ({st.slug})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    {isProLicensed && (
                      <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                          <input
                            type="checkbox"
                            checked={newIsRecurring}
                            onChange={(e) => setNewIsRecurring(e.target.checked)}
                            className="h-4 w-4 rounded border-zinc-300 text-zinc-950 focus:ring-zinc-950"
                          />
                          <span>{a.recurringLabel}</span>
                        </label>
                        {newIsRecurring && (
                          <div className="mt-2.5">
                            <label className="mb-1 block text-[11px] text-zinc-500">
                              {a.intervalLabel}
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={3650}
                              value={newIntervalDays}
                              onChange={(e) => setNewIntervalDays(e.target.value)}
                              className="w-full rounded-md border border-zinc-200 bg-white px-3 py-1.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                            />
                          </div>
                        )}
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={creatingLink}
                      className="mt-1 flex w-full items-center justify-center rounded-lg bg-zinc-950 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                    >
                      {creatingLink ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : editingLinkId ? (
                        pickLocale(locale, {
                          en: 'Save Changes',
                          'zh-TW': '儲存變更',
                          'zh-CN': '保存变更',
                          ja: '変更を保存',
                          ko: '변경 사항 저장',
                        })
                      ) : (
                        a.createLinkBtn
                      )}
                    </button>
                  </div>
                </form>

                <div className="space-y-2.5 lg:col-span-8">
                  {links.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-300 p-12 text-center text-xs text-zinc-400 dark:border-zinc-800">
                      {a.noLinks}
                    </div>
                  ) : (
                    links.map((l) => (
                      <div
                        key={l.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900/60"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-zinc-950 dark:text-white">
                              {l.title}
                            </span>
                            <span className="tabular-nums font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                              {l.currency && l.currency !== 'USD' && l.fiat_amount
                                ? `${l.fiat_amount} ${l.currency} (≈$${l.amount_usd})`
                                : `$${l.amount_usd}`}
                            </span>
                            {l.billing_interval_days && l.billing_interval_days > 0 ? (
                              <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                                {a.everyDays(l.billing_interval_days)}
                              </span>
                            ) : null}
                            {l.store_id && (
                              <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                {proStores.find((s) => s.id === l.store_id)?.name || a.customStore}
                              </span>
                            )}
                            {!l.active && (
                              <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-500 dark:bg-zinc-800">
                                {a.disabledTag}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate font-mono text-xs text-zinc-400">
                            {origin}/p/{l.slug}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyText(l.id, `${origin}/p/${l.slug}`)}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                          >
                            {copiedKey === l.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-500" /> {a.copied}
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" /> {a.copy}
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => window.Mintrail?.open({ slug: l.slug })}
                            className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                          >
                            <Play className="h-3 w-3" /> {a.previewModal}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditLink(l)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                              editingLinkId === l.id
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <Pencil className="h-3 w-3" />
                            {pickLocale(locale, { en: 'Edit', 'zh-TW': '編輯', 'zh-CN': '编辑', ja: '編集', ko: '수정' })}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleLink(l)}
                            className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-500 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                          >
                            {l.active ? a.disable : a.enable}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLink(l)}
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}

            {tab === 'developers' && (
              <motion.div
                key="developers"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="space-y-6"
              >
                {/* Copyable Integration Snippets & AI One-Click Integration (First!) */}
                <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-950 dark:text-white">
                        <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                        {a.aiTitle}
                      </div>
                      <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                        {a.aiDescPre}
                        <a
                          href="/llms.txt"
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-emerald-600 underline dark:text-emerald-400"
                        >
                          {origin}/llms.txt
                        </a>
                        {a.aiDescPost}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText('ai-prompt', aiIntegrationPrompt)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                    >
                      {copiedKey === 'ai-prompt' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
                          {a.aiCopied}
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          {a.aiCopyBtn}
                        </>
                      )}
                    </button>
                  </div>

                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-semibold">
                      <Code2 className="h-4 w-4 text-zinc-500" />
                      {a.snippetsTitle}
                    </h2>
                    <div className="inline-flex rounded-lg bg-zinc-100 p-0.5 text-xs dark:bg-zinc-950">
                      {(Object.keys(snippets) as CodeSnippetTab[]).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setSnippetTab(k)}
                          className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                            snippetTab === k
                              ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white'
                              : 'text-zinc-500'
                          }`}
                        >
                          {snippets[k].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="relative rounded-lg bg-zinc-950 p-4 text-zinc-100">
                    <button
                      type="button"
                      onClick={() => copyText('snippet', snippets[snippetTab].code)}
                      className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-zinc-800"
                    >
                      {copiedKey === 'snippet' ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" /> {a.copied}
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> {a.copy}
                        </>
                      )}
                    </button>
                    <pre className="overflow-x-auto pr-20 font-mono text-xs leading-relaxed">
                      <code>{snippets[snippetTab].code}</code>
                    </pre>
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  {/* Webhook Notification */}
                  <form
                    onSubmit={handleSaveSettings}
                    className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60"
                  >
                    <div>
                      <h2 className="flex items-center gap-2 text-sm font-semibold">
                        <Webhook className="h-4 w-4 text-zinc-500" />
                        {a.whTitle}
                      </h2>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {a.whDesc}
                      </p>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">{a.whUrlLabel}</label>
                      <div className="flex gap-2">
                        <input
                          value={webhookURL}
                          onChange={(e) => setWebhookURL(e.target.value)}
                          placeholder="https://api.your-app.com/webhooks/mintrail"
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                        />
                        <button
                          type="button"
                          disabled={testingWebhook || !webhookURL.trim()}
                          onClick={handleTestWebhook}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                        >
                          {testingWebhook ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          {a.testBtn}
                        </button>
                      </div>
                    </div>

                    {webhookTestResult && (
                      <div
                        className={`rounded-lg border p-3 text-xs ${
                          webhookTestResult.success
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300'
                            : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300'
                        }`}
                      >
                        <div className="font-semibold">
                          {webhookTestResult.success
                            ? `HTTP ${webhookTestResult.http_code} OK (${webhookTestResult.duration_ms}ms)`
                            : `${webhookTestResult.error || `HTTP ${webhookTestResult.http_code}`}`}
                        </div>
                      </div>
                    )}

                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-500">{a.whSecretLabel}</span>
                        <button
                          type="button"
                          onClick={() => copyText('whsec', settings?.webhook_secret || '')}
                          className="inline-flex items-center gap-1 font-medium text-zinc-900 dark:text-zinc-200"
                        >
                          {copiedKey === 'whsec' ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          {a.copy}
                        </button>
                      </div>
                      <div className="mt-1 truncate font-mono text-xs text-zinc-700 dark:text-zinc-300">
                        {settings?.webhook_secret || '—'}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                    >
                      {savingSettings ? a.saving : a.saveWhBtn}
                    </button>
                  </form>

                  {/* API Key & Delivery Log */}
                  <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <h2 className="flex items-center gap-2 text-sm font-semibold">
                      <KeyRound className="h-4 w-4 text-zinc-500" />
                      {a.apiKeyTitle}
                    </h2>

                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-500">{a.apiKeyLabel}</span>
                        <button
                          type="button"
                          onClick={handleRotateKey}
                          className="font-medium text-zinc-900 underline dark:text-zinc-200"
                        >
                          {a.rotateBtn}
                        </button>
                      </div>
                      <div className="mt-1 flex items-center justify-between font-mono text-xs">
                        <span className="truncate">
                          {rotatedKey || `${settings?.api_key_prefix || 'mtr_live_'}••••••••••••`}
                        </span>
                        {rotatedKey && (
                          <button type="button" onClick={() => copyText('apikey', rotatedKey)}>
                            {copiedKey === 'apikey' ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-zinc-500" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 text-xs text-zinc-500">{a.recentWh}</div>
                      {deliveries.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-zinc-200 p-4 text-center text-xs text-zinc-400 dark:border-zinc-800">
                          {a.noDeliveries}
                        </div>
                      ) : (
                        <div className="max-h-40 space-y-1.5 overflow-y-auto">
                          {deliveries.map((d) => (
                            <div
                              key={d.id}
                              className="flex items-center justify-between rounded-lg border border-zinc-100 px-3 py-2 text-[11px] dark:border-zinc-800"
                            >
                              <span className="font-mono font-medium">
                                {d.event_type} ({d.attempt_count}/{d.max_attempts})
                              </span>
                              <span
                                className={
                                  d.status === 'delivered'
                                    ? 'font-medium text-emerald-600'
                                    : d.status === 'failed'
                                      ? 'font-medium text-rose-500'
                                      : 'font-medium text-amber-600'
                                }
                              >
                                {d.status} {d.last_http_code ? `HTTP ${d.last_http_code}` : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Telegram / Discord Instant Push & EPay Compatibility */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <form
                    onSubmit={handleSaveSettings}
                    className="space-y-3.5 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60"
                  >
                    <div>
                      <h2 className="text-sm font-semibold">{a.pushTitle}</h2>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {a.pushDesc}
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">Telegram Bot Token</label>
                        <input
                          type="password"
                          name="tg_bot_token"
                          autoComplete="new-password"
                          value={tgBotToken}
                          onChange={(e) => setTgBotToken(e.target.value)}
                          placeholder={settings?.telegram_has_token ? a.tgTokenPhSet : '123456:ABC-DEF...'}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">Telegram Chat ID</label>
                        <input
                          name="tg_chat_id"
                          autoComplete="off"
                          value={tgChatId}
                          onChange={(e) => setTgChatId(e.target.value)}
                          placeholder={a.tgChatPh}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">{a.discordLabel}</label>
                      <input
                        value={discordWebhookUrl}
                        onChange={(e) => setDiscordWebhookUrl(e.target.value)}
                        placeholder="https://discord.com/api/webhooks/..."
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                      >
                        {a.savePushBtn}
                      </button>
                      <button
                        type="button"
                        disabled={testingNotify}
                        onClick={async () => {
                          setTestingNotify(true);
                          try {
                            await api.adminTestNotification();
                            showToast('OK');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Error');
                          } finally {
                            setTestingNotify(false);
                          }
                        }}
                        className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-800"
                      >
                        {testingNotify ? a.sending : a.testPushBtn}
                      </button>
                    </div>
                  </form>

                  <div className="h-fit space-y-3 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <div>
                      <h2 className="text-sm font-semibold">{a.epayTitle}</h2>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {a.epayDesc}
                      </p>
                    </div>
                    <div className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-950">
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500">{a.epayGateway}</span>
                        <span className="truncate text-zinc-900 dark:text-zinc-100">{origin}/epay/submit.php</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500">{a.epayPid}</span>
                        <span className="text-zinc-900 dark:text-zinc-100">mintrail</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500">{a.epayKey}</span>
                        <span className="text-zinc-900 dark:text-zinc-100">{a.epayKeyVal}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {tab === 'settings' && (
              <motion.div
                key="settings"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="space-y-6"
              >
                {/* Clean Page Heading (shadcn / Vercel Settings Style) */}
                <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800/80">
                  <h2 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
                    {t('admin.navSettings')}
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    {pickLocale(locale, {
                      en: 'Manage receiving wallets, blockchain networks, checkout branding, SMTP mail, security, and Pro license.',
                      'zh-TW': '集中管理收款錢包、監聽網路、結帳外觀、SMTP 郵件、安全驗證與軟體授權。',
                      'zh-CN': '集中管理收款钱包、监听网络、结账外观、SMTP 邮件、安全验证与软件授权。',
                      ja: '受取ウォレット、ブロックチェーン、決済外観、SMTP メール、セキュリティ、ライセンスを一括管理します。',
                      ko: '수신 지갑, 네트워크, 결제 화면, SMTP 메일, 보안 및 라이선스를 통합 관리합니다.',
                    })}
                  </p>
                </div>

                {/* 2-Column Settings Shell: Left Vertical Sub-Nav + Right Content */}
                <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
                  <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:gap-1">
                    {(
                      [
                        { id: 'wallet', label: a.catWallet, icon: Wallet },
                        { id: 'branding', label: a.catBranding, icon: Palette },
                        { id: 'security', label: a.catSecurity, icon: ShieldCheck },
                        ...(isProBuild ? [{ id: 'license' as const, label: a.catLicense, icon: KeyRound }] : []),
                      ] as const
                    ).map((sec) => {
                      const Icon = sec.icon;
                      const active = settingsSection === sec.id;
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => setSettingsSection(sec.id)}
                          className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                            active
                              ? 'bg-zinc-900 text-white dark:bg-zinc-800 dark:text-white'
                              : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span>{sec.label}</span>
                        </button>
                      );
                    })}
                  </nav>

                  <div className="max-w-3xl space-y-5">

                {settingsSection === 'license' && isProBuild && (
                  <ProLicenseCard onActivated={loadAll} onToast={showToast} />
                )}

                {settingsSection === 'wallet' && (
                  <>
                {/* Dual-mode Wallet Settings (Quick 0x Address OR Pro xPub) */}
                <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-semibold">
                      <ShieldCheck className="h-4 w-4 text-emerald-500" />
                      {a.walletTitle}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                      {a.walletDesc}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-950">
                    <button
                      type="button"
                      onClick={() => setWalletEditMode('address')}
                      className={`rounded-md py-1.5 text-xs font-semibold transition ${
                        walletEditMode === 'address'
                          ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white'
                          : 'text-zinc-500'
                      }`}
                    >
                      {a.modeAddr}
                    </button>
                    <button
                      type="button"
                      onClick={() => setWalletEditMode('xpub')}
                      className={`rounded-md py-1.5 text-xs font-semibold transition ${
                        walletEditMode === 'xpub'
                          ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white'
                          : 'text-zinc-500'
                      }`}
                    >
                      {a.modeXpub}
                    </button>
                  </div>

                  {walletEditMode === 'address' ? (
                    <form onSubmit={handleSaveStaticAddress} className="space-y-3">
                      <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                        <span className="text-zinc-500">{a.curMode}</span>
                        <span className="font-medium text-zinc-900 dark:text-zinc-100">
                          {settings?.receive_mode === 'address' ? a.curModeAddr : a.curModeXpub}
                        </span>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">{a.evmAddrLabel}</label>
                        <input
                          value={newStaticAddr}
                          onChange={(e) => setNewStaticAddr(e.target.value)}
                          placeholder="0x71C7656EC7ab88b098defB751B7401B5f6d8976F"
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                        />
                        {staticAddrErr && <p className="mt-1 text-xs text-rose-500">{staticAddrErr}</p>}
                      </div>
                      <button
                        type="submit"
                        disabled={updatingStaticAddr || !/^0x[0-9a-fA-F]{40}$/.test(newStaticAddr.trim())}
                        className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-40 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                      >
                        {updatingStaticAddr ? a.saving : a.saveAddrBtn}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleSaveNewXPub} className="space-y-3">
                      <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                        <span className="text-zinc-500">{a.curXpub}</span>
                        <span className="font-mono text-zinc-800 dark:text-zinc-200">
                          {settings?.xpub_masked || a.notSet}
                        </span>
                      </div>

                      <OfflineWalletGenerator onApplyXPub={(gen) => handlePreviewNewXPub(gen)} />

                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">{a.newXpubLabel}</label>
                        <textarea
                          rows={3}
                          value={newXPub}
                          onChange={(e) => handlePreviewNewXPub(e.target.value)}
                          placeholder="xpub661MyMwAqRbc..."
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-300"
                        />
                        <div className="mt-1.5 text-xs">
                          {xpubValidating && <span className="text-zinc-400">{a.validating}</span>}
                          {xpubErr && <span className="text-rose-500">{xpubErr}</span>}
                        </div>
                      </div>

                      <XPubGuideAccordion />

                      {xpubPreview.length > 0 && (
                        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                          <div className="mb-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                            {a.xpubPreviewOk}
                          </div>
                          <div className="space-y-1">
                            {xpubPreview.map((addr, idx) => (
                              <div key={addr} className="flex justify-between font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                                <span className="text-zinc-400">#{idx}</span>
                                <span className="truncate pl-2">{addr}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="submit"
                          disabled={updatingXPub || xpubPreview.length === 0}
                          className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-40 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                        >
                          {updatingXPub ? a.saving : a.saveXpubBtn}
                        </button>
                        <LocalSweepModal />
                      </div>
                    </form>
                  )}

                  {/* Optional TRON (TRC20) & Solana (SPL) Direct Receiving Addresses */}
                  <form
                    onSubmit={handleSaveSettings}
                    className="space-y-3 border-t border-zinc-100 pt-4 dark:border-zinc-800"
                  >
                    <div>
                      <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {a.nonEvmTitle}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                        {a.nonEvmDesc}
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">{a.tronLabel}</label>
                        <input
                          value={tronAddr}
                          onChange={(e) => setTronAddr(e.target.value)}
                          placeholder={a.tronPh}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">{a.solLabel}</label>
                        <input
                          value={solanaAddr}
                          onChange={(e) => setSolanaAddr(e.target.value)}
                          placeholder={a.solPh}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-1.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                    >
                      {a.saveNonEvmBtn}
                    </button>
                  </form>
                </div>

                {/* Supported Payment Networks (Simple Mainnet Toggles + Collapsible Advanced RPC/Testnets) */}
                <div className="h-fit space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-semibold">
                      <Layers className="h-4 w-4 text-zinc-500" />
                      {a.chainsTitle}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {a.chainsDesc}
                    </p>
                  </div>

                  <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                    {chains
                      .filter((c) => !c.is_testnet)
                      .map((c) => (
                        <label
                          key={c.chain_id}
                          className="flex cursor-pointer items-center justify-between px-3.5 py-2.5 text-xs hover:bg-zinc-50 dark:hover:bg-zinc-900/60"
                        >
                          <span className="flex items-center gap-2.5 font-medium text-zinc-900 dark:text-zinc-100">
                            <ChainIcon chainId={c.chain_id} className="h-5 w-5 shrink-0" />
                            {c.name}
                          </span>
                          <input
                            type="checkbox"
                            disabled={savingChain === c.chain_id}
                            checked={c.enabled}
                            onChange={(e) => handleToggleChainQuick(c, e.target.checked)}
                            className="h-4 w-4 rounded border-zinc-300 text-zinc-950 focus:ring-zinc-950"
                          />
                        </label>
                      ))}
                  </div>

                  <details className="group rounded-lg border border-zinc-200/80 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/60">
                    <summary className="flex cursor-pointer list-none items-center justify-between px-3.5 py-2.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200">
                      <span>{a.advChains}</span>
                      <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="space-y-3 border-t border-zinc-200/80 p-3.5 dark:border-zinc-800">
                      {chains.map((c) => {
                        const draft = chainDrafts[c.chain_id] || {
                          enabled: c.enabled,
                          rpcs: c.rpc_urls.join('\n'),
                          confs: c.required_confirmations,
                        };
                        return (
                          <div
                            key={c.chain_id}
                            className="space-y-2 rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/70"
                          >
                            <div className="flex items-center justify-between">
                              <span className="flex items-center gap-2 text-xs font-semibold">
                                <ChainIcon chainId={c.chain_id} className="h-4 w-4 shrink-0" />
                                {c.name}
                                {c.is_testnet && (
                                  <span className="rounded border border-zinc-200 px-1.5 py-0.5 text-[10px] font-normal text-zinc-500 dark:border-zinc-700">
                                    {a.testnetBadge}
                                  </span>
                                )}
                              </span>
                              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px]">
                                <input
                                  type="checkbox"
                                  checked={draft.enabled}
                                  onChange={(e) =>
                                    setChainDrafts((prev) => ({
                                      ...prev,
                                      [c.chain_id]: { ...draft, enabled: e.target.checked },
                                    }))
                                  }
                                  className="h-3.5 w-3.5 rounded border-zinc-300"
                                />
                                {a.enabledChk}
                              </label>
                            </div>
                            <textarea
                              rows={2}
                              value={draft.rpcs}
                              onChange={(e) =>
                                setChainDrafts((prev) => ({
                                  ...prev,
                                  [c.chain_id]: { ...draft, rpcs: e.target.value },
                                }))
                              }
                              placeholder={a.rpcPh}
                              className="w-full rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono text-[11px] outline-none dark:border-zinc-700 dark:bg-zinc-950"
                            />
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                                <span>{a.confsLabel}</span>
                                <input
                                  type="number"
                                  min={1}
                                  max={64}
                                  value={draft.confs}
                                  onChange={(e) =>
                                    setChainDrafts((prev) => ({
                                      ...prev,
                                      [c.chain_id]: { ...draft, confs: Number(e.target.value) || 1 },
                                    }))
                                  }
                                  className="w-14 rounded border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-950"
                                />
                              </div>
                              <button
                                type="button"
                                disabled={savingChain === c.chain_id}
                                onClick={() => handleSaveChain(c.chain_id)}
                                className="rounded-md bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                              >
                                {savingChain === c.chain_id ? a.applying : a.applyBtn}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                </div>
                  </>
                )}

                {settingsSection === 'branding' && (
                  <>
                {/* Checkout Branding & Card On-Ramp */}
                <form
                  onSubmit={handleSaveSettings}
                  className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60"
                >
                  <h2 className="flex items-center gap-2 text-sm font-semibold">
                    <Palette className="h-4 w-4 text-zinc-500" />
                    {a.brandTitle}
                  </h2>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">{a.brandNameLabel}</label>
                      <input
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        placeholder={a.brandNamePh}
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">{a.accentLabel}</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={brandColor}
                          onChange={(e) => setBrandColor(e.target.value)}
                          className="h-8 w-10 cursor-pointer rounded border border-zinc-200 bg-transparent p-0.5 dark:border-zinc-700"
                        />
                        <input
                          value={brandColor}
                          onChange={(e) => setBrandColor(e.target.value)}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-zinc-500">{a.logoLabel}</label>
                    <input
                      value={brandLogo}
                      onChange={(e) => setBrandLogo(e.target.value)}
                      placeholder="https://your-site.com/logo.png"
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-zinc-500">
                      {pickLocale(locale, {
                        en: 'Customer Support Link (Optional)',
                        'zh-TW': '聯絡客服連結（選填）',
                        'zh-CN': '联系客服链接（选填）',
                        ja: 'サポート連絡先リンク（任意）',
                        ko: '고객 지원 링크 (선택)',
                      })}
                    </label>
                    <input
                      value={supportUrl}
                      onChange={(e) => setSupportUrl(e.target.value)}
                      placeholder="https://t.me/yourhandle / mailto:support@yourdomain.com"
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>

                  <div className="space-y-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        {a.onrampLabel}
                      </label>
                      <select
                        value={onRampProvider}
                        onChange={(e) => setOnRampProvider(e.target.value)}
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                      >
                        <option value="">{a.onrampOff}</option>
                        <option value="coinbase">{a.onrampCb}</option>
                        <option value="transak">{a.onrampTr}</option>
                        <option value="moonpay">{a.onrampMp}</option>
                        <option value="custom">{a.onrampCustom}</option>
                      </select>
                    </div>

                    {onRampProvider !== '' && (
                      <>
                        <div>
                          <label className="mb-1 block text-xs text-zinc-500">
                            {onRampProvider === 'coinbase'
                              ? 'Coinbase App ID'
                              : onRampProvider === 'custom'
                                ? a.onrampKeyCustom
                                : a.onrampKeyPublic}
                          </label>
                          <input
                            value={onRampApiKey}
                            onChange={(e) => setOnRampApiKey(e.target.value)}
                            placeholder={
                              onRampProvider === 'custom'
                                ? 'https://buy.example.com/?to={address}&amount={amount}&token={token}'
                                : a.onrampKeyPh
                            }
                            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                          />
                        </div>

                        {onRampProvider === 'moonpay' && (
                          <div>
                            <label className="mb-1 block text-xs text-zinc-500">
                              {a.mpSecretLabel}
                            </label>
                            <input
                              type="password"
                              name="onramp_secret_key"
                              autoComplete="new-password"
                              value={onRampSecretKey}
                              onChange={(e) => setOnRampSecretKey(e.target.value)}
                              placeholder={
                                settings?.onramp_has_secret
                                  ? a.tgTokenPhSet
                                  : 'sk_live_...'
                              }
                              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                            />
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                  >
                    {savingSettings ? a.saving : a.saveBrandBtn}
                  </button>
                </form>

                {/* SMTP Email Settings (Pro Only — used for Subscription Renewal Emails) */}
                {isProLicensed && (
                  <form
                    onSubmit={handleSaveSettings}
                    className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60"
                  >
                    <div>
                      <h2 className="text-sm font-semibold">{a.smtpTitle}</h2>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {a.smtpDesc}
                      </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs text-zinc-500">{a.smtpHost}</label>
                        <input
                          value={smtpHost}
                          onChange={(e) => setSmtpHost(e.target.value)}
                          placeholder="smtp.resend.com / smtp.gmail.com"
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">{a.smtpPort}</label>
                        <input
                          value={smtpPort}
                          onChange={(e) => setSmtpPort(e.target.value)}
                          placeholder="587"
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">{a.smtpUser}</label>
                        <input
                          name="smtp_user"
                          autoComplete="off"
                          value={smtpUser}
                          onChange={(e) => setSmtpUser(e.target.value)}
                          placeholder="resend / you@gmail.com"
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-zinc-500">{a.smtpPass}</label>
                        <input
                          type="password"
                          name="smtp_pass"
                          autoComplete="new-password"
                          value={smtpPass}
                          onChange={(e) => setSmtpPass(e.target.value)}
                          placeholder={settings?.smtp_has_password ? a.tgTokenPhSet : 're_xxxx...'}
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">{a.smtpFrom}</label>
                      <input
                        value={smtpFrom}
                        onChange={(e) => setSmtpFrom(e.target.value)}
                        placeholder="billing@yourdomain.com"
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                      >
                        {a.saveSmtpBtn}
                      </button>
                      <input
                        type="email"
                        value={smtpTestTo}
                        onChange={(e) => setSmtpTestTo(e.target.value)}
                        placeholder={a.testEmailPh}
                        className="min-w-[180px] flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <button
                        type="button"
                        disabled={testingSmtp || !smtpTestTo.trim()}
                        onClick={handleTestSMTP}
                        className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-800"
                      >
                        {testingSmtp ? a.sending : a.sendTestEmailBtn}
                      </button>
                    </div>
                  </form>
                )}
                  </>
                )}

                {settingsSection === 'security' && (
                  <>
                {/* Security & Password */}
                <div className="h-fit space-y-5 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <form onSubmit={handleChangePassword} className="space-y-3">
                    <div>
                      <h2 className="flex items-center gap-2 text-sm font-semibold">
                        <Lock className="h-4 w-4 text-zinc-500" />
                        {a.pwdTitle}
                      </h2>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {a.pwdDesc}
                      </p>
                    </div>

                    {pwdErr && (
                      <div className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                        {pwdErr}
                      </div>
                    )}

                    <input
                      type="password"
                      autoComplete="current-password"
                      required
                      value={curPwd}
                      onChange={(e) => setCurPwd(e.target.value)}
                      placeholder={a.curPwdPh}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <input
                        type="password"
                        autoComplete="new-password"
                        required
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        placeholder={a.newPwdPh}
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <input
                        type="password"
                        autoComplete="new-password"
                        required
                        value={confirmNewPwd}
                        onChange={(e) => setConfirmNewPwd(e.target.value)}
                        placeholder={a.confirmPwdPh}
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={updatingPwd || !curPwd || !newPwd}
                        className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-40 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                      >
                        {updatingPwd ? a.updating : a.updatePwdBtn}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Two-Factor Auth (2FA) & System Health / DB Backup */}
                <TwoFactorCard onToast={showToast} />
                <SystemHealthAndBackupCard />
                  </>
                )}
                  </div>
                </div>
              </motion.div>
            )}

            {tab === 'subscriptions' && isProBuild && (
              <motion.div key="subscriptions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
                <SubscriptionsView licensed={isProLicensed} onGoSettings={() => setTab('settings')} onToast={showToast} />
              </motion.div>
            )}

            {tab === 'keys' && isProBuild && (
              <motion.div key="keys" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
                <LicenseKeysView licensed={isProLicensed} links={links} onGoSettings={() => setTab('settings')} onToast={showToast} />
              </motion.div>
            )}

            {tab === 'stores' && isProBuild && (
              <motion.div key="stores" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
                <StoresView
                  licensed={isProLicensed}
                  onGoSettings={() => {
                    setTab('settings');
                    setSettingsSection('license');
                  }}
                  onToast={showToast}
                  onChanged={() => {
                    api.proListStores().then((r) => setProStores(r.stores || [])).catch(() => {});
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Slide-Over Order Detail Drawer */}
      <AnimatePresence>
        {selectedOrder && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedOrder(null)}
              className="fixed inset-0 z-40 bg-zinc-950/40 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col justify-between border-l border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
            >
              <div className="space-y-6 overflow-y-auto">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-zinc-950 dark:text-white">
                      {selectedOrder.title}
                    </h2>
                    <p className="mt-0.5 font-mono text-xs text-zinc-400">{selectedOrder.id}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div className="text-xs text-zinc-500">訂單金額</div>
                  <div className="mt-1 tabular-nums text-3xl font-semibold text-zinc-950 dark:text-white">
                    ${selectedOrder.amount_usd}
                  </div>
                  <div className="mt-2 font-mono text-[11px] text-zinc-400">
                    Base units: {selectedOrder.amount_units} (6 decimals)
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex justify-between border-b border-zinc-100 pb-2.5 dark:border-zinc-800">
                    <span className="text-zinc-500">狀態</span>
                    <span className="font-semibold">{selectedOrder.status}</span>
                  </div>
                  <div className="flex justify-between border-b border-zinc-100 pb-2.5 dark:border-zinc-800">
                    <span className="text-zinc-500">實收金額</span>
                    <span className="tabular-nums font-mono">${selectedOrder.received_usd}</span>
                  </div>
                  <div className="space-y-1 border-b border-zinc-100 pb-2.5 dark:border-zinc-800">
                    <div className="flex items-center justify-between text-zinc-500">
                      <span>專屬 HD 收款地址</span>
                      <button
                        type="button"
                        onClick={() => copyText('drawer-addr', selectedOrder.receive_address)}
                        className="text-zinc-900 underline dark:text-zinc-200"
                      >
                        {copiedKey === 'drawer-addr' ? '已複製' : '複製'}
                      </button>
                    </div>
                    <div className="break-all font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                      {selectedOrder.receive_address}
                    </div>
                  </div>
                  {selectedOrder.paid_tx_hash && (
                    <div className="space-y-1 border-b border-zinc-100 pb-2.5 dark:border-zinc-800">
                      <span className="text-zinc-500">鏈上交易 Hash</span>
                      <div className="break-all font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                        {selectedOrder.paid_tx_hash}
                      </div>
                    </div>
                  )}

                  <OrderWebhookLogsPanel orderId={selectedOrder.id} onToast={showToast} />
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                {selectedOrder.status !== 'paid' && (
                  <button
                    type="button"
                    disabled={markingPaid}
                    onClick={async () => {
                      if (!window.confirm('確定您已在自己錢包收到款項，要手動補單並觸發發貨與通知嗎？')) return;
                      setMarkingPaid(true);
                      try {
                        const updated = await api.adminMarkOrderPaid(selectedOrder.id);
                        setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
                        setSelectedOrder(updated);
                        showToast('已手動補單並觸發 Webhook / 序號發放');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : '補單失敗');
                      } finally {
                        setMarkingPaid(false);
                      }
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {markingPaid ? ui.processing : ui.manualPaidBtn}
                  </button>
                )}
                {settings?.flags.pdf_receipts && selectedOrder.status === 'paid' && (
                  <a
                    href={`/api/v1/pro/orders/${selectedOrder.id}/receipt.pdf`}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 py-2.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {ui.downloadPdf}
                  </a>
                )}
                <a
                  href={`/checkout/${selectedOrder.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-950 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                >
                  {ui.openCheckout}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="rounded-lg border border-zinc-200 px-4 py-2.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
                >
                  {ui.close}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Cmd+K / Ctrl+K Quick Command Palette */}
      <AnimatePresence>
        {cmdOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[14vh]">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCmdOpen(false)}
              className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -8 }}
              transition={{ duration: 0.14 }}
              className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#121216]"
            >
              <div className="flex items-center gap-2.5 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
                <Search className="h-4 w-4 text-zinc-400" />
                <input
                  autoFocus
                  value={cmdQuery}
                  onChange={(e) => setCmdQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && cmdQuery.trim()) {
                      setTab('orders');
                      setOrderSearch(cmdQuery.trim());
                      setOrderPage(0);
                      setCmdOpen(false);
                    }
                  }}
                  placeholder={pickLocale(locale, {
                    en: 'Jump to page, settings, or press Enter to search orders...',
                    'zh-TW': '輸入頁面名稱，或輸入訂單編號按 Enter 搜尋...',
                    'zh-CN': '输入页面名称，或输入订单编号按 Enter 搜索...',
                    ja: 'ページへ移動、または注文 ID を入力して Enter...',
                    ko: '페이지 이동 또는 주문 ID 입력 후 Enter...',
                  })}
                  className="w-full bg-transparent text-xs text-zinc-950 outline-none placeholder:text-zinc-400 dark:text-white"
                />
                <kbd className="rounded border border-zinc-200 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 dark:border-zinc-700">
                  ESC
                </kbd>
              </div>
              <div className="max-h-72 overflow-y-auto p-2">
                {cmdQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('orders');
                      setOrderSearch(cmdQuery.trim());
                      setOrderPage(0);
                      setCmdOpen(false);
                    }}
                    className="mb-1 flex w-full items-center justify-between rounded-lg bg-emerald-500/10 px-3 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
                  >
                    <span className="flex items-center gap-2">
                      <Search className="h-3.5 w-3.5" />
                      {pickLocale(locale, {
                        en: `Search orders for "${cmdQuery.trim()}"`,
                        'zh-TW': `在訂單中搜尋「${cmdQuery.trim()}」`,
                        'zh-CN': `在订单中搜索「${cmdQuery.trim()}」`,
                        ja: `注文から「${cmdQuery.trim()}」を検索`,
                        ko: `주문에서 "${cmdQuery.trim()}" 검색`,
                      })}
                    </span>
                    <span className="font-mono text-[10px] opacity-70">Enter</span>
                  </button>
                )}
                {navItems
                  .filter((item) => !cmdQuery.trim() || item.label.toLowerCase().includes(cmdQuery.trim().toLowerCase()))
                  .map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setTab(item.id);
                          setCmdOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800/80"
                      >
                        <Icon className="h-3.5 w-3.5 text-zinc-400" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Software Update Modal */}
      <AnimatePresence>
        {updateModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            onClick={() => setUpdateModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.14 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#111114]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    {updateInfo?.update_available
                      ? pickLocale(locale, {
                          en: `New Version Available (${updateInfo.latest_version})`,
                          'zh-TW': `有新版本可用（${updateInfo.latest_version}）`,
                          'zh-CN': `有新版本可用（${updateInfo.latest_version}）`,
                          ja: `新しいバージョンがあります（${updateInfo.latest_version}）`,
                          ko: `새 버전이 있습니다 (${updateInfo.latest_version})`,
                        })
                      : pickLocale(locale, {
                          en: 'Mintrail Software Version',
                          'zh-TW': 'Mintrail 版本狀態',
                          'zh-CN': 'Mintrail 版本状态',
                          ja: 'Mintrail バージョン情報',
                          ko: 'Mintrail 버전 정보',
                        })}
                  </h3>
                  <p className="mt-1 font-mono text-xs text-zinc-500">
                    {pickLocale(locale, {
                      en: `Current: ${updateInfo?.current_version || 'v1.0.0'}${updateInfo?.latest_version ? ` · Latest: ${updateInfo.latest_version}` : ''}`,
                      'zh-TW': `目前版本：${updateInfo?.current_version || 'v1.0.0'}${updateInfo?.latest_version ? ` · 最新版本：${updateInfo.latest_version}` : ''}`,
                      'zh-CN': `当前版本：${updateInfo?.current_version || 'v1.0.0'}${updateInfo?.latest_version ? ` · 最新版本：${updateInfo.latest_version}` : ''}`,
                      ja: `現在：${updateInfo?.current_version || 'v1.0.0'}${updateInfo?.latest_version ? ` · 最新：${updateInfo.latest_version}` : ''}`,
                      ko: `현재: ${updateInfo?.current_version || 'v1.0.0'}${updateInfo?.latest_version ? ` · 최신: ${updateInfo.latest_version}` : ''}`,
                    })}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={checkingUpdate}
                  onClick={() => {
                    setCheckingUpdate(true);
                    api
                      .adminCheckUpdate(true)
                      .then((res) => {
                        setUpdateInfo(res);
                        showToast(
                          res.update_available
                            ? `${res.latest_version} available`
                            : pickLocale(locale, {
                                en: 'Already up to date',
                                'zh-TW': '目前已是最新版本',
                                'zh-CN': '当前已是最新版本',
                                ja: '最新バージョンです',
                                ko: '최신 버전입니다',
                              })
                        );
                      })
                      .catch(() => {})
                      .finally(() => setCheckingUpdate(false));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
                >
                  <RefreshCw className={`h-3 w-3 ${checkingUpdate ? 'animate-spin' : ''}`} />
                  {pickLocale(locale, {
                    en: 'Check',
                    'zh-TW': '立即檢查',
                    'zh-CN': '立即检查',
                    ja: '再確認',
                    ko: '다시 확인',
                  })}
                </button>
              </div>

              {updateInfo?.release_notes && (
                <div className="mt-4 max-h-40 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs whitespace-pre-wrap text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                  {updateInfo.release_notes}
                </div>
              )}

              <div className="mt-4 space-y-2.5">
                <div className="text-[11px] font-medium text-zinc-500">
                  {pickLocale(locale, {
                    en: 'Single Binary Upgrade (verifies SHA-256 automatically)',
                    'zh-TW': '單執行檔一鍵升級（自動驗證 SHA-256）',
                    'zh-CN': '单文件一键升级（自动校验 SHA-256）',
                    ja: 'シングルバイナリ更新（SHA-256 自動検証）',
                    ko: '단일 바이너리 업그레이드 (SHA-256 자동 검증)',
                  })}
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100">
                  <code>./mintrail upgrade</code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText('./mintrail upgrade');
                      showToast(t('common.copied'));
                    }}
                    className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-[10px] text-zinc-600 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                  >
                    {t('common.copy')}
                  </button>
                </div>

                <div className="text-[11px] font-medium text-zinc-500">Docker Compose</div>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100">
                  <code className="truncate">git pull &amp;&amp; docker compose up -d --build</code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText('git pull && docker compose up -d --build');
                      showToast(t('common.copied'));
                    }}
                    className="shrink-0 rounded border border-zinc-200 bg-white px-2 py-0.5 text-[10px] text-zinc-600 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                  >
                    {t('common.copy')}
                  </button>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2">
                <a
                  href={updateInfo?.release_url || 'https://github.com/T5A111/Mintrail/releases'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  GitHub Releases
                </a>
                <button
                  type="button"
                  onClick={() => setUpdateModalOpen(false)}
                  className="rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  {pickLocale(locale, {
                    en: 'Close',
                    'zh-TW': '關閉',
                    'zh-CN': '关闭',
                    ja: '閉じる',
                    ko: '닫기',
                  })}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
