import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  api,
  type FiatCheckoutResultDTO,
  type OrderDTO,
  type PublicChainSpec,
  type PublicConfig,
  type SSEStatusEvent,
} from '../lib/api';
import { useI18n } from '../lib/i18n';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import {
  getDualCheckoutStrings,
  providerShortLabelLocalized,
  sortProvidersForLocale,
} from '../lib/fiatI18n';

function formatCountdown(expiresAt: string, nowMs: number): string {
  const diff = Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000));
  const mins = Math.floor(diff / 60);
  const secs = diff % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function DualCheckoutPage({ orderId }: { orderId: string }) {
  const { locale } = useI18n();
  const s = getDualCheckoutStrings(locale);

  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeTrack, setActiveTrack] = useState<'fiat' | 'usdc'>('fiat');
  const [selectedProviderId, setSelectedProviderId] = useState<string>('');
  const [showOtherProviders, setShowOtherProviders] = useState(false);

  const [fiatLoading, setFiatLoading] = useState(false);
  const [fiatError, setFiatError] = useState('');
  const [fiatResult, setFiatResult] = useState<FiatCheckoutResultDTO | null>(null);
  const formContainerRef = useRef<HTMLDivElement | null>(null);

  const [selectedChainId, setSelectedChainId] = useState<string>('');
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [copiedAmt, setCopiedAmt] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([api.getPublicConfig(), api.getPublicOrder(orderId)])
      .then(([cfg, ord]) => {
        if (!active) return;
        setConfig(cfg);
        setOrder(ord);
        const fiatList = ord.fiat_providers ?? [];
        if (fiatList.length > 0) {
          setSelectedProviderId(fiatList[0].id);
          setActiveTrack('fiat');
        } else {
          setActiveTrack('usdc');
        }
        if (cfg.chains.length > 0) {
          setSelectedChainId(cfg.chains[0].chain_id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : s.loadErr);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  useEffect(() => {
    if (!order || order.status === 'paid' || order.status === 'expired') return;
    const es = new EventSource(`/api/v1/public/orders/${encodeURIComponent(orderId)}/events`);
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as SSEStatusEvent;
        if (data.order_id === orderId) {
          setOrder((prev) =>
            prev
              ? {
                  ...prev,
                  status: data.status,
                  received_usd: data.received_usd || prev.received_usd,
                  paid_chain_id: data.paid_chain_id || prev.paid_chain_id,
                  paid_token: data.paid_token || prev.paid_token,
                  paid_tx_hash: data.paid_tx_hash || prev.paid_tx_hash,
                }
              : prev
          );
        }
      } catch {
        // ignore heartbeat/malformed
      }
    };
    return () => es.close();
  }, [orderId, order?.status]);

  useEffect(() => {
    if (fiatResult?.action_type === 'form_html' && fiatResult.form_html && formContainerRef.current) {
      formContainerRef.current.innerHTML = fiatResult.form_html;
      const form = formContainerRef.current.querySelector('form');
      if (form) {
        form.submit();
      }
    }
  }, [fiatResult]);

  const selectedChain: PublicChainSpec | undefined = useMemo(
    () => config?.chains.find((c) => c.chain_id === selectedChainId) ?? config?.chains[0],
    [config, selectedChainId]
  );

  const receiveAddress = selectedChain?.receive_address || order?.receive_address || '';
  const fiatProviders = useMemo(
    () => sortProvidersForLocale(order?.fiat_providers ?? [], locale),
    [order?.fiat_providers, locale]
  );

  // Re-select the top recommended provider whenever the buyer switches language/country.
  useEffect(() => {
    if (fiatProviders.length > 0) {
      setSelectedProviderId(fiatProviders[0].id);
      setFiatResult(null);
      setFiatError('');
    }
  }, [locale, fiatProviders]);
  const hasDiscount = (order?.usdc_discount_percent ?? 0) > 0;
  const discountLabel = hasDiscount ? `${Number(order!.usdc_discount_percent).toFixed(0)}%` : '';

  const initiateFiatPayment = async (providerId: string, subMethod?: string) => {
    if (!order) return;
    setFiatLoading(true);
    setFiatError('');
    setFiatResult(null);
    try {
      const res = await api.createFiatCheckout(order.id, providerId, subMethod);
      setFiatResult(res);
      if (res.action_type === 'redirect' && res.redirect_url) {
        window.location.href = res.redirect_url;
      }
    } catch (err) {
      setFiatError(err instanceof Error ? err.message : s.fiatErr);
    } finally {
      setFiatLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
        <div className="flex items-center gap-2.5 text-sm text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          {s.loading}
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
        <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-4 text-lg font-semibold text-zinc-900">{s.notFoundTitle}</h1>
          <p className="mt-2 text-sm text-zinc-500">{error || s.notFoundDesc}</p>
        </div>
      </div>
    );
  }

  const brandName = order.store_name || config?.brand.name || 'Mintrail';
  const brandLogo = order.store_logo_url || config?.brand.logo_url || '';
  const selectedProviderLabel = providerShortLabelLocalized(selectedProviderId, locale);

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-10 text-zinc-900 antialiased">
      <div className="mx-auto w-full max-w-lg">
        <div className="mb-3 flex justify-end">
          <LanguageSwitcher />
        </div>

        <div className="overflow-hidden rounded-3xl border border-zinc-200/90 bg-white shadow-sm">
          {/* Header */}
          <div className="border-b border-zinc-100 px-6 py-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {brandLogo ? (
                  <img src={brandLogo} alt={brandName} className="h-8 w-8 rounded-xl object-cover border border-zinc-100" />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-900 text-xs font-bold text-white">
                    {brandName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-zinc-500">{brandName}</div>
                  <h1 className="truncate text-base font-semibold text-zinc-950">{order.title}</h1>
                </div>
              </div>
              {order.status === 'pending' && (
                <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 font-mono text-xs text-zinc-600">
                  <Clock className="h-3.5 w-3.5" />
                  {formatCountdown(order.expires_at, nowMs)}
                </div>
              )}
            </div>
          </div>

          {/* Paid State */}
          {order.status === 'paid' ? (
            <div className="px-6 py-10 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-xl font-semibold text-zinc-950">{s.paidTitle}</h2>
              <p className="mt-1.5 text-sm text-zinc-500">{s.paidDesc}</p>
              <div className="mt-6 rounded-2xl bg-zinc-50 p-4 text-left text-xs text-zinc-600 space-y-2">
                <div className="flex justify-between">
                  <span className="text-zinc-400">{s.orderIdLabel}</span>
                  <span className="font-mono text-zinc-800">{order.id}</span>
                </div>
                {order.payment_method && (
                  <div className="flex justify-between">
                    <span className="text-zinc-400">{s.methodLabel}</span>
                    <span className="font-mono uppercase text-zinc-800">{order.payment_method}</span>
                  </div>
                )}
                {order.paid_tx_hash && (
                  <div className="flex justify-between gap-4">
                    <span className="shrink-0 text-zinc-400">{s.txRefLabel}</span>
                    <span className="truncate font-mono text-zinc-800">{order.paid_tx_hash}</span>
                  </div>
                )}
              </div>
              {order.redirect_url && (
                <a
                  href={order.redirect_url}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-950 px-5 py-3 text-sm font-medium text-white hover:bg-zinc-800"
                >
                  {s.returnStore}
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>
          ) : order.status === 'expired' ? (
            <div className="px-6 py-10 text-center">
              <AlertCircle className="mx-auto h-10 w-10 text-amber-500" />
              <h2 className="mt-3 text-lg font-semibold text-zinc-900">{s.expiredTitle}</h2>
              <p className="mt-1 text-sm text-zinc-500">{s.expiredDesc}</p>
            </div>
          ) : (
            <div className="p-6">
              {/* Dual-Track Switcher */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-zinc-100 p-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTrack('fiat')}
                  disabled={fiatProviders.length === 0}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    activeTrack === 'fiat'
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-900 disabled:opacity-40'
                  }`}
                >
                  <CreditCard className="h-4 w-4" />
                  <span>{s.tabFiat}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTrack('usdc')}
                  className={`relative flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    activeTrack === 'usdc'
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  <Wallet className="h-4 w-4 text-emerald-600" />
                  <span>{s.tabUSDC}</span>
                  {hasDiscount && (
                    <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
                      Save {discountLabel}
                    </span>
                  )}
                </button>
              </div>

              {/* Track 1: Fiat Checkout */}
              {activeTrack === 'fiat' && fiatProviders.length > 0 && (
                <div className="mt-6 space-y-5">
                  <div className="rounded-2xl border border-zinc-100 bg-zinc-50/70 p-4 flex items-baseline justify-between">
                    <span className="text-xs font-medium text-zinc-500">{s.fiatDue}</span>
                    <div className="text-right">
                      <span className="text-2xl font-bold tracking-tight text-zinc-950 tabular-nums">
                        {order.fiat_amount || order.amount_usd}
                      </span>
                      <span className="ml-1.5 text-xs font-semibold text-zinc-500">
                        {order.fiat_currency || 'USD'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-zinc-500">
                      <span>{s.recommended}</span>
                      {order.detected_region && (
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-600">
                          {order.detected_region}
                        </span>
                      )}
                    </div>

                    <div className="rounded-2xl border border-zinc-200 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-zinc-900">
                          {selectedProviderLabel}
                        </div>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                          {s.officialDirect}
                        </span>
                      </div>

                      {fiatError && (
                        <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">
                          {fiatError}
                        </div>
                      )}

                      {fiatResult?.action_type === 'qr' && fiatResult.qr_code_url ? (
                        <div className="mt-4 flex flex-col items-center rounded-2xl border border-zinc-100 bg-zinc-50 p-5">
                          <div className="rounded-2xl bg-white p-3 shadow-sm">
                            <QRCodeSVG value={fiatResult.qr_code_url} size={184} level="M" />
                          </div>
                          <p className="mt-3 text-xs text-zinc-500 text-center">
                            {s.scanPrompt(selectedProviderLabel)}
                          </p>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={fiatLoading}
                          onClick={() => initiateFiatPayment(selectedProviderId)}
                          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60"
                        >
                          {fiatLoading ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              {s.creatingFiat}
                            </>
                          ) : (
                            <>
                              {s.payWith(selectedProviderLabel)}
                              <ExternalLink className="h-4 w-4" />
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <div ref={formContainerRef} className="hidden" />
                  </div>

                  {fiatProviders.length > 1 && (
                    <div className="rounded-2xl border border-zinc-200/80">
                      <button
                        type="button"
                        onClick={() => setShowOtherProviders((v) => !v)}
                        className="flex w-full items-center justify-between px-4 py-3 text-xs font-medium text-zinc-600 hover:text-zinc-950"
                      >
                        <span>{s.otherMethods(fiatProviders.length - 1)}</span>
                        <ChevronDown
                          className={`h-4 w-4 transition-transform ${showOtherProviders ? 'rotate-180' : ''}`}
                        />
                      </button>
                      {showOtherProviders && (
                        <div className="border-t border-zinc-100 p-2 space-y-1">
                          {fiatProviders
                            .filter((p) => p.id !== selectedProviderId)
                            .map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  setSelectedProviderId(p.id);
                                  setFiatResult(null);
                                  setFiatError('');
                                  setShowOtherProviders(false);
                                }}
                                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                              >
                                <span>{providerShortLabelLocalized(p.id, locale)}</span>
                                <span className="text-[10px] font-mono text-zinc-400">{p.region}</span>
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                  )}

                  {hasDiscount && (
                    <button
                      type="button"
                      onClick={() => setActiveTrack('usdc')}
                      className="flex w-full items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-left transition hover:bg-emerald-50"
                    >
                      <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
                        <Sparkles className="h-4 w-4 text-emerald-600" />
                        <span>{s.usdcUpsell(discountLabel)}</span>
                      </div>
                      <span className="font-mono text-xs font-bold text-emerald-700">
                        ${order.amount_usd} USDC →
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Track 2: USDC Discount Checkout */}
              {activeTrack === 'usdc' && (
                <div className="mt-6 space-y-5">
                  <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-emerald-800">
                        {hasDiscount ? s.usdcDiscountTitle(discountLabel) : s.usdcRegularTitle}
                      </span>
                      {hasDiscount && (
                        <span className="text-xs text-zinc-400 line-through tabular-nums">
                          {s.origPrice} {order.fiat_amount} {order.fiat_currency || 'USD'}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-bold tracking-tight text-zinc-950 tabular-nums">
                          {order.amount_usd}
                        </span>
                        <span className="text-sm font-semibold text-emerald-700">USDC</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(order.amount_usd);
                          setCopiedAmt(true);
                          setTimeout(() => setCopiedAmt(false), 1800);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                      >
                        {copiedAmt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedAmt ? s.copied : s.copyAmount}
                      </button>
                    </div>
                  </div>

                  {config && config.chains.length > 0 && (
                    <div>
                      <label className="mb-2 block text-xs font-medium text-zinc-500">{s.selectNetwork}</label>
                      <div className="flex flex-wrap gap-2">
                        {config.chains.map((ch) => {
                          const active = ch.chain_id === selectedChain?.chain_id;
                          return (
                            <button
                              key={ch.chain_id}
                              type="button"
                              onClick={() => setSelectedChainId(ch.chain_id)}
                              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                                active
                                  ? 'border-zinc-950 bg-zinc-950 text-white'
                                  : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                              }`}
                            >
                              {ch.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col items-center rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-5">
                    <div className="rounded-2xl bg-white p-3 shadow-sm">
                      <QRCodeSVG value={receiveAddress} size={176} level="M" />
                    </div>
                    <div className="mt-4 w-full">
                      <div className="mb-1 flex items-center justify-between text-[11px] text-zinc-500">
                        <span>{s.depositAddr(selectedChain?.name || 'EVM')}</span>
                        <span className="font-mono text-emerald-600">{s.listening}</span>
                      </div>
                      <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2">
                        <code className="flex-1 truncate font-mono text-xs text-zinc-800">
                          {receiveAddress}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(receiveAddress);
                            setCopiedAddr(true);
                            setTimeout(() => setCopiedAddr(false), 1800);
                          }}
                          className="shrink-0 rounded-lg bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-200"
                        >
                          {copiedAddr ? s.copied : s.copy}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer Security Badge */}
          <div className="flex items-center justify-between border-t border-zinc-100 bg-zinc-50/60 px-6 py-3 text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              {s.securityFooter}
            </span>
            {!config?.flags.hide_powered_by && <span>Powered by Mintrail</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
