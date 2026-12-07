import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Globe, Loader2, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { api, type PaymentLinkDTO } from '../lib/api';
import { pickLocale, useI18n } from '../lib/i18n';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

interface PaymentLinkLandingProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export function PaymentLinkLanding({ slug, onNavigate }: PaymentLinkLandingProps) {
  const { locale, t } = useI18n();
  const [error, setError] = useState('');
  const [link, setLink] = useState<PaymentLinkDTO | null>(null);
  const [domain, setDomain] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const emailCopy = pickLocale(locale, {
    en: {
      subtitle: 'Enter your email to receive your license key and PDF receipt after payment.',
      label: 'Delivery Email (Required)',
      hint: 'Your license key will appear on screen immediately after payment and be sent to this email.',
      placeholder: 'you@example.com',
    },
    'zh-TW': {
      subtitle: '請填寫收件信箱，付款完成後授權碼將顯示於畫面並同步寄至您的信箱。',
      label: '接收授權碼的電子信箱（必填）',
      hint: '付款確認後，授權碼與 PDF 收據連結將立即顯示於頁面並寄送至此信箱。',
      placeholder: 'you@example.com',
    },
    'zh-CN': {
      subtitle: '请填写收件邮箱，付款完成后授权码将显示于页面并同步发送至您的邮箱。',
      label: '接收授权码的电子邮箱（必填）',
      hint: '付款确认后，授权码与 PDF 收据链接将立即显示于页面并发送至此邮箱。',
      placeholder: 'you@example.com',
    },
    ja: {
      subtitle: '決済完了後にライセンスキーと PDF 領収書を受け取るメールアドレスを入力してください。',
      label: 'ライセンス受取メールアドレス（必須）',
      hint: '決済確認後、画面への即時表示と同時にこのメールアドレスへ送付されます。',
      placeholder: 'you@example.com',
    },
    ko: {
      subtitle: '결제 완료 후 라이선스 키와 PDF 영수증을 받을 이메일을 입력해 주세요.',
      label: '라이선스 수신 이메일 (필수)',
      hint: '결제 확인 즉시 화면에 표시되며 입력한 이메일로도 발송됩니다.',
      placeholder: 'you@example.com',
    },
  });

  useEffect(() => {
    let cancelled = false;
    api
      .getPublicLink(slug)
      .then((lnk) => {
        if (cancelled) return;
        if (lnk.requires_license_domain || lnk.requires_email) {
          setLink(lnk);
          return;
        }
        return api.checkoutPublicLink(slug).then((order) => {
          if (cancelled) return;
          const suffix = window.location.search || '';
          onNavigate(`/checkout/${order.id}${suffix}`);
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '無法建立結帳訂單');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [slug, onNavigate]);

  const handleDomainSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const order = await api.checkoutPublicLink(slug, {
        domain: domain.trim(),
        email: email.trim(),
        locale,
      });
      const suffix = window.location.search || '';
      onNavigate(`/checkout/${order.id}${suffix}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '無法建立結帳訂單');
      setSubmitting(false);
    }
  };

  if (link?.requires_license_domain || link?.requires_email) {
    const needsDomain = Boolean(link.requires_license_domain);
    const canSubmit = !submitting && email.trim().length > 0 && (!needsDomain || domain.trim().length > 0);
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-6 dark:bg-zinc-950">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="mb-4 flex justify-end">
            <LanguageSwitcher />
          </div>
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h1 className="text-lg font-semibold text-zinc-950 dark:text-white">{link.title}</h1>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {needsDomain ? t('link.domainSubtitle') : emailCopy.subtitle}
              </p>
            </div>
            <div className="shrink-0 rounded-lg bg-zinc-100 px-3 py-1.5 font-mono text-sm font-semibold text-zinc-950 dark:bg-zinc-800 dark:text-white">
              ${link.amount_usd}
            </div>
          </div>

          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleDomainSubmit} className="space-y-4">
            {needsDomain && (
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  <Globe className="h-3.5 w-3.5 text-zinc-400" />
                  {t('link.domainLabel')}
                </label>
                <input
                  required
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  placeholder={t('link.domainPlaceholder')}
                  autoFocus
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 font-mono text-xs text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:focus:border-zinc-300"
                />
                <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {t('link.domainHint')}
                </p>
              </div>
            )}

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <Mail className="h-3.5 w-3.5 text-zinc-400" />
                {emailCopy.label}
              </label>
              <input
                type="email"
                required
                autoFocus={!needsDomain}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={emailCopy.placeholder}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs text-zinc-950 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:focus:border-zinc-300"
              />
              <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                {emailCopy.hint}
              </p>
            </div>

            <button
              type="submit"
              disabled={!canSubmit}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-40 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('link.creatingBtn')}
                </>
              ) : (
                <>
                  {t('link.proceed')}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-center gap-1.5 border-t border-zinc-100 pt-4 text-[11px] text-zinc-400 dark:border-zinc-800">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            {t('link.trustFooter')}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-sm rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-soft dark:border-slate-800 dark:bg-slate-900"
      >
        {error ? (
          <div className="space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-500">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t('link.unavailable')}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{error}</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {t('link.creating')}
              </h2>
              <p className="mt-1 flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                Zero-Key HD Checkout · Mintrail
              </p>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
