import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  api,
  type PaymentLinkDTO,
  type ProLicenseStatusDTO,
  type ProProductKeyDTO,
  type ProStoreDTO,
  type ProSubscriptionDTO,
} from '../lib/api';
import { pickLocale, useI18n } from '../lib/i18n';

function LockedNotice({ onGoSettings }: { onGoSettings: () => void }) {
  const { locale } = useI18n();
  const c = pickLocale(locale, {
    en: { msg: 'No valid Pro license activated yet. Activate your license key in Settings.', btn: 'Activate License' },
    'zh-TW': { msg: '尚未匯入有效的 Pro 授權碼，請先至「收款設定」完成授權驗證。', btn: '前往啟用授權' },
    'zh-CN': { msg: '尚未导入有效的 Pro 授权码，请先至「收款设置」完成授权验证。', btn: '前往启用授权' },
    ja: { msg: '有効な Pro ライセンスが未登録です。「設定」画面でライセンスを有効化してください。', btn: 'ライセンスを有効化' },
    ko: { msg: '유효한 Pro 라이선스가 아직 활성화되지 않았습니다. 설정에서 활성화해 주세요.', btn: '라이선스 활성화' },
  });
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="text-xs text-zinc-600 dark:text-zinc-400">{c.msg}</div>
      <button
        type="button"
        onClick={onGoSettings}
        className="rounded-lg bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
      >
        {c.btn}
      </button>
    </div>
  );
}

export function StoresView({
  licensed,
  onGoSettings,
  onToast,
  onChanged,
}: {
  licensed: boolean;
  onGoSettings: () => void;
  onToast: (msg: string) => void;
  onChanged?: () => void;
}) {
  const { locale } = useI18n();
  const [stores, setStores] = useState<ProStoreDTO[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#10b981');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mintrail.app';

  const c = pickLocale(locale, {
    en: {
      title: 'Create Store',
      editTitle: 'Edit Store',
      desc: 'Run multiple brands or sites on one Mintrail server with independent Logo, Name, Theme Color, Webhook, and dedicated EPay endpoint.',
      slugLabel: 'Store Slug (letters/numbers)',
      slugPh: 'e.g. routex',
      nameLabel: 'Store Name',
      namePh: 'e.g. Routex AI Relay',
      logoLabel: 'Store Logo URL (Optional)',
      logoPh: 'https://yourdomain.com/logo.png',
      colorLabel: 'Brand Primary Color',
      whLabel: 'Independent Webhook URL (Optional)',
      whPh: 'e.g. https://yourdomain.com/api/webhook',
      submit: 'Add Store',
      saveEdit: 'Save Changes',
      cancelEdit: 'Cancel',
      empty: 'No additional stores created yet.',
      added: (n: string) => `Created store ${n}`,
      updated: (n: string) => `Updated store ${n}`,
      rotated: (n: string) => `Rotated EPay secret for ${n}`,
      copied: 'Copied',
      epayTitle: 'Dedicated EPay Endpoint (NewAPI / OneAPI / Dujiaoka)',
      epayUrl: 'Gateway URL',
      epayPid: 'Merchant ID (PID)',
      epayKey: 'Store EPay Secret',
      rotate: 'Rotate Key',
    },
    'zh-TW': {
      title: '建立店鋪',
      editTitle: '編輯店鋪設定',
      desc: '同時經營多個網站或品牌時，可為每個分店獨立設定 Logo、店名、主題色、Webhook 與專屬易支付（EPay）接口和密鑰。',
      slugLabel: '店鋪代碼（英文或數字，也作為易支付 PID）',
      slugPh: '例如：routex',
      nameLabel: '店鋪名稱（顯示於結帳頁）',
      namePh: '例如：Routex 中轉站',
      logoLabel: '店鋪 Logo 圖片網址（選填）',
      logoPh: 'https://yourdomain.com/logo.png',
      colorLabel: '店鋪主題色',
      whLabel: '獨立 Webhook 通知網址（選填）',
      whPh: '例如：https://yourdomain.com/api/webhook',
      submit: '新增店鋪',
      saveEdit: '儲存變更',
      cancelEdit: '取消編輯',
      empty: '尚未建立額外店鋪。',
      added: (n: string) => `已新增店鋪 ${n}`,
      updated: (n: string) => `已更新店鋪 ${n}`,
      rotated: (n: string) => `已重設 ${n} 的易支付密鑰`,
      copied: '已複製',
      epayTitle: '專屬易支付（EPay）接口（NewAPI / OneAPI / 獨角數卡）',
      epayUrl: '專屬支付接口',
      epayPid: '商戶號 (PID)',
      epayKey: '獨立商戶密鑰 (Key)',
      rotate: '重設密鑰',
    },
    'zh-CN': {
      title: '创建店铺',
      editTitle: '编辑店铺设置',
      desc: '同时经营多个网站或品牌时，可为每个分店独立设置 Logo、店名、主题色、Webhook 与专属易支付（EPay）接口和密钥。',
      slugLabel: '店铺代码（英文或数字，也作为易支付 PID）',
      slugPh: '例如：routex',
      nameLabel: '店铺名称（显示于结账页）',
      namePh: '例如：Routex 中转站',
      logoLabel: '店铺 Logo 图片网址（选填）',
      logoPh: 'https://yourdomain.com/logo.png',
      colorLabel: '店铺主题色',
      whLabel: '独立 Webhook 通知网址（选填）',
      whPh: '例如：https://yourdomain.com/api/webhook',
      submit: '新增店铺',
      saveEdit: '保存变更',
      cancelEdit: '取消编辑',
      empty: '尚未创建额外店铺。',
      added: (n: string) => `已新增店铺 ${n}`,
      updated: (n: string) => `已更新店铺 ${n}`,
      rotated: (n: string) => `已重置 ${n} 的易支付密钥`,
      copied: '已复制',
      epayTitle: '专属易支付（EPay）接口（NewAPI / OneAPI / 独角数卡）',
      epayUrl: '专属支付接口',
      epayPid: '商户号 (PID)',
      epayKey: '独立商户密钥 (Key)',
      rotate: '重置密钥',
    },
    ja: {
      title: 'ストアを作成',
      editTitle: 'ストアを編集',
      desc: '複数ブランドごとにロゴ・ストア名・テーマカラー・Webhook・専用 EPay エンドポイントを個別設定できます。',
      slugLabel: 'ストアスラッグ（英数字）',
      slugPh: '例：routex',
      nameLabel: 'ストア名',
      namePh: '例：Routex App',
      logoLabel: 'ロゴ URL（任意）',
      logoPh: 'https://yourdomain.com/logo.png',
      colorLabel: 'ブランドカラー',
      whLabel: '個別 Webhook URL（任意）',
      whPh: '例：https://yourdomain.com/api/webhook',
      submit: 'ストアを追加',
      saveEdit: '変更を保存',
      cancelEdit: 'キャンセル',
      empty: '追加ストアはまだありません。',
      added: (n: string) => `ストア ${n} を追加しました`,
      updated: (n: string) => `ストア ${n} を更新しました`,
      rotated: (n: string) => `${n} の EPay キーを再生成しました`,
      copied: 'コピーしました',
      epayTitle: '専用 EPay エンドポイント',
      epayUrl: 'ゲートウェイ URL',
      epayPid: 'マーチャント ID (PID)',
      epayKey: '個別シークレットキー',
      rotate: 'キー再生成',
    },
    ko: {
      title: '스토어 생성',
      editTitle: '스토어 수정',
      desc: '브랜드별로 로고, 이름, 테마 색상, Webhook 및 전용 EPay 엔드포인트와 키를 독립적으로 설정할 수 있습니다.',
      slugLabel: '스토어 슬러그 (영문/숫자)',
      slugPh: '예: routex',
      nameLabel: '스토어 이름',
      namePh: '예: Routex App',
      logoLabel: '로고 URL (선택)',
      logoPh: 'https://yourdomain.com/logo.png',
      colorLabel: '브랜드 테마 색상',
      whLabel: '개별 Webhook URL (선택)',
      whPh: '예: https://yourdomain.com/api/webhook',
      submit: '스토어 추가',
      saveEdit: '변경 저장',
      cancelEdit: '취소',
      empty: '생성된 추가 스토어가 없습니다.',
      added: (n: string) => `스토어 ${n} 생성됨`,
      updated: (n: string) => `스토어 ${n} 업데이트됨`,
      rotated: (n: string) => `${n}의 EPay 키가 재발급되었습니다`,
      copied: '복사됨',
      epayTitle: '전용 EPay 엔드포인트',
      epayUrl: '게이트웨이 URL',
      epayPid: '가맹점 ID (PID)',
      epayKey: '전용 시크릿 키',
      rotate: '키 재발급',
    },
  });

  useEffect(() => {
    if (!licensed) return;
    api.proListStores().then((r) => setStores(r.stores || [])).catch(() => {});
  }, [licensed]);

  if (!licensed) return <LockedNotice onGoSettings={onGoSettings} />;

  const resetForm = () => {
    setEditingId(null);
    setSlug('');
    setName('');
    setLogoUrl('');
    setPrimaryColor('#10b981');
    setWebhookUrl('');
  };

  const startEdit = (s: ProStoreDTO) => {
    setEditingId(s.id);
    setSlug(s.slug);
    setName(s.name);
    setLogoUrl(s.logo_url || '');
    setPrimaryColor(s.primary_color || '#10b981');
    setWebhookUrl(s.webhook_url || '');
  };

  const copyText = (val: string) => {
    navigator.clipboard.writeText(val);
    onToast(c.copied);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        const updated = await api.proUpdateStore(editingId, {
          name: name.trim(),
          logo_url: logoUrl.trim(),
          primary_color: primaryColor.trim() || '#10b981',
          webhook_url: webhookUrl.trim(),
        });
        setStores((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
        resetForm();
        onChanged?.();
        onToast(c.updated(updated.name));
      } else {
        const created = await api.proCreateStore({
          slug: slug.trim(),
          name: name.trim(),
          logo_url: logoUrl.trim(),
          primary_color: primaryColor.trim() || '#10b981',
          webhook_url: webhookUrl.trim(),
        });
        setStores((prev) => [created, ...prev]);
        resetForm();
        onChanged?.();
        onToast(c.added(created.name));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="h-fit space-y-3 rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-4 dark:border-zinc-800 dark:bg-zinc-900/60"
      >
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            {editingId ? <Pencil className="h-4 w-4 text-emerald-500" /> : <Plus className="h-4 w-4" />}
            {editingId ? c.editTitle : c.title}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">{c.desc}</p>
        </div>
        <div>
          <label className="mb-1 block text-xs text-zinc-500">{c.slugLabel}</label>
          <input
            required
            disabled={!!editingId}
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder={c.slugPh}
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-zinc-500">{c.nameLabel}</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={c.namePh}
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-zinc-500">{c.logoLabel}</label>
          <div className="flex items-center gap-2">
            <input
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder={c.logoPh}
              className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
            />
            {logoUrl.trim() && (
              <img
                src={logoUrl.trim()}
                alt="logo preview"
                className="h-8 w-8 shrink-0 rounded-lg border border-zinc-200 object-cover dark:border-zinc-700"
              />
            )}
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs text-zinc-500">{c.colorLabel}</label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : '#10b981'}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="h-8 w-10 cursor-pointer rounded border border-zinc-200 bg-transparent p-0.5 dark:border-zinc-700"
            />
            <input
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              placeholder="#10b981"
              className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs text-zinc-500">{c.whLabel}</label>
          <input
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder={c.whPh}
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 rounded-lg bg-zinc-950 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950"
          >
            {editingId ? c.saveEdit : c.submit}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {c.cancelEdit}
            </button>
          )}
        </div>
      </form>

      <div className="space-y-3 lg:col-span-8">
        {stores.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 p-10 text-center text-xs text-zinc-400 dark:border-zinc-800">
            {c.empty}
          </div>
        ) : (
          stores.map((s) => {
            const epaySubmit = `${origin}/epay/${s.slug}/submit.php`;
            return (
              <div
                key={s.id}
                className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {s.logo_url ? (
                      <img
                        src={s.logo_url}
                        alt={s.name}
                        className="h-10 w-10 rounded-xl border border-zinc-200 object-cover dark:border-zinc-700"
                      />
                    ) : (
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white"
                        style={{ backgroundColor: s.primary_color || '#10b981' }}
                      >
                        {s.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{s.name}</span>
                        <span
                          className="inline-block h-3 w-3 rounded-full border border-black/10"
                          style={{ backgroundColor: s.primary_color || '#10b981' }}
                          title={s.primary_color || '#10b981'}
                        />
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                          {s.slug}
                        </span>
                      </div>
                      {s.webhook_url && (
                        <div className="mt-0.5 font-mono text-[11px] text-zinc-400">{s.webhook_url}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(s)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                      title={c.editTitle}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.proDeleteStore(s.id);
                        if (editingId === s.id) resetForm();
                        setStores((prev) => prev.filter((x) => x.id !== s.id));
                        onChanged?.();
                      }}
                      className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Per-Store Dedicated EPay Credentials */}
                <div className="mt-3.5 space-y-2 rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3 text-[11px] dark:border-zinc-800 dark:bg-zinc-950/60">
                  <div className="font-semibold text-zinc-600 dark:text-zinc-300">{c.epayTitle}</div>
                  <div className="grid gap-1.5 sm:grid-cols-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="shrink-0 text-zinc-500">{c.epayUrl}:</span>
                      <div className="flex min-w-0 items-center gap-1.5">
                        <code className="truncate font-mono text-zinc-800 dark:text-zinc-200">{epaySubmit}</code>
                        <button
                          type="button"
                          onClick={() => copyText(epaySubmit)}
                          className="shrink-0 rounded border border-zinc-200 bg-white p-1 text-zinc-500 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:text-white"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="shrink-0 text-zinc-500">{c.epayPid}:</span>
                      <div className="flex items-center gap-1.5">
                        <code className="font-mono text-zinc-800 dark:text-zinc-200">{s.slug}</code>
                        <button
                          type="button"
                          onClick={() => copyText(s.slug)}
                          className="shrink-0 rounded border border-zinc-200 bg-white p-1 text-zinc-500 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:text-white"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="shrink-0 text-zinc-500">{c.epayKey}:</span>
                      <div className="flex min-w-0 items-center gap-1.5">
                        <code className="truncate font-mono text-emerald-700 dark:text-emerald-400">
                          {s.epay_secret || '(global webhook secret)'}
                        </code>
                        {s.epay_secret && (
                          <button
                            type="button"
                            onClick={() => copyText(s.epay_secret)}
                            className="shrink-0 rounded border border-zinc-200 bg-white p-1 text-zinc-500 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:text-white"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            const updated = await api.proRotateStoreEPaySecret(s.id);
                            setStores((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
                            onToast(c.rotated(updated.name));
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] text-zinc-600 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                          title={c.rotate}
                        >
                          <RefreshCw className="h-2.5 w-2.5" />
                          {c.rotate}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function LicenseKeysView({
  licensed,
  links,
  onGoSettings,
  onToast,
}: {
  licensed: boolean;
  links: PaymentLinkDTO[];
  onGoSettings: () => void;
  onToast: (msg: string) => void;
}) {
  const { locale } = useI18n();
  const [keys, setKeys] = useState<ProProductKeyDTO[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [availCount, setAvailCount] = useState(0);
  const [assignedCount, setAssignedCount] = useState(0);

  // Import form state
  const [linkId, setLinkId] = useState('*');
  const [batch, setBatch] = useState('');
  const [importing, setImporting] = useState(false);

  // Filter & selection state
  const [filterLink, setFilterLink] = useState('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'available' | 'assigned'>('all');
  const [searchQ, setSearchQ] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reassignTarget, setReassignTarget] = useState('*');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const c = pickLocale(locale, {
    en: {
      title: 'Import License Keys',
      desc: 'Auto-assigns 1 unused key upon payment and displays it on checkout + PDF receipt + email.',
      allOpt: 'All Orders (*)',
      allProducts: 'All Products',
      forLink: 'Product: ',
      ph: 'One key per line, e.g.\nMTRPRO.xxxx.yyyy\nMTRPRO.aaaa.bbbb',
      btn: 'Import Keys',
      importing: 'Importing...',
      statTotal: 'Total',
      statAvail: 'Available',
      statAssigned: 'Assigned',
      stAll: 'All',
      stAvail: 'Available',
      stAssigned: 'Assigned',
      searchPh: 'Search key or order ID...',
      selectAll: 'Select visible',
      selectedN: (n: number) => `${n} selected`,
      moveBtn: 'Move Product',
      delSelectedBtn: 'Delete Selected',
      clearAvailBtn: 'Clear Unassigned',
      confirmClear: 'Delete ALL unassigned keys under the current product filter?',
      empty: 'No license keys match the current filter.',
      assignedTag: (oid: string) => `Assigned · ${oid}`,
      availTag: 'Available',
      imported: (n: number) => `Imported ${n} keys`,
      deleted: (n: number) => `Deleted ${n} keys`,
      moved: (n: number) => `Updated ${n} unassigned keys`,
      copied: 'Copied',
      showingNote: (shown: number, total: number) => `Showing latest ${shown} of ${total} keys`,
    },
    'zh-TW': {
      title: '匯入序號庫存',
      desc: '付款完成後自動配發 1 組未使用序號，同步顯示於結帳頁、PDF 收據與交付信。',
      allOpt: '全部訂單通用（*）',
      allProducts: '全部商品',
      forLink: '限商品：',
      ph: '每行一組序號，例如：\nMTRPRO.xxxx.yyyy\nMTRPRO.aaaa.bbbb',
      btn: '匯入序號池',
      importing: '匯入中...',
      statTotal: '總庫存',
      statAvail: '待發放',
      statAssigned: '已發放',
      stAll: '全部',
      stAvail: '待發放',
      stAssigned: '已發放',
      searchPh: '搜尋序號或訂單編號...',
      selectAll: '全選目前列表',
      selectedN: (n: number) => `已勾選 ${n} 筆`,
      moveBtn: '更改所屬商品',
      delSelectedBtn: '批量刪除',
      clearAvailBtn: '清空待發放',
      confirmClear: '確定要清空目前篩選範圍內的「所有待發放序號」嗎？（已發放給訂單的紀錄會保留）',
      empty: '目前條件下沒有序號紀錄。',
      assignedTag: (oid: string) => `已發放 · ${oid}`,
      availTag: '待發放',
      imported: (n: number) => `已匯入 ${n} 組序號`,
      deleted: (n: number) => `已刪除 ${n} 組序號`,
      moved: (n: number) => `已更新 ${n} 組待發放序號的所屬商品`,
      copied: '已複製',
      showingNote: (shown: number, total: number) => `顯示前 ${shown} 筆（共 ${total} 組）`,
    },
    'zh-CN': {
      title: '导入序列号库存',
      desc: '付款完成后自动配发 1 组未使用序列号，同步显示于结账页、PDF 收据与交付邮件。',
      allOpt: '全部订单通用（*）',
      allProducts: '全部商品',
      forLink: '限商品：',
      ph: '每行一组序列号，例如：\nMTRPRO.xxxx.yyyy\nMTRPRO.aaaa.bbbb',
      btn: '导入序列号池',
      importing: '导入中...',
      statTotal: '总库存',
      statAvail: '待发放',
      statAssigned: '已发放',
      stAll: '全部',
      stAvail: '待发放',
      stAssigned: '已发放',
      searchPh: '搜索序列号或订单编号...',
      selectAll: '全选当前列表',
      selectedN: (n: number) => `已勾选 ${n} 条`,
      moveBtn: '更改所属商品',
      delSelectedBtn: '批量删除',
      clearAvailBtn: '清空待发放',
      confirmClear: '确定要清空当前筛选范围内的「所有待发放序列号」吗？（已发放给订单的记录会保留）',
      empty: '当前条件下没有序列号记录。',
      assignedTag: (oid: string) => `已发放 · ${oid}`,
      availTag: '待发放',
      imported: (n: number) => `已导入 ${n} 组序列号`,
      deleted: (n: number) => `已删除 ${n} 组序列号`,
      moved: (n: number) => `已更新 ${n} 组待发放序列号的所属商品`,
      copied: '已复制',
      showingNote: (shown: number, total: number) => `显示前 ${shown} 条（共 ${total} 组）`,
    },
    ja: {
      title: 'ライセンスキー在庫をインポート',
      desc: '決済完了時に未使用キーを自動配布し、決済画面・PDF 領収書・メールへお届けします。',
      allOpt: 'すべての注文 (*)',
      allProducts: 'すべての商品',
      forLink: '商品限定：',
      ph: '1行に1キーを入力：\nMTRPRO.xxxx.yyyy\nMTRPRO.aaaa.bbbb',
      btn: 'キーをインポート',
      importing: 'インポート中...',
      statTotal: '総在庫',
      statAvail: '未使用',
      statAssigned: '配布済み',
      stAll: 'すべて',
      stAvail: '未使用',
      stAssigned: '配布済み',
      searchPh: 'キーまたは注文 ID を検索...',
      selectAll: '表示分を全選択',
      selectedN: (n: number) => `${n} 件選択中`,
      moveBtn: '商品を変更',
      delSelectedBtn: '選択を削除',
      clearAvailBtn: '未使用を一括削除',
      confirmClear: '現在のフィルタ内の未使用キーをすべて削除しますか？',
      empty: '該当するライセンスキーがありません。',
      assignedTag: (oid: string) => `配布済み · ${oid}`,
      availTag: '未使用',
      imported: (n: number) => `${n} 件のキーをインポートしました`,
      deleted: (n: number) => `${n} 件のキーを削除しました`,
      moved: (n: number) => `${n} 件の未使用キーを更新しました`,
      copied: 'コピー済み',
      showingNote: (shown: number, total: number) => `最新 ${shown} 件を表示（全 ${total} 件）`,
    },
    ko: {
      title: '라이선스 키 재고 가져오기',
      desc: '결제 완료 시 미사용 키 1개를 자동 발급하여 결제창, PDF 영수증 및 이메일로 전달합니다.',
      allOpt: '모든 주문 공용 (*)',
      allProducts: '전체 상품',
      forLink: '상품 전용: ',
      ph: '한 줄에 하나씩 입력:\nMTRPRO.xxxx.yyyy\nMTRPRO.aaaa.bbbb',
      btn: '키 가져오기',
      importing: '가져오는 중...',
      statTotal: '총 재고',
      statAvail: '대기 중',
      statAssigned: '발급됨',
      stAll: '전체',
      stAvail: '대기 중',
      stAssigned: '발급됨',
      searchPh: '키 또는 주문 ID 검색...',
      selectAll: '현재 목록 전체 선택',
      selectedN: (n: number) => `${n}개 선택됨`,
      moveBtn: '상품 변경',
      delSelectedBtn: '선택 삭제',
      clearAvailBtn: '대기 키 비우기',
      confirmClear: '현재 필터의 미발급 키를 모두 삭제하시겠습니까?',
      empty: '조건에 맞는 라이선스 키가 없습니다.',
      assignedTag: (oid: string) => `발급됨 · ${oid}`,
      availTag: '대기 중',
      imported: (n: number) => `${n}개의 키를 가져왔습니다`,
      deleted: (n: number) => `${n}개의 키를 삭제했습니다`,
      moved: (n: number) => `${n}개의 대기 키를 이동했습니다`,
      copied: '복사됨',
      showingNote: (shown: number, total: number) => `최신 ${shown}건 표시 (총 ${total}건)`,
    },
  });

  const reload = useCallback(() => {
    if (!licensed) return;
    api
      .proListKeys({
        payment_link_id: filterLink,
        status: filterStatus,
        q: searchQ,
      })
      .then((r) => {
        const list = r.keys || [];
        setKeys(list);
        setSelectedIds([]);
        const total = typeof r.total === 'number' ? r.total : list.length;
        const avail =
          typeof r.available === 'number' ? r.available : list.filter((k) => !k.order_id).length;
        setTotalCount(total);
        setAvailCount(avail);
        setAssignedCount(typeof r.assigned === 'number' ? r.assigned : Math.max(0, total - avail));
      })
      .catch(() => {});
  }, [licensed, filterLink, filterStatus, searchQ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      reload();
    }, 150);
    return () => clearTimeout(timer);
  }, [reload]);

  if (!licensed) return <LockedNotice onGoSettings={onGoSettings} />;

  const resolveLinkLabel = (pid: string) => {
    if (!pid || pid === '*') return c.allOpt;
    const found = links.find((l) => l.id === pid);
    return found ? `${found.title} (/p/${found.slug})` : pid;
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = batch
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (list.length === 0) return;
    setImporting(true);
    try {
      const res = await api.proImportKeys(linkId, list);
      setBatch('');
      reload();
      onToast(c.imported(res.imported));
    } finally {
      setImporting(false);
    }
  };

  const allVisibleSelected = keys.length > 0 && selectedIds.length === keys.length;
  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(keys.map((k) => k.id));
    }
  };
  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await api.proBulkDeleteKeys({ ids: selectedIds });
      reload();
      onToast(c.deleted(res.deleted));
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkReassign = async () => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await api.proBulkReassignKeys(selectedIds, reassignTarget);
      reload();
      onToast(c.moved(res.updated));
    } finally {
      setBulkBusy(false);
    }
  };

  const handleClearUnassigned = async () => {
    if (!window.confirm(c.confirmClear)) return;
    setBulkBusy(true);
    try {
      const res = await api.proBulkDeleteKeys({
        clear_unassigned_link_id: filterLink || 'all',
      });
      reload();
      onToast(c.deleted(res.deleted));
    } finally {
      setBulkBusy(false);
    }
  };

  const handleCopyKey = async (id: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Import Panel */}
      <form
        onSubmit={handleImport}
        className="h-fit space-y-3.5 rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-4 dark:border-zinc-800 dark:bg-zinc-900/60"
      >
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <Plus className="h-4 w-4" />
            {c.title}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500">{c.desc}</p>
        </div>
        <select
          value={linkId}
          onChange={(e) => setLinkId(e.target.value)}
          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
        >
          <option value="*">{c.allOpt}</option>
          {links.map((l) => (
            <option key={l.id} value={l.id}>
              {c.forLink}
              {l.title} (/p/{l.slug})
            </option>
          ))}
        </select>
        <textarea
          rows={7}
          required
          value={batch}
          onChange={(e) => setBatch(e.target.value)}
          placeholder={c.ph}
          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
        />
        <button
          type="submit"
          disabled={importing}
          className="w-full rounded-lg bg-zinc-950 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950"
        >
          {importing ? c.importing : c.btn}
        </button>
      </form>

      {/* Right: Stats + Filter + Bulk Actions + List */}
      <div className="space-y-3 lg:col-span-8">
        {/* Summary Stat Cards */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="text-[11px] text-zinc-500">{c.statTotal}</div>
            <div className="mt-0.5 font-mono text-lg font-bold text-zinc-950 dark:text-white">
              {totalCount.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="text-[11px] text-zinc-500">{c.statAvail}</div>
            <div className="mt-0.5 font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400">
              {availCount.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="text-[11px] text-zinc-500">{c.statAssigned}</div>
            <div className="mt-0.5 font-mono text-lg font-bold text-sky-600 dark:text-sky-400">
              {assignedCount.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
          <select
            value={filterLink}
            onChange={(e) => setFilterLink(e.target.value)}
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
          >
            <option value="all">{c.allProducts}</option>
            <option value="*">{c.allOpt}</option>
            {links.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title} (/p/{l.slug})
              </option>
            ))}
          </select>

          <div className="flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-xs dark:border-zinc-700 dark:bg-zinc-950">
            {(
              [
                ['all', c.stAll],
                ['available', c.stAvail],
                ['assigned', c.stAssigned],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilterStatus(val)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  filterStatus === val
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[160px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={c.searchPh}
              className="w-full rounded-lg border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>

          {availCount > 0 && (
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleClearUnassigned}
              className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-40 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              {c.clearAvailBtn}
            </button>
          )}
        </div>

        {/* Select-All & Bulk Action Bar */}
        {keys.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50/80 px-3.5 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900/80">
            <label className="flex cursor-pointer items-center gap-2 font-medium text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={allVisibleSelected}
                onChange={toggleSelectAll}
                className="h-3.5 w-3.5 rounded border-zinc-300 text-zinc-950"
              />
              <span>{selectedIds.length > 0 ? c.selectedN(selectedIds.length) : c.selectAll}</span>
            </label>

            {selectedIds.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={reassignTarget}
                  onChange={(e) => setReassignTarget(e.target.value)}
                  className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-950"
                >
                  <option value="*">{c.allOpt}</option>
                  {links.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title} (/p/{l.slug})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleBulkReassign}
                  className="rounded-md bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-zinc-800 disabled:opacity-40 dark:bg-white dark:text-zinc-950"
                >
                  {c.moveBtn}
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleBulkDelete}
                  className="rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rose-500 disabled:opacity-40"
                >
                  {c.delSelectedBtn}
                </button>
              </div>
            ) : (
              totalCount > keys.length && (
                <span className="text-[11px] text-zinc-400">
                  {c.showingNote(keys.length, totalCount)}
                </span>
              )
            )}
          </div>
        )}

        {/* Key List */}
        {keys.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 p-12 text-center text-xs text-zinc-400 dark:border-zinc-800">
            {c.empty}
          </div>
        ) : (
          <div className="max-h-[460px] space-y-1.5 overflow-y-auto pr-0.5">
            {keys.map((k) => {
              const checked = selectedIds.includes(k.id);
              const shortKey =
                k.license_key.length > 44
                  ? `${k.license_key.slice(0, 26)}...${k.license_key.slice(-12)}`
                  : k.license_key;
              return (
                <div
                  key={k.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition ${
                    checked
                      ? 'border-zinc-950 bg-zinc-50 dark:border-zinc-400 dark:bg-zinc-900'
                      : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelectOne(k.id)}
                      className="h-3.5 w-3.5 shrink-0 rounded border-zinc-300 text-zinc-950"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-mono font-semibold text-zinc-900 dark:text-zinc-100" title={k.license_key}>
                          {shortKey}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            k.order_id
                              ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          }`}
                        >
                          {k.order_id ? c.assignedTag(k.order_id) : c.availTag}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-zinc-400">
                        {resolveLinkLabel(k.payment_link_id)}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleCopyKey(k.id, k.license_key)}
                      title={c.copied}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                    >
                      {copiedId === k.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.proDeleteKey(k.id);
                        reload();
                      }}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function SubscriptionsView({
  licensed,
  onGoSettings,
  onToast,
}: {
  licensed: boolean;
  onGoSettings: () => void;
  onToast: (msg: string) => void;
}) {
  const { locale } = useI18n();
  const [subs, setSubs] = useState<ProSubscriptionDTO[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  const c = pickLocale(locale, {
    en: {
      lead: 'Automatic Subscription Tracking: ',
      desc: 'Enable "Recurring Subscription" when creating a Payment Link. Once a buyer opts in for renewal emails and pays, they appear here automatically and receive renewal links 3 days before expiry (when SMTP is configured).',
      empty: 'No subscribers yet. Create a recurring Payment Link to start tracking automatically.',
      cycle: (d: number, dt: string) => `Every ${d} days · Next due ${dt}`,
      renewBtn: 'Generate Renewal Link',
      copiedToast: 'Renewal link created and copied',
    },
    'zh-TW': {
      lead: '全自動訂閱追蹤：',
      desc: '在「收款連結」建立商品時勾選「週期訂閱商品」，客人在結帳頁勾選「到期前寄送續訂通知信」並完成付款後，系統會自動將訂單匯入下方列表；若已在「收款設定」填妥自動寄信服務，系統會於到期前 3 天自動產生續費連結並寄信通知。',
      empty: '尚無訂閱客戶。前往「收款連結」建立週期訂閱商品即可開始自動追蹤。',
      cycle: (d: number, dt: string) => `每 ${d} 天 · 下次到期 ${dt}`,
      renewBtn: '產生續費連結',
      copiedToast: '已產生續費結帳連結並複製',
    },
    'zh-CN': {
      lead: '全自动订阅追踪：',
      desc: '在「收款链接」创建商品时勾选「周期订阅商品」，客人在结账页勾选「到期前发送续订通知信」并完成付款后，系统会自动将订单导入下方列表；若已在「收款设置」填妥自动发信服务，系统会于到期前 3 天自动生成续费链接并寄信通知。',
      empty: '暂无订阅客户。前往「收款链接」创建周期订阅商品即可开始自动追踪。',
      cycle: (d: number, dt: string) => `每 ${d} 天 · 下次到期 ${dt}`,
      renewBtn: '生成续费链接',
      copiedToast: '已生成续费结账链接并复制',
    },
    ja: {
      lead: '自動サブスクリプション管理：',
      desc: '決済リンク作成時に定期課金を有効にすると、更新通知メールを希望して決済した購入者が自動登録され、期限3日前に SMTP 経由で更新リンクが送信されます。',
      empty: 'まだ契約者はいません。定期課金の決済リンクを作成してください。',
      cycle: (d: number, dt: string) => `${d}日ごと · 次回期限 ${dt}`,
      renewBtn: '更新リンク発行',
      copiedToast: '更新用決済リンクを生成・コピーしました',
    },
    ko: {
      lead: '자동 구독 추적: ',
      desc: '결제 링크 생성 시 정기 구독을 활성화하면, 결제창에서 갱신 알림을 선택한 구매자가 자동 등록되며 만료 3일 전 SMTP로 갱신 링크가 발송됩니다.',
      empty: '아직 구독 고객이 없습니다. 정기 구독 결제 링크를 생성해 주세요.',
      cycle: (d: number, dt: string) => `${d}일마다 · 다음 만료일 ${dt}`,
      renewBtn: '갱신 링크 생성',
      copiedToast: '갱신 결제 링크가 생성 및 복사되었습니다',
    },
  });

  const reload = useCallback(() => {
    if (!licensed) return;
    api.proListSubscriptions().then((r) => setSubs(r.subscriptions || [])).catch(() => {});
  }, [licensed]);

  useEffect(() => {
    reload();
  }, [reload]);

  if (!licensed) return <LockedNotice onGoSettings={onGoSettings} />;

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  };

  const handleRenew = async (id: string) => {
    const res = await api.proCreateRenewal(id);
    reload();
    await copyText(id, res.checkout_url);
    onToast(c.copiedToast);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-zinc-200 bg-white p-4 text-xs leading-relaxed text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
        <strong className="text-zinc-950 dark:text-white">{c.lead}</strong>
        {c.desc}
      </div>

      <div className="space-y-2.5">
        {subs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 p-12 text-center text-xs text-zinc-400 dark:border-zinc-800">
            {c.empty}
          </div>
        ) : (
          subs.map((s) => (
            <div
              key={s.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900/60"
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span>{s.customer_email}</span>
                  <span className="font-mono text-xs text-emerald-600">${s.amount_usd}</span>
                  <span className="rounded border border-zinc-200 px-1.5 py-0.5 text-[10px] dark:border-zinc-700">
                    {s.status}
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-zinc-500">
                  {s.plan_title} · {c.cycle(s.interval_days, new Date(s.next_billing_at).toLocaleDateString())}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleRenew(s.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                >
                  <RefreshCw className="h-3 w-3" />
                  {c.renewBtn}
                </button>
                {s.last_renewal_url && (
                  <button
                    type="button"
                    onClick={() => copyText(s.id, s.last_renewal_url)}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs dark:border-zinc-700"
                  >
                    {copied === s.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await api.proDeleteSubscription(s.id);
                    setSubs((prev) => prev.filter((x) => x.id !== s.id));
                  }}
                  className="p-1.5 text-zinc-400 hover:text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function ProLicenseCard({
  onActivated,
  onToast,
}: {
  onActivated: () => void;
  onToast: (msg: string) => void;
}) {
  const { locale } = useI18n();
  const [license, setLicense] = useState<ProLicenseStatusDTO | null>(null);
  const [input, setInput] = useState('');
  const [err, setErr] = useState('');

  const c = pickLocale(locale, {
    en: {
      title: 'Software License Activation',
      statusLabel: 'License Status: ',
      active: 'Activated',
      inactive: 'Not Activated',
      holder: 'Holder',
      domain: 'Bound Domain',
      ph: 'Paste MTRPRO.xxx.xxx offline license key',
      btn: 'Activate Pro License',
      okToast: 'Pro license activated',
      errFallback: 'License verification failed',
    },
    'zh-TW': {
      title: '軟體授權啟用',
      statusLabel: '授權狀態：',
      active: '已啟用',
      inactive: '尚未啟用',
      holder: '授權信箱',
      domain: '綁定網域',
      ph: '貼上 MTRPRO.xxx.xxx 離線授權碼',
      btn: '啟用 Pro 授權',
      okToast: 'Pro 授權已啟用',
      errFallback: '授權驗證失敗',
    },
    'zh-CN': {
      title: '软件授权启用',
      statusLabel: '授权状态：',
      active: '已启用',
      inactive: '尚未启用',
      holder: '授权邮箱',
      domain: '绑定域名',
      ph: '贴上 MTRPRO.xxx.xxx 离线授权码',
      btn: '启用 Pro 授权',
      okToast: 'Pro 授权已启用',
      errFallback: '授权验证失败',
    },
    ja: {
      title: 'ソフトウェアライセンス有効化',
      statusLabel: '状態：',
      active: '有効',
      inactive: '未有効化',
      holder: '登録メール',
      domain: '対象ドメイン',
      ph: 'MTRPRO.xxx.xxx オフラインライセンスキーを貼り付け',
      btn: 'Pro ライセンスを有効化',
      okToast: 'Pro ライセンスが有効になりました',
      errFallback: 'ライセンス認証に失敗しました',
    },
    ko: {
      title: '소프트웨어 라이선스 활성화',
      statusLabel: '상태: ',
      active: '활성화됨',
      inactive: '미활성화',
      holder: '등록 이메일',
      domain: '바인딩 도메인',
      ph: 'MTRPRO.xxx.xxx 오프라인 라이선스 키 붙여넣기',
      btn: 'Pro 라이선스 활성화',
      okToast: 'Pro 라이선스가 활성화되었습니다',
      errFallback: '라이선스 인증 실패',
    },
  });

  useEffect(() => {
    api.proGetLicense().then(setLicense).catch(() => {});
  }, []);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      const res = await api.proActivateLicense(input.trim());
      setLicense(res);
      setInput('');
      onActivated();
      onToast(c.okToast);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : c.errFallback);
    }
  };

  return (
    <div className="h-fit space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <ShieldCheck className="h-4 w-4 text-emerald-500" />
        {c.title}
      </h2>
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
        <div>
          {c.statusLabel}
          <strong className={license?.activated ? 'text-emerald-600' : 'text-amber-600'}>
            {license?.activated ? c.active : c.inactive}
          </strong>
        </div>
        {license?.claims && (
          <div className="mt-1.5 space-y-0.5 font-mono text-[11px] text-zinc-500">
            <div>
              {c.holder}: {license.claims.email}
            </div>
            <div>
              {c.domain}: {license.claims.domain}
            </div>
          </div>
        )}
      </div>
      <form onSubmit={handleActivate} className="space-y-2.5">
        <textarea
          rows={3}
          required
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={c.ph}
          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
        />
        {err && <div className="text-xs text-rose-500">{err}</div>}
        <button
          type="submit"
          className="w-full rounded-lg bg-zinc-950 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
        >
          {c.btn}
        </button>
      </form>
    </div>
  );
}
