import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { api, type AdminChainConfig } from '../lib/api';
import { pickLocale, useI18n } from '../lib/i18n';
import { ThemeToggle } from '../components/ThemeToggle';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { MintrailLogo } from '../components/BrandAndChainIcons';
import { XPubGuideAccordion } from '../components/XPubGuideAccordion';
import { OfflineWalletGenerator } from '../components/OfflineWalletGenerator';

interface SetupWizardProps {
  onNavigate: (path: string) => void;
}

const slideVariants = {
  enter: (dir: number) => ({ opacity: 0, x: dir > 0 ? 28 : -28 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir > 0 ? -28 : 28 }),
};

export function SetupWizard({ onNavigate }: SetupWizardProps) {
  const { locale } = useI18n();
  const s = pickLocale(locale, {
    en: {
      step1: 'Admin Account',
      step2: 'Wallet Setup',
      step3: 'Networks',
      invalidXpub: 'Invalid xPub format',
      errChain: 'Enable at least one EVM network',
      errInit: 'Setup failed',
      doneTitle: 'Mintrail is Ready',
      doneDesc: 'Your self-hosted payment gateway is now running and monitoring on-chain transfers. Save these one-time credentials:',
      whSecretLabel: 'Webhook Signing Secret',
      copied: 'Copied',
      copy: 'Copy',
      goAdmin: 'Go to Dashboard',
      s1Title: 'Store Name & Admin Password',
      s1Desc: 'No config files needed—all settings are stored safely in local SQLite.',
      brandLabel: 'Store / Brand Name',
      brandPh: 'e.g. Acme SaaS',
      pwdLabel: 'Admin Password (min 8 chars)',
      pwdPh: 'Enter a strong password',
      confirmLabel: 'Confirm Password',
      confirmPh: 'Re-enter password',
      pwdMismatch: 'Passwords do not match',
      s2Title: 'Receiving Wallet (Zero Private Keys on Server)',
      s2Desc: 'Choose single address or xPub mode—you can switch anytime in Admin Settings.',
      modeAddr: 'Single Address (0x...)',
      modeXpub: 'Unique Address per Order (xPub)',
      addrHint: 'Paste your regular 0x... wallet or exchange deposit address. Concurrent orders are distinguished using tiny decimal offsets (+0.0001).',
      addrLabel: 'Your EVM Receiving Address (Base / Arbitrum / Polygon / BSC)',
      addrInvalid: 'Enter a valid 42-char EVM address (starting with 0x)',
      addrValid: 'Valid address—funds will settle directly to this wallet',
      xpubHint: 'Every order derives a fresh address from your read-only xpub. Private keys (xprv) are strictly rejected.',
      xpubLabel: 'Or paste your existing extended public key (xPub)',
      xpubChecking: 'Validating xPub and deriving addresses...',
      xpubOk: 'Valid xPub! Verify the first 3 derived addresses below:',
      s3Title: 'Select Enabled EVM Networks',
      s3Desc: 'Built-in free public RPCs with automatic failover; expand any chain to add custom RPC URLs (one per line).',
      customRpc: 'Custom RPC',
      hideTestnets: 'Hide Testnets',
      showTestnets: 'Show Testnets (Base Sepolia / Arbitrum Sepolia)',
      prev: 'Back',
      next: 'Next',
      starting: 'Starting gateway...',
      finish: 'Finish Setup & Start Receiving',
    },
    'zh-TW': {
      step1: '管理員帳號',
      step2: '零私鑰收款設定',
      step3: 'EVM 收款網路',
      invalidXpub: '無效的 xPub 格式',
      errChain: '請至少啟用一條 EVM 鏈',
      errInit: '初始化失敗',
      doneTitle: 'Mintrail 已準備就緒！',
      doneDesc: '您的零私鑰收款閘道已啟動並開始監聽鏈上轉帳。請妥善保存以下一次性顯示的開發者憑證：',
      whSecretLabel: 'Webhook 簽名密鑰',
      copied: '已複製',
      copy: '複製',
      goAdmin: '前往管理後台',
      s1Title: '設定商店名稱與管理員密碼',
      s1Desc: '免手動修改設定檔，所有設定將加密安全儲存於本機 SQLite。',
      brandLabel: '品牌 / 商店名稱',
      brandPh: '例如：Acme SaaS',
      pwdLabel: '管理員密碼（至少 8 碼）',
      pwdPh: '輸入高強度密碼',
      confirmLabel: '確認管理員密碼',
      confirmPh: '再次輸入密碼',
      pwdMismatch: '兩次輸入的密碼不一致',
      s2Title: '設定收款錢包（伺服器零私鑰）',
      s2Desc: '選擇單一收款地址或 xPub 派生模式，日後隨時可在後台切換。',
      modeAddr: '單一收款地址（0x...）',
      modeXpub: '多地址派生（xPub）',
      addrHint: '貼上您的 EVM 錢包 0x... 地址即可。同時有多筆待付款訂單時，系統會自動配發微尾數（如 +0.0001）區分訂單。',
      addrLabel: '您的 EVM 收款地址（支援 Base / Arbitrum / Polygon / BSC）',
      addrInvalid: '請輸入正確的 42 字元 EVM 地址（0x 開頭）',
      addrValid: '地址格式正確，資金將直接進入此錢包',
      xpubHint: '每筆訂單由 xpub 自動派生全新收款地址，強制拒絕任何私鑰（xprv）。',
      xpubLabel: '或貼上現有錢包的擴展公鑰（xPub）',
      xpubChecking: '驗證公鑰格式與派生地址中...',
      xpubOk: '格式正確！請核對以下前 3 組派生收款地址',
      s3Title: '選擇要啟用的 EVM 收款鏈',
      s3Desc: '已內建免費公開 RPC 與自動故障轉移，也可展開自訂多組備用 RPC（每行一組）。',
      customRpc: '自訂 RPC',
      hideTestnets: '隱藏測試網（Testnets）',
      showTestnets: '顯示測試網（Base Sepolia / Arbitrum Sepolia）',
      prev: '上一步',
      next: '下一步',
      starting: '啟動收款引擎中...',
      finish: '完成初始化並開始收款',
    },
    'zh-CN': {
      step1: '管理员账号',
      step2: '零私钥收款设置',
      step3: 'EVM 收款网络',
      invalidXpub: '无效的 xPub 格式',
      errChain: '请至少启用一条 EVM 链',
      errInit: '初始化失败',
      doneTitle: 'Mintrail 已准备就绪！',
      doneDesc: '您的零私钥收款网关已启动并开始监听链上转账。请妥善保存以下一次性显示的开发者凭证：',
      whSecretLabel: 'Webhook 签名密钥',
      copied: '已复制',
      copy: '复制',
      goAdmin: '前往管理后台',
      s1Title: '设置商店名称与管理员密码',
      s1Desc: '免手动修改配置文件，所有设置将加密安全储存于本机 SQLite。',
      brandLabel: '品牌 / 商店名称',
      brandPh: '例如：Acme SaaS',
      pwdLabel: '管理员密码（至少 8 位）',
      pwdPh: '输入高强度密码',
      confirmLabel: '确认管理员密码',
      confirmPh: '再次输入密码',
      pwdMismatch: '两次输入的密码不一致',
      s2Title: '设置收款钱包（服务器零私钥）',
      s2Desc: '选择单一收款地址或 xPub 派生模式，日后随时可在后台切换。',
      modeAddr: '单一收款地址（0x...）',
      modeXpub: '多地址派生（xPub）',
      addrHint: '贴上您的 EVM 钱包 0x... 地址即可。同时有多笔待付款订单时，系统会自动配发微尾数（如 +0.0001）区分订单。',
      addrLabel: '您的 EVM 收款地址（支持 Base / Arbitrum / Polygon / BSC）',
      addrInvalid: '请输入正确的 42 字符 EVM 地址（0x 开头）',
      addrValid: '地址格式正确，资金将直接进入此钱包',
      xpubHint: '每笔订单由 xpub 自动派生全新收款地址，强制拒绝任何私钥（xprv）。',
      xpubLabel: '或贴上现有钱包的扩展公钥（xPub）',
      xpubChecking: '验证公钥格式与派生地址中...',
      xpubOk: '格式正确！请核对以下前 3 组派生收款地址',
      s3Title: '选择要启用的 EVM 收款链',
      s3Desc: '已内置免费公开 RPC 与自动故障转移，也可展开自定义多组备用 RPC（每行一组）。',
      customRpc: '自定义 RPC',
      hideTestnets: '隐藏测试网（Testnets）',
      showTestnets: '显示测试网（Base Sepolia / Arbitrum Sepolia）',
      prev: '上一步',
      next: '下一步',
      starting: '启动收款引擎中...',
      finish: '完成初始化并开始收款',
    },
    ja: {
      step1: '管理者アカウント',
      step2: '受取ウォレット',
      step3: '対応ネットワーク',
      invalidXpub: '無効な xPub 形式です',
      errChain: '少なくとも1つの EVM ネットワークを有効にしてください',
      errInit: '初期化に失敗しました',
      doneTitle: 'Mintrail の準備が完了しました',
      doneDesc: 'セルフホスト決済ゲートウェイが起動しました。一度のみ表示される開発者認証情報を保管してください：',
      whSecretLabel: 'Webhook 署名シークレット',
      copied: 'コピー済',
      copy: 'コピー',
      goAdmin: '管理画面へ進む',
      s1Title: 'ストア名と管理者パスワードの設定',
      s1Desc: '設定ファイル編集不要。すべてローカル SQLite に安全に保存されます。',
      brandLabel: 'ブランド / ストア名',
      brandPh: '例：Acme SaaS',
      pwdLabel: '管理者パスワード（8文字以上）',
      pwdPh: '強力なパスワードを入力',
      confirmLabel: 'パスワード確認',
      confirmPh: 'もう一度入力',
      pwdMismatch: 'パスワードが一致しません',
      s2Title: '受取ウォレット設定（サーバー秘密鍵ゼロ）',
      s2Desc: '単一アドレスまたは xPub モードを選択してください（後で変更可能）。',
      modeAddr: '単一アドレス (0x...)',
      modeXpub: '注文ごとの独立アドレス (xPub)',
      addrHint: 'お使いの 0x... アドレスを貼り付けるだけ。同時注文は少額端数（+0.0001 など）で自動判別されます。',
      addrLabel: 'EVM 受取アドレス（Base / Arbitrum / Polygon / BSC）',
      addrInvalid: '0x から始まる 42 文字の有効なアドレスを入力してください',
      addrValid: 'アドレス形式は有効です。売上はこのウォレットへ直接届きます',
      xpubHint: '注文ごとに読み取り専用 xpub から新しいアドレスを生成します。秘密鍵（xprv）は拒否されます。',
      xpubLabel: 'または既存の拡張公開鍵（xPub）を貼り付け',
      xpubChecking: 'xPub と導出アドレスを検証中...',
      xpubOk: '有効な xPub です。以下3件の導出アドレスを確認してください',
      s3Title: '有効にする EVM ネットワークを選択',
      s3Desc: '無料公開 RPC を内蔵しています。必要に応じて独自 RPC を追加できます（1行1URL）。',
      customRpc: '独自 RPC',
      hideTestnets: 'テストネットを隠す',
      showTestnets: 'テストネットを表示 (Base Sepolia / Arbitrum Sepolia)',
      prev: '戻る',
      next: '次へ',
      starting: '起動中...',
      finish: '設定を完了して開始',
    },
    ko: {
      step1: '관리자 계정',
      step2: '수금 지갑 설정',
      step3: '네트워크 선택',
      invalidXpub: '유효하지 않은 xPub 형식입니다',
      errChain: '최소 1개 이상의 EVM 네트워크를 활성화하세요',
      errInit: '초기화 실패',
      doneTitle: 'Mintrail 설정 완료',
      doneDesc: '자체 호스팅 결제 게이트웨이가 시작되었습니다. 1회만 표시되는 개발자 인증 정보를 안전하게 보관하세요:',
      whSecretLabel: 'Webhook 서명 시크릿',
      copied: '복사됨',
      copy: '복사',
      goAdmin: '관리자 대시보드로 이동',
      s1Title: '상점 이름 및 관리자 비밀번호 설정',
      s1Desc: '별도 설정 파일 없이 모든 설정이 로컬 SQLite에 안전하게 저장됩니다.',
      brandLabel: '브랜드 / 상점 이름',
      brandPh: '예: Acme SaaS',
      pwdLabel: '관리자 비밀번호 (8자 이상)',
      pwdPh: '강력한 비밀번호 입력',
      confirmLabel: '비밀번호 확인',
      confirmPh: '비밀번호 재입력',
      pwdMismatch: '비밀번호가 일치하지 않습니다',
      s2Title: '수금 지갑 설정 (서버 개인키 제로)',
      s2Desc: '단일 주소 또는 xPub 모드를 선택하세요 (설정에서 언제든 변경 가능).',
      modeAddr: '단일 입금 주소 (0x...)',
      modeXpub: '주문별 독립 주소 (xPub)',
      addrHint: '0x... 지갑이나 거래소 입금 주소를 붙여넣으세요. 동시 주문은 미세 소수점(+0.0001)으로 구분됩니다.',
      addrLabel: 'EVM 입금 주소 (Base / Arbitrum / Polygon / BSC)',
      addrInvalid: '0x로 시작하는 42자 EVM 주소를 입력하세요',
      addrValid: '유효한 주소입니다. 결제 대금이 이 지갑으로 직접 입금됩니다',
      xpubHint: '모든 주문에 읽기 전용 xpub에서 새 주소를 파생합니다. 개인키(xprv)는 거부됩니다.',
      xpubLabel: '또는 기존 확장 공개키(xPub) 붙여넣기',
      xpubChecking: 'xPub 및 파생 주소 확인 중...',
      xpubOk: '유효한 xPub입니다! 아래 첫 3개 파생 주소를 확인하세요',
      s3Title: '활성화할 EVM 네트워크 선택',
      s3Desc: '무료 공용 RPC가 기본 내장되어 있으며 필요 시 커스텀 RPC를 추가할 수 있습니다.',
      customRpc: '커스텀 RPC',
      hideTestnets: '테스트넷 숨기기',
      showTestnets: '테스트넷 표시 (Base Sepolia / Arbitrum Sepolia)',
      prev: '이전',
      next: '다음',
      starting: '게이트웨이 시작 중...',
      finish: '초기화 완료 및 수금 시작',
    },
  });

  const STEPS = [
    { id: 1, label: s.step1, icon: Lock },
    { id: 2, label: s.step2, icon: Wallet },
    { id: 3, label: s.step3, icon: Layers },
  ] as const;
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);

  // Step 1 state
  const [brandName, setBrandName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Step 2 state (Dual mode: Quick 0x address OR Pro xPub)
  const [receiveMode, setReceiveMode] = useState<'address' | 'xpub'>('address');
  const [staticAddress, setStaticAddress] = useState('');
  const [xpub, setXpub] = useState('');
  const [validatingXPub, setValidatingXPub] = useState(false);
  const [xpubValid, setXpubValid] = useState(false);
  const [previewAddresses, setPreviewAddresses] = useState<string[]>([]);
  const [xpubError, setXpubError] = useState('');

  // Step 3 state
  const [chains, setChains] = useState<AdminChainConfig[]>([]);
  const [selectedChains, setSelectedChains] = useState<Record<string, boolean>>({
    base: true,
    arbitrum: true,
    polygon: true,
  });
  const [customRpcs, setCustomRpcs] = useState<Record<string, string>>({});
  const [expandedRpc, setExpandedRpc] = useState<Record<string, boolean>>({});
  const [showTestnets, setShowTestnets] = useState(false);

  // Submission & completion state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completedCreds, setCompletedCreds] = useState<{
    apiKey: string;
    webhookSecret: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSetupStatus()
      .then((res) => {
        if (res.setup_completed) {
          onNavigate('/admin');
          return;
        }
        setChains(res.chains || []);
        const initialRpcs: Record<string, string> = {};
        for (const c of res.chains || []) {
          initialRpcs[c.chain_id] = (c.rpc_urls || []).join('\n');
        }
        setCustomRpcs(initialRpcs);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [onNavigate]);

  const goStep = (next: number) => {
    setError('');
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  const handleValidateXPub = async (value: string) => {
    setXpub(value);
    setXpubValid(false);
    setPreviewAddresses([]);
    setXpubError('');

    const trimmed = value.trim();
    if (trimmed.length < 20) return;

    setValidatingXPub(true);
    try {
      const res = await api.validateXPub(trimmed);
      setXpubValid(res.valid);
      setPreviewAddresses(res.preview_addresses || []);
    } catch (err) {
      setXpubError(err instanceof Error ? err.message : s.invalidXpub);
    } finally {
      setValidatingXPub(false);
    }
  };

  const handleComplete = async () => {
    setError('');
    const enabledList = chains.map((c) => {
      const lines = (customRpcs[c.chain_id] || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      return {
        chain_id: c.chain_id,
        enabled: !!selectedChains[c.chain_id],
        rpc_urls: lines.length > 0 ? lines : undefined,
      };
    });

    if (!enabledList.some((c) => c.enabled)) {
      setError(s.errChain);
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.completeSetup({
        admin_password: password,
        receive_mode: receiveMode,
        static_address: receiveMode === 'address' ? staticAddress.trim() : undefined,
        xpub: receiveMode === 'xpub' ? xpub.trim() : undefined,
        brand_name: brandName.trim() || 'Mintrail Store',
        chains: enabledList,
      });
      setCompletedCreds({
        apiKey: res.api_key,
        webhookSecret: res.webhook_secret,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : s.errInit);
    } finally {
      setSubmitting(false);
    }
  };

  const copyValue = async (key: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const step1Valid = password.length >= 8 && password === confirmPassword;
  const staticAddrValid = /^0x[0-9a-fA-F]{40}$/.test(staticAddress.trim());
  const step2Valid = receiveMode === 'address' ? staticAddrValid : xpubValid;
  const mainnets = chains.filter((c) => !c.is_testnet);
  const testnets = chains.filter((c) => c.is_testnet);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-zinc-50 px-4 py-10 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="relative mx-auto max-w-2xl">
        {/* Top bar */}
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <MintrailLogo className="h-8 w-8" />
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-zinc-950 dark:text-white">
                Mintrail
              </span>
              <span className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                Setup
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>

        {/* Main Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8 dark:border-zinc-800 dark:bg-zinc-900/90"
        >
          {completedCreds ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >
              <div className="flex flex-col items-center text-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.1 }}
                  className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500"
                >
                  <CheckCircle2 className="h-9 w-9" />
                </motion.div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  {s.doneTitle}
                </h1>
                <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  {s.doneDesc}
                </p>
              </div>

              <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                {[
                  { key: 'api', label: 'Developer API Key (Bearer)', value: completedCreds.apiKey },
                  { key: 'wh', label: s.whSecretLabel, value: completedCreds.webhookSecret },
                ].map((item) => (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <KeyRound className="h-3.5 w-3.5 text-emerald-500" />
                        {item.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyValue(item.key, item.value)}
                        className="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-500 dark:text-emerald-400"
                      >
                        {copiedField === item.key ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> {s.copied}
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> {s.copy}
                          </>
                        )}
                      </button>
                    </div>
                    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                type="button"
                onClick={() => onNavigate('/admin')}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white shadow-glow transition hover:bg-emerald-500"
              >
                {s.goAdmin}
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </motion.div>
          ) : (
            <>
              {/* Stepper Header */}
              <div className="mb-8">
                <div className="grid grid-cols-3 gap-2">
                  {STEPS.map((s) => {
                    const Icon = s.icon;
                    const active = step === s.id;
                    const done = step > s.id;
                    return (
                      <div key={s.id} className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                              done
                                ? 'bg-emerald-500 text-white'
                                : active
                                  ? 'bg-emerald-500/15 text-emerald-600 ring-2 ring-emerald-500/30 dark:text-emerald-400'
                                  : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                            }`}
                          >
                            {done ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                          </div>
                          <span
                            className={`text-xs font-medium ${
                              active || done
                                ? 'text-slate-900 dark:text-white'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {s.label}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <motion.div
                            initial={false}
                            animate={{ width: done || active ? '100%' : '0%' }}
                            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                            className={`h-full rounded-full ${
                              done ? 'bg-emerald-500' : 'bg-emerald-500/70'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Error banner */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="mb-5 flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Step Content */}
              <div className="relative min-h-[300px]">
                <AnimatePresence mode="wait" custom={direction}>
                  {step === 1 && (
                    <motion.div
                      key="step1"
                      custom={direction}
                      variants={slideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-5"
                    >
                      <div>
                        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                          {s.s1Title}
                        </h1>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          {s.s1Desc}
                        </p>
                      </div>

                      <div className="space-y-4">
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                            {s.brandLabel}
                          </label>
                          <input
                            type="text"
                            value={brandName}
                            onChange={(e) => setBrandName(e.target.value)}
                            placeholder={s.brandPh}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                            {s.pwdLabel}
                          </label>
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder={s.pwdPh}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                            {s.confirmLabel}
                          </label>
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder={s.confirmPh}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                          />
                          {confirmPassword.length > 0 && password !== confirmPassword && (
                            <p className="mt-1.5 text-xs text-rose-500">{s.pwdMismatch}</p>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {step === 2 && (
                    <motion.div
                      key="step2"
                      custom={direction}
                      variants={slideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-4"
                    >
                      <div>
                        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                          {s.s2Title}
                        </h1>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          {s.s2Desc}
                        </p>
                      </div>

                      {/* Mode Selector Tabs */}
                      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1 dark:bg-slate-950">
                        <button
                          type="button"
                          onClick={() => setReceiveMode('address')}
                          className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                            receiveMode === 'address'
                              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {s.modeAddr}
                        </button>
                        <button
                          type="button"
                          onClick={() => setReceiveMode('xpub')}
                          className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                            receiveMode === 'xpub'
                              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {s.modeXpub}
                        </button>
                      </div>

                      {receiveMode === 'address' ? (
                        <div className="space-y-3">
                          <div className="flex items-start gap-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/70 p-3.5 text-xs leading-relaxed text-emerald-900 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200">
                            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span>{s.addrHint}</span>
                          </div>

                          <div>
                            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                              {s.addrLabel}
                            </label>
                            <input
                              type="text"
                              value={staticAddress}
                              onChange={(e) => setStaticAddress(e.target.value)}
                              placeholder="0x71C7656EC7ab88b098defB751B7401B5f6d8976F"
                              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                            />
                            <div className="mt-2 text-xs">
                              {staticAddress.trim().length > 0 && !staticAddrValid && (
                                <span className="text-rose-500">{s.addrInvalid}</span>
                              )}
                              {staticAddrValid && (
                                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> {s.addrValid}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="flex items-start gap-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/70 p-3.5 text-xs leading-relaxed text-emerald-900 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200">
                            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span>{s.xpubHint}</span>
                          </div>

                          <OfflineWalletGenerator onApplyXPub={(generated) => handleValidateXPub(generated)} />

                          <div>
                            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                              {s.xpubLabel}
                            </label>
                            <textarea
                              rows={3}
                              value={xpub}
                              onChange={(e) => handleValidateXPub(e.target.value)}
                              placeholder="xpub661MyMwAqRbc..."
                              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                            />
                            <div className="mt-2 flex items-center gap-2 text-xs">
                              {validatingXPub && (
                                <span className="inline-flex items-center gap-1.5 text-slate-500">
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> {s.xpubChecking}
                                </span>
                              )}
                              {xpubError && <span className="text-rose-500">{xpubError}</span>}
                              {xpubValid && (
                                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> {s.xpubOk}
                                </span>
                              )}
                            </div>
                          </div>

                          <XPubGuideAccordion />

                          <AnimatePresence>
                            {previewAddresses.length > 0 && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                              >
                                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                  Derived EVM Addresses Preview
                                </div>
                                <div className="space-y-1.5">
                                  {previewAddresses.map((addr, i) => (
                                    <div
                                      key={addr}
                                      className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 font-mono text-xs text-slate-700 dark:bg-slate-900 dark:text-slate-300"
                                    >
                                      <span className="text-slate-400">#{i}</span>
                                      <span className="truncate pl-3">{addr}</span>
                                    </div>
                                  ))}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {step === 3 && (
                    <motion.div
                      key="step3"
                      custom={direction}
                      variants={slideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-5"
                    >
                      <div>
                        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                          {s.s3Title}
                        </h1>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          {s.s3Desc}
                        </p>
                      </div>

                      <div className="space-y-2.5">
                        {mainnets.map((c) => {
                          const enabled = !!selectedChains[c.chain_id];
                          const rpcOpen = !!expandedRpc[c.chain_id];
                          return (
                            <div
                              key={c.chain_id}
                              className={`rounded-2xl border transition-colors ${
                                enabled
                                  ? 'border-emerald-500/40 bg-emerald-50/40 dark:border-emerald-500/30 dark:bg-emerald-500/5'
                                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/50'
                              }`}
                            >
                              <div className="flex items-center justify-between p-3.5">
                                <label className="flex flex-1 cursor-pointer items-center gap-3">
                                  <input
                                    type="checkbox"
                                    checked={enabled}
                                    onChange={(e) =>
                                      setSelectedChains((prev) => ({
                                        ...prev,
                                        [c.chain_id]: e.target.checked,
                                      }))
                                    }
                                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                  />
                                  <div>
                                    <div className="text-sm font-medium text-slate-900 dark:text-white">
                                      {c.name}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">
                                      Chain ID {c.evm_chain_id} · USDC / USDT
                                    </div>
                                  </div>
                                </label>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedRpc((prev) => ({ ...prev, [c.chain_id]: !rpcOpen }))
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                >
                                  {s.customRpc}
                                  <ChevronDown
                                    className={`h-3.5 w-3.5 transition-transform ${rpcOpen ? 'rotate-180' : ''}`}
                                  />
                                </button>
                              </div>

                              <AnimatePresence>
                                {rpcOpen && (
                                  <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="overflow-hidden border-t border-slate-200/70 px-3.5 pb-3.5 pt-2.5 dark:border-slate-800"
                                  >
                                    <textarea
                                      rows={2}
                                      value={customRpcs[c.chain_id] || ''}
                                      onChange={(e) =>
                                        setCustomRpcs((prev) => ({
                                          ...prev,
                                          [c.chain_id]: e.target.value,
                                        }))
                                      }
                                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-700 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                                    />
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          );
                        })}
                      </div>

                      {testnets.length > 0 && (
                        <div>
                          <button
                            type="button"
                            onClick={() => setShowTestnets((v) => !v)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                          >
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${showTestnets ? 'rotate-180' : ''}`}
                            />
                            {showTestnets ? s.hideTestnets : s.showTestnets}
                          </button>

                          <AnimatePresence>
                            {showTestnets && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="mt-2.5 space-y-2 overflow-hidden"
                              >
                                {testnets.map((c) => {
                                  const enabled = !!selectedChains[c.chain_id];
                                  return (
                                    <label
                                      key={c.chain_id}
                                      className={`flex cursor-pointer items-center justify-between rounded-2xl border p-3 transition-colors ${
                                        enabled
                                          ? 'border-emerald-500/40 bg-emerald-50/40 dark:border-emerald-500/30 dark:bg-emerald-500/5'
                                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/50'
                                      }`}
                                    >
                                      <div className="flex items-center gap-3">
                                        <input
                                          type="checkbox"
                                          checked={enabled}
                                          onChange={(e) =>
                                            setSelectedChains((prev) => ({
                                              ...prev,
                                              [c.chain_id]: e.target.checked,
                                            }))
                                          }
                                          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                        />
                                        <div>
                                          <div className="text-sm font-medium text-slate-900 dark:text-white">
                                            {c.name}
                                          </div>
                                          <div className="text-xs text-slate-500 dark:text-slate-400">
                                            Chain ID {c.evm_chain_id} · Testnet USDC
                                          </div>
                                        </div>
                                      </div>
                                    </label>
                                  );
                                })}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Footer Actions */}
              <div className="mt-8 flex items-center justify-between border-t border-slate-200/70 pt-5 dark:border-slate-800">
                {step > 1 ? (
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    onClick={() => goStep(step - 1)}
                    className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    {s.prev}
                  </motion.button>
                ) : (
                  <div />
                )}

                {step < 3 ? (
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    disabled={(step === 1 && !step1Valid) || (step === 2 && !step2Valid)}
                    onClick={() => goStep(step + 1)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    {s.next}
                    <ArrowRight className="h-4 w-4" />
                  </motion.button>
                ) : (
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    disabled={submitting}
                    onClick={handleComplete}
                    className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {s.starting}
                      </>
                    ) : (
                      <>
                        {s.finish}
                        <Check className="h-4 w-4" />
                      </>
                    )}
                  </motion.button>
                )}
              </div>
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
}
