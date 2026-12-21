import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Activity, CheckCircle2, Download, Loader2, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { api, type WebhookDeliveryDTO } from '../lib/api';
import { pickLocale, useI18n } from '../lib/i18n';

export function TwoFactorCard({ onToast }: { onToast: (msg: string) => void }) {
  const { locale } = useI18n();
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [setupData, setSetupData] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [code, setCode] = useState('');
  const [disablePwd, setDisablePwd] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const c = pickLocale(locale, {
    en: {
      title: 'Two-Factor Authentication (Google Authenticator 2FA)',
      desc: 'Require a 6-digit authenticator code when signing in to protect your receiving address settings.',
      on: 'Enabled',
      off: 'Disabled',
      setupBtn: 'Set up 2FA',
      generating: 'Generating...',
      step1: '1. Scan this QR code with Google Authenticator, Authy, or 1Password',
      manual: 'Or enter secret manually:',
      codePh: '6-digit code',
      verifyBtn: 'Verify & Enable',
      cancel: 'Cancel',
      disablePh: 'Enter admin password to disable 2FA',
      disableBtn: 'Disable 2FA',
      enabledToast: 'Two-factor authentication enabled',
      disabledToast: 'Two-factor authentication disabled',
    },
    'zh-TW': {
      title: '兩步驟驗證（Google Authenticator 2FA）',
      desc: '啟用後登入管理後台除了密碼，還需輸入手機驗證器 6 位數動態碼，保護收款地址不被竄改。',
      on: '已啟用',
      off: '未啟用',
      setupBtn: '設定 Google Authenticator 2FA',
      generating: '產生中...',
      step1: '1. 使用 Google Authenticator / Authy / 1Password 掃描 QR Code',
      manual: '或手動輸入密鑰：',
      codePh: '輸入 6 位數驗證碼',
      verifyBtn: '驗證並啟用',
      cancel: '取消',
      disablePh: '輸入管理員密碼以關閉 2FA',
      disableBtn: '關閉 2FA',
      enabledToast: '已成功啟用兩步驟驗證（2FA）',
      disabledToast: '已關閉兩步驟驗證（2FA）',
    },
    'zh-CN': {
      title: '两步验证（Google Authenticator 2FA）',
      desc: '启用后登录管理后台除了密码，还需输入手机验证器 6 位数动态码，保护收款地址不被篡改。',
      on: '已启用',
      off: '未启用',
      setupBtn: '设置 Google Authenticator 2FA',
      generating: '生成中...',
      step1: '1. 使用 Google Authenticator / Authy / 1Password 扫描二维码',
      manual: '或手动输入密钥：',
      codePh: '输入 6 位验证码',
      verifyBtn: '验证并启用',
      cancel: '取消',
      disablePh: '输入管理员密码以关闭 2FA',
      disableBtn: '关闭 2FA',
      enabledToast: '已成功启用两步验证（2FA）',
      disabledToast: '已关闭两步验证（2FA）',
    },
    ja: {
      title: '二段階認証（Google Authenticator 2FA）',
      desc: 'ログイン時にパスワードと6桁の確認コードを必須にし、受取アドレスの改ざんを防ぎます。',
      on: '有効',
      off: '無効',
      setupBtn: '2FA を設定する',
      generating: '生成中...',
      step1: '1. Google Authenticator / Authy / 1Password で QR コードを読み取ります',
      manual: 'または手動でキーを入力：',
      codePh: '6桁のコード',
      verifyBtn: '確認して有効化',
      cancel: 'キャンセル',
      disablePh: '2FA を無効にする管理者パスワード',
      disableBtn: '2FA を無効化',
      enabledToast: '二段階認証を有効にしました',
      disabledToast: '二段階認証を無効にしました',
    },
    ko: {
      title: '2단계 인증 (Google Authenticator 2FA)',
      desc: '로그인 시 6자리 인증 코드를 요구하여 입금 주소 설정이 변조되는 것을 방지합니다.',
      on: '활성화됨',
      off: '비활성화',
      setupBtn: '2FA 설정하기',
      generating: '생성 중...',
      step1: '1. Google Authenticator / Authy / 1Password로 QR 코드를 스캔하세요',
      manual: '또는 수동으로 키 입력:',
      codePh: '6자리 코드',
      verifyBtn: '확인 및 활성화',
      cancel: '취소',
      disablePh: '2FA 해제를 위한 관리자 비밀번호',
      disableBtn: '2FA 비활성화',
      enabledToast: '2단계 인증이 활성화되었습니다',
      disabledToast: '2단계 인증이 비활성화되었습니다',
    },
  });

  useEffect(() => {
    api
      .admin2FAStatus()
      .then((res) => setEnabled(res.enabled))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSetup = async () => {
    setErr('');
    setBusy(true);
    try {
      const res = await api.admin2FASetup();
      setSetupData(res);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await api.admin2FAEnable(code.trim());
      setEnabled(true);
      setSetupData(null);
      setCode('');
      onToast(c.enabledToast);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Invalid code');
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await api.admin2FADisable({ password: disablePwd });
      setEnabled(false);
      setDisablePwd('');
      onToast(c.disabledToast);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            {c.title}
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{c.desc}</p>
        </div>
        {!loading && (
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              enabled
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
            }`}
          >
            {enabled ? c.on : c.off}
          </span>
        )}
      </div>

      {err && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
          {err}
        </div>
      )}

      {!enabled && !setupData && (
        <button
          type="button"
          disabled={busy || loading}
          onClick={handleSetup}
          className="rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950"
        >
          {busy ? c.generating : c.setupBtn}
        </button>
      )}

      {!enabled && setupData && (
        <form
          onSubmit={handleEnable}
          className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950/60"
        >
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <div className="rounded-lg bg-white p-2.5">
              <QRCodeSVG value={setupData.otpauth_uri} size={120} level="M" />
            </div>
            <div className="space-y-2 text-xs">
              <p className="font-medium text-zinc-900 dark:text-white">{c.step1}</p>
              <p className="text-zinc-500">{c.manual}</p>
              <code className="block break-all rounded bg-zinc-200/70 px-2 py-1 font-mono text-[11px] text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
                {setupData.secret}
              </code>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={c.codePh}
              className="w-44 rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
            />
            <button
              type="submit"
              disabled={busy || code.trim().length < 6}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {c.verifyBtn}
            </button>
            <button
              type="button"
              onClick={() => setSetupData(null)}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-500 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              {c.cancel}
            </button>
          </div>
        </form>
      )}

      {enabled && (
        <form onSubmit={handleDisable} className="flex flex-wrap items-center gap-2 pt-1">
          <input
            type="password"
            value={disablePwd}
            onChange={(e) => setDisablePwd(e.target.value)}
            placeholder={c.disablePh}
            className="min-w-[200px] flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
          />
          <button
            type="submit"
            disabled={busy || !disablePwd}
            className="rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
          >
            {c.disableBtn}
          </button>
        </form>
      )}
    </div>
  );
}

export function SystemHealthAndBackupCard() {
  const { locale } = useI18n();
  const [probing, setProbing] = useState(false);
  const [results, setResults] = useState<
    { chain_id: string; name: string; rpc_url: string; ok: boolean; latency_ms: number; block_height?: number; error?: string }[]
  >([]);

  const c = pickLocale(locale, {
    en: {
      title: 'Database Backup & RPC Node Health',
      desc: 'Download an online SQLite snapshot (.db) without downtime and check latency across all enabled blockchains.',
      backupBtn: 'Download Database Snapshot (.db)',
      probeBtn: 'Test Enabled RPC Latency',
      probing: 'Testing RPC nodes...',
      failed: 'Connection failed',
    },
    'zh-TW': {
      title: '資料庫安全備份 & 節點健康檢測',
      desc: '一鍵下載線上 SQLite 完整快照（不中斷收款），並即時檢測所有已啟用區塊鏈 RPC 的延遲與區塊高度。',
      backupBtn: '下載資料庫快照 (.db)',
      probeBtn: '測試所有啟用鏈 RPC 延遲',
      probing: '檢測各鏈 RPC 中...',
      failed: '連線失敗',
    },
    'zh-CN': {
      title: '数据库安全备份 & 节点健康检测',
      desc: '一键下载在线 SQLite 完整快照（不中断收款），并实时检测所有已启用区块链 RPC 的延迟与区块高度。',
      backupBtn: '下载数据库快照 (.db)',
      probeBtn: '测试所有启用链 RPC 延迟',
      probing: '检测各链 RPC 中...',
      failed: '连接失败',
    },
    ja: {
      title: 'データベースバックアップ & RPC ノード診断',
      desc: '稼働を止めずに SQLite スナップショット (.db) をダウンロードし、有効なチェーンの RPC 応答速度を確認できます。',
      backupBtn: 'DB スナップショットをダウンロード (.db)',
      probeBtn: 'RPC 遅延をテスト',
      probing: 'RPC 確認中...',
      failed: '接続失敗',
    },
    ko: {
      title: '데이터베이스 백업 & RPC 노드 상태 점검',
      desc: '서비스 중단 없이 SQLite 스냅샷(.db)을 다운로드하고 활성화된 체인의 RPC 지연 시간을 점검합니다.',
      backupBtn: 'DB 스냅샷 다운로드 (.db)',
      probeBtn: '활성 체인 RPC 지연 테스트',
      probing: 'RPC 점검 중...',
      failed: '연결 실패',
    },
  });

  const runProbe = async () => {
    setProbing(true);
    try {
      const res = await api.adminRPCHealth();
      setResults(res.results || []);
    } finally {
      setProbing(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div>
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          <Activity className="h-4 w-4 text-sky-500" />
          {c.title}
        </h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{c.desc}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <a
          href="/admin/api/backup.db"
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
        >
          <Download className="h-3.5 w-3.5" />
          {c.backupBtn}
        </a>
        <button
          type="button"
          disabled={probing}
          onClick={runProbe}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          {probing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          {probing ? c.probing : c.probeBtn}
        </button>
      </div>

      {results.length > 0 && (
        <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 bg-zinc-50/70 text-xs dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/50">
          {results.map((r) => (
            <div key={r.chain_id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-medium text-zinc-900 dark:text-zinc-100">
                  {r.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-rose-500" />
                  )}
                  <span>{r.name}</span>
                </div>
                <div className="truncate font-mono text-[10px] text-zinc-400">{r.rpc_url}</div>
              </div>
              <div className="shrink-0 text-right font-mono text-[11px]">
                {r.ok ? (
                  <>
                    <div className="font-semibold text-emerald-600 dark:text-emerald-400">{r.latency_ms} ms</div>
                    {r.block_height ? <div className="text-[10px] text-zinc-400">#{r.block_height}</div> : null}
                  </>
                ) : (
                  <div className="max-w-[160px] truncate text-rose-500">{r.error || c.failed}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OrderWebhookLogsPanel({
  orderId,
  onToast,
}: {
  orderId: string;
  onToast: (msg: string) => void;
}) {
  const { locale } = useI18n();
  const [logs, setLogs] = useState<WebhookDeliveryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const c = pickLocale(locale, {
    en: {
      title: 'Webhook Delivery Logs',
      refresh: 'Refresh',
      loading: 'Loading...',
      empty: 'No webhook deliveries yet (webhook URL not configured or no event triggered).',
      retry: 'Retry',
      queued: 'Webhook queued for immediate redelivery',
      errPrefix: 'Error: ',
    },
    'zh-TW': {
      title: 'Webhook 投遞紀錄',
      refresh: '重新整理',
      loading: '載入中...',
      empty: '尚無 Webhook 投遞紀錄（未設定 Webhook 網址或尚未觸發事件）。',
      retry: '重發',
      queued: '已將 Webhook 重新排入立即發送佇列',
      errPrefix: '錯誤：',
    },
    'zh-CN': {
      title: 'Webhook 投递记录',
      refresh: '刷新',
      loading: '加载中...',
      empty: '暂无 Webhook 投递记录（未设置 Webhook 网址或尚未触发事件）。',
      retry: '重发',
      queued: '已将 Webhook 重新排入立即发送队列',
      errPrefix: '错误：',
    },
    ja: {
      title: 'Webhook 送信履歴',
      refresh: '更新',
      loading: '読み込み中...',
      empty: '送信履歴はありません（Webhook URL 未設定または未送信）。',
      retry: '再送',
      queued: 'Webhook を即時再送キューに登録しました',
      errPrefix: 'エラー: ',
    },
    ko: {
      title: 'Webhook 전송 기록',
      refresh: '새로고침',
      loading: '불러오는 중...',
      empty: '전송 기록이 없습니다 (Webhook URL 미설정 또는 이벤트 미발생).',
      retry: '재전송',
      queued: 'Webhook 즉시 재전송이 예약되었습니다',
      errPrefix: '오류: ',
    },
  });

  const load = () => {
    setLoading(true);
    api
      .adminOrderWebhooks(orderId)
      .then((res) => setLogs(res.deliveries || []))
      .catch(() => setLogs([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const handleRetry = async (id: string) => {
    setRetryingId(id);
    try {
      await api.adminRetryWebhook(id);
      onToast(c.queued);
      setTimeout(load, 800);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Error');
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-zinc-500">{c.title}</span>
        <button
          type="button"
          onClick={load}
          className="text-[11px] text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
        >
          {c.refresh}
        </button>
      </div>
      {loading ? (
        <div className="text-[11px] text-zinc-400">{c.loading}</div>
      ) : logs.length === 0 ? (
        <div className="text-[11px] text-zinc-400">{c.empty}</div>
      ) : (
        <div className="space-y-2">
          {logs.map((d) => (
            <div
              key={d.id}
              className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-2.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900/60"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">{d.event_type}</span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      d.status === 'delivered'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : d.status === 'failed'
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {d.status} {d.last_http_code ? `(${d.last_http_code})` : ''}
                  </span>
                  <button
                    type="button"
                    disabled={retryingId === d.id}
                    onClick={() => handleRetry(d.id)}
                    className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                  >
                    {retryingId === d.id ? '...' : c.retry}
                  </button>
                </div>
              </div>
              <div className="mt-1 truncate font-mono text-[10px] text-zinc-400">{d.target_url}</div>
              {d.last_error && (
                <div className="mt-1 break-all text-[10px] text-rose-500">
                  {c.errPrefix}
                  {d.last_error}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
