import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  KeyRound,
  Loader2,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import {
  useAccount,
  useConnect,
  useDisconnect,
  useSwitchChain,
  useWriteContract,
} from 'wagmi';
import {
  api,
  type FiatCheckoutResultDTO,
  type OrderDTO,
  type ProFulfillmentDTO,
  type PublicChainSpec,
  type PublicConfig,
  type SSEStatusEvent,
} from '../lib/api';
import {
  getDualCheckoutStrings,
  providerShortLabelLocalized,
  sortProvidersForLocale,
} from '../lib/fiatI18n';
import { erc20TransferAbi } from '../lib/wagmi';
import { pickLocale, useI18n } from '../lib/i18n';
import { ThemeToggle } from '../components/ThemeToggle';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import {
  ChainIcon,
  MintrailLogo,
  TokenChainBadge,
  TokenIcon,
} from '../components/BrandAndChainIcons';

interface CheckoutPageProps {
  orderId: string;
}

type PayTab = 'wallet' | 'qr' | 'card';

export function CheckoutPage({ orderId }: CheckoutPageProps) {
  const { locale, t } = useI18n();
  const isEmbed = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('embed') === '1';
  }, []);

  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedChainId, setSelectedChainId] = useState<string>('');
  const [selectedTokenSymbol, setSelectedTokenSymbol] = useState<string>('USDC');
  const [payTab, setPayTab] = useState<PayTab>('wallet');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmations, setConfirmations] = useState<number>(0);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [walletError, setWalletError] = useState('');
  const [submittedTxHash, setSubmittedTxHash] = useState('');
  const [fulfillment, setFulfillment] = useState<ProFulfillmentDTO | null>(null);
  const [onRampLoading, setOnRampLoading] = useState(false);
  const [onRampError, setOnRampError] = useState('');
  const [wantRenewal, setWantRenewal] = useState(false);
  const [renewalEmail, setRenewalEmail] = useState('');
  const [renewalSaved, setRenewalSaved] = useState(false);
  const [renewalError, setRenewalError] = useState('');
  const [showVerifyTx, setShowVerifyTx] = useState(false);
  const [manualTxHash, setManualTxHash] = useState('');
  const [verifyingTx, setVerifyingTx] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Multi-channel fiat checkout state (only active when merchant enabled >= 1 fiat provider)
  const [activeTrack, setActiveTrack] = useState<'crypto' | 'fiat'>('crypto');
  const [selectedFiatId, setSelectedFiatId] = useState<string>('');
  const [showOtherFiat, setShowOtherFiat] = useState(false);
  const [fiatLoading, setFiatLoading] = useState(false);
  const [fiatError, setFiatError] = useState('');
  const [fiatResult, setFiatResult] = useState<FiatCheckoutResultDTO | null>(null);
  const fiatFormRef = useRef<HTMLDivElement | null>(null);
  const fiatStrings = getDualCheckoutStrings(locale);

  const fiatProviders = useMemo(
    () => sortProvidersForLocale(order?.fiat_providers ?? [], locale),
    [order?.fiat_providers, locale]
  );
  const hasFiatProviders = fiatProviders.length > 0;
  const hasUSDCDiscount = (order?.usdc_discount_percent ?? 0) > 0;
  const discountLabel = hasUSDCDiscount ? `${Number(order!.usdc_discount_percent).toFixed(0)}%` : '';

  useEffect(() => {
    if (fiatProviders.length > 0) {
      setSelectedFiatId(fiatProviders[0].id);
      setFiatResult(null);
      setFiatError('');
    }
  }, [locale, fiatProviders]);

  useEffect(() => {
    if (fiatResult?.action_type === 'form_html' && fiatResult.form_html && fiatFormRef.current) {
      fiatFormRef.current.innerHTML = fiatResult.form_html;
      const form = fiatFormRef.current.querySelector('form');
      if (form) form.submit();
    }
  }, [fiatResult]);

  const initiateFiatPayment = async (providerId: string) => {
    if (!order) return;
    setFiatLoading(true);
    setFiatError('');
    setFiatResult(null);
    try {
      const res = await api.createFiatCheckout(order.id, providerId);
      setFiatResult(res);
      if (res.action_type === 'redirect' && res.redirect_url) {
        window.location.href = res.redirect_url;
      }
    } catch (err) {
      setFiatError(err instanceof Error ? err.message : fiatStrings.fiatErr);
    } finally {
      setFiatLoading(false);
    }
  };

  const { address: connectedAddress, isConnected, chainId: walletChainId } = useAccount();
  const { connectors, connect, isPending: isConnecting } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync, isPending: isSwitching } = useSwitchChain();
  const { writeContractAsync, isPending: isSending } = useWriteContract();

  useEffect(() => {
    let active = true;
    Promise.all([api.getPublicConfig(), api.getPublicOrder(orderId)])
      .then(([cfg, ord]) => {
        if (!active) return;
        setConfig(cfg);
        setOrder(ord);
        if ((ord.fiat_providers ?? []).length > 0) {
          setActiveTrack('fiat');
        }
        if (cfg.chains.length > 0) {
          setSelectedChainId(cfg.chains[0].chain_id);
          if (cfg.chains[0].tokens.length > 0) {
            setSelectedTokenSymbol(cfg.chains[0].tokens[0].symbol);
          }
        }
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : t('checkout.notFound'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  useEffect(() => {
    if (!order || order.status === 'paid' || order.status === 'expired') {
      setRemainingSec(0);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.floor((new Date(order.expires_at).getTime() - Date.now()) / 1000));
      setRemainingSec(diff);
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [order]);

  useEffect(() => {
    if (!orderId) return;
    const es = new EventSource(`/api/v1/public/orders/${encodeURIComponent(orderId)}/events`);
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as SSEStatusEvent;
        if (msg.confirmations) setConfirmations(msg.confirmations);
        setOrder((prev) =>
          prev
            ? {
                ...prev,
                status: msg.status,
                received_usd: msg.received_usd || prev.received_usd,
                paid_chain_id: msg.paid_chain_id || prev.paid_chain_id,
                paid_token: msg.paid_token || prev.paid_token,
                paid_tx_hash: msg.paid_tx_hash || prev.paid_tx_hash,
              }
            : prev
        );
        if (msg.status === 'paid' && isEmbed) {
          window.parent.postMessage(
            {
              type: 'mintrail:paid',
              orderId: msg.order_id,
              txHash: msg.paid_tx_hash,
              chainId: msg.paid_chain_id,
              token: msg.paid_token,
            },
            '*'
          );
        }
      } catch {
        // Ignore heartbeat frames
      }
    };
    return () => es.close();
  }, [orderId, isEmbed]);

  // Load Pro fulfillment (issued License Key + PDF Receipt URL) when order is paid in Pro builds
  useEffect(() => {
    if (!order || order.status !== 'paid' || !config?.flags.pdf_receipts) return;
    api
      .proGetFulfillment(order.id)
      .then((res) => setFulfillment(res))
      .catch(() => {});
  }, [order?.id, order?.status, config?.flags.pdf_receipts]);

  const selectedChain: PublicChainSpec | undefined = useMemo(
    () => config?.chains.find((c) => c.chain_id === selectedChainId) ?? config?.chains[0],
    [config, selectedChainId]
  );

  const selectedToken = useMemo(() => {
    if (!selectedChain) return undefined;
    return (
      selectedChain.tokens.find((t) => t.symbol === selectedTokenSymbol) ?? selectedChain.tokens[0]
    );
  }, [selectedChain, selectedTokenSymbol]);

  const handleSelectChain = (chain: PublicChainSpec) => {
    setSelectedChainId(chain.chain_id);
    if (!chain.tokens.some((t) => t.symbol === selectedTokenSymbol) && chain.tokens[0]) {
      setSelectedTokenSymbol(chain.tokens[0].symbol);
    }
    if (chain.family && chain.family !== 'evm') {
      setPayTab('qr');
    }
    setWalletError('');
  };

  const isEVMChain = !selectedChain?.family || selectedChain.family === 'evm';
  const activeReceiveAddress = selectedChain?.receive_address || order?.receive_address || '';

  const handleOneClickPay = async () => {
    if (!order || !selectedChain || !selectedToken) return;
    setWalletError('');
    try {
      if (walletChainId !== selectedChain.evm_chain_id) {
        await switchChainAsync({ chainId: selectedChain.evm_chain_id });
      }
      // Scale canonical 6-decimal order.amount_units to the selected token's on-chain decimals (e.g. 18 on BSC BEP-20).
      const tokenDecimals = selectedToken.decimals || 6;
      const baseUnits = BigInt(order.amount_units);
      const transferUnits =
        tokenDecimals > 6
          ? baseUnits * 10n ** BigInt(tokenDecimals - 6)
          : tokenDecimals < 6
            ? baseUnits / 10n ** BigInt(6 - tokenDecimals)
            : baseUnits;

      const hash = await writeContractAsync({
        address: selectedToken.contract as `0x${string}`,
        abi: erc20TransferAbi,
        functionName: 'transfer',
        args: [order.receive_address as `0x${string}`, transferUnits],
        chainId: selectedChain.evm_chain_id,
      });
      setSubmittedTxHash(hash);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Transaction cancelled or failed';
      setWalletError(msg.length > 140 ? msg.slice(0, 140) + '...' : msg);
    }
  };

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const primaryColor = order?.store_primary_color || config?.brand.primary_color || '#10b981';
  const effectiveBrandName = order?.store_name || config?.brand.name || 'Mintrail';
  const effectiveBrandLogo = order?.store_logo_url || config?.brand.logo_url || '';

  const activeExplorerTxUrl = useMemo(() => {
    const hash = order?.paid_tx_hash || submittedTxHash;
    if (!hash) return '';
    const chainRef =
      config?.chains.find((c) => c.chain_id === (order?.paid_chain_id || selectedChain?.chain_id)) ??
      selectedChain;
    if (!chainRef?.explorer_tx_url_template) return '';
    return chainRef.explorer_tx_url_template.replace('%s', hash);
  }, [order, submittedTxHash, config, selectedChain]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-zinc-950">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (loadError || !order || !config) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-6 dark:bg-zinc-950">
        <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-500" />
          <h2 className="mt-3 text-base font-semibold text-zinc-950 dark:text-white">{t('checkout.notFound')}</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{loadError || t('checkout.notFound')}</p>
        </div>
      </div>
    );
  }

  const timelineStep =
    order.status === 'paid' ? 3 : order.status === 'confirming' || submittedTxHash ? 2 : 1;

  return (
    <div
      className={`min-h-screen bg-white text-zinc-950 dark:bg-zinc-950 dark:text-zinc-100 ${
        isEmbed ? '' : 'lg:grid lg:grid-cols-12'
      }`}
    >
      {/* Left Column: Stripe-style Order Summary Panel */}
      <aside
        className={`flex flex-col justify-between border-b border-zinc-200 bg-zinc-50 px-6 py-7 dark:border-zinc-800/80 dark:bg-[#0F1013] ${
          isEmbed ? '' : 'lg:col-span-5 lg:min-h-screen lg:border-b-0 lg:border-r lg:px-12 lg:py-12'
        }`}
      >
        <div className="mx-auto w-full max-w-md space-y-8">
          {/* Merchant Identity Row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {effectiveBrandLogo ? (
                <img
                  src={effectiveBrandLogo}
                  alt={effectiveBrandName}
                  className="h-8 w-8 rounded-lg object-cover ring-1 ring-zinc-200 dark:ring-zinc-800"
                />
              ) : (
                <MintrailLogo className="h-8 w-8" />
              )}
              <span className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-white">
                {effectiveBrandName}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <LanguageSwitcher />
              <ThemeToggle />
              {isEmbed && (
                <button
                  type="button"
                  onClick={() => window.parent.postMessage({ type: 'mintrail:close' }, '*')}
                  aria-label="關閉視窗"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Primary Amount Display */}
          <div>
            <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">{order.title}</p>
            <div className="mt-2 flex items-center gap-3">
              <span className="tabular-nums text-4xl font-semibold tracking-tight text-zinc-950 dark:text-white">
                ${order.amount_usd}
              </span>
              {selectedChain && selectedToken && (
                <TokenChainBadge token={selectedToken.symbol} chainId={selectedChain.chain_id} size="md" />
              )}
            </div>
            {order.status !== 'paid' && order.status !== 'expired' && (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                <Clock className="h-3.5 w-3.5 text-zinc-400" />
                <span>{t('checkout.quoteRemaining')}</span>
                <span className="tabular-nums font-mono font-semibold text-zinc-950 dark:text-white">
                  {formatTimer(remainingSec)}
                </span>
              </div>
            )}
          </div>

          {/* Itemized Summary Breakdown */}
          <div className="space-y-3 border-t border-zinc-200 pt-5 text-sm dark:border-zinc-800/80">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">{t('checkout.orderId')}</span>
              <span className="font-mono text-xs text-zinc-700 dark:text-zinc-300">{order.id}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">{t('checkout.network')}</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-zinc-900 dark:text-zinc-100">
                {selectedChain && <ChainIcon chainId={selectedChain.chain_id} className="h-4 w-4" />}
                {selectedChain?.name || 'EVM'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">{t('checkout.platformFee')}</span>
              <span className="tabular-nums text-zinc-700 dark:text-zinc-300">$0.00</span>
            </div>
            <div className="flex items-center justify-between border-t border-zinc-200 pt-3 font-semibold dark:border-zinc-800/80">
              <span>{t('checkout.totalDue')}</span>
              <span className="tabular-nums font-mono">
                {order.amount_usd} {selectedToken?.symbol || 'USDC'}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Trust, Support Link & Attribution */}
        <div className="mx-auto mt-8 flex w-full max-w-md flex-wrap items-center justify-between gap-2 border-t border-zinc-200/80 pt-5 text-xs text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            {t('checkout.nonCustodial')}
          </span>
          <div className="flex items-center gap-3">
            {config.support_url && (
              <a
                href={config.support_url}
                target={config.support_url.startsWith('mailto:') ? undefined : '_blank'}
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-zinc-700 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                {pickLocale(locale, {
                  en: 'Support',
                  'zh-TW': '聯絡客服',
                  'zh-CN': '联系客服',
                  ja: 'サポート',
                  ko: '고객 지원',
                })}
              </a>
            )}
            {!config.flags.hide_powered_by && (
              <span>
                Powered by <strong className="font-semibold text-zinc-900 dark:text-white">Mintrail</strong>
              </span>
            )}
          </div>
        </div>
      </aside>

      {/* Right Column: Focused Payment Workbench */}
      <main
        className={`flex flex-col justify-center px-6 py-8 ${
          isEmbed ? '' : 'lg:col-span-7 lg:min-h-screen lg:px-14 lg:py-12'
        }`}
      >
        <div className="mx-auto w-full max-w-md space-y-6">
          {/* Settlement Progress Rail */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className={timelineStep >= 1 ? 'text-zinc-950 dark:text-white' : 'text-zinc-400'}>
                {t('checkout.stepPending')}
              </span>
              <span className={timelineStep >= 2 ? 'text-zinc-950 dark:text-white' : 'text-zinc-400'}>
                {confirmations > 0 ? `${t('checkout.stepConfirming')} (${confirmations})` : t('checkout.stepConfirming')}
              </span>
              <span className={timelineStep >= 3 ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-400'}>
                {t('checkout.stepPaid')}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[1, 2, 3].map((stepIdx) => (
                <div key={stepIdx} className="h-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                  <motion.div
                    initial={false}
                    animate={{ width: timelineStep >= stepIdx ? '100%' : '0%' }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: timelineStep === 3 ? '#10b981' : primaryColor }}
                  />
                </div>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {order.status === 'paid' ? (
              <motion.div
                key="paid"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="rounded-xl border border-zinc-200 bg-zinc-50/50 p-6 text-center dark:border-zinc-800 dark:bg-zinc-900/50"
              >
                <motion.div
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                  className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                >
                  <CheckCircle2 className="h-7 w-7" />
                </motion.div>
                <h2 className="text-lg font-semibold text-zinc-950 dark:text-white">{t('checkout.paidTitle')}</h2>
                <p className="mt-1 tabular-nums text-sm text-zinc-500 dark:text-zinc-400">
                  {t('checkout.paidReceived')} {order.received_usd} {order.paid_token || 'USDC'} ({order.paid_chain_id})
                </p>

                {fulfillment?.license_key && (
                  <div className="mt-4 rounded-lg border border-zinc-200 bg-white p-3 text-left dark:border-zinc-800 dark:bg-zinc-950">
                    <div className="flex items-center justify-between text-[11px] text-zinc-500">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <KeyRound className="h-3.5 w-3.5 text-emerald-500" />
                        {t('checkout.licenseKeyTitle')}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('lic', fulfillment.license_key)}
                        className="font-medium text-zinc-900 underline dark:text-zinc-200"
                      >
                        {copiedKey === 'lic' ? t('common.copied') : t('common.copy')}
                      </button>
                    </div>
                    <div className="mt-1 break-all font-mono text-xs font-semibold text-zinc-950 dark:text-white">
                      {fulfillment.license_key}
                    </div>
                  </div>
                )}

                <div className="mt-5 flex flex-col gap-2.5">
                  {config.flags.pdf_receipts && (
                    <a
                      href={`/api/v1/pro/orders/${order.id}/receipt.pdf`}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {t('checkout.downloadReceipt')}
                    </a>
                  )}
                  {activeExplorerTxUrl && (
                    <a
                      href={activeExplorerTxUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900"
                    >
                      {t('checkout.viewExplorer')}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {order.redirect_url && (
                    <a
                      href={order.redirect_url}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {t('checkout.continueMerchant')}
                      <ArrowUpRight className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </motion.div>
            ) : order.status === 'expired' ? (
              <motion.div
                key="expired"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="rounded-xl border border-zinc-200 p-6 text-center dark:border-zinc-800"
              >
                <Clock className="mx-auto h-8 w-8 text-zinc-400" />
                <h2 className="mt-3 text-base font-semibold">{t('checkout.expiredTitle')}</h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  {t('checkout.expiredDesc')}
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="active"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-5"
              >
                {/* Dual-Track Switcher: ONLY rendered when merchant enabled >= 1 fiat payment channel */}
                {hasFiatProviders && (
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-900">
                    <button
                      type="button"
                      onClick={() => setActiveTrack('fiat')}
                      className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                        activeTrack === 'fiat'
                          ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white'
                          : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                      }`}
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>{fiatStrings.tabFiat}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTrack('crypto')}
                      className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                        activeTrack === 'crypto'
                          ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white'
                          : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                      }`}
                    >
                      <Wallet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{fiatStrings.tabUSDC}</span>
                      {hasUSDCDiscount && (
                        <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          Save {discountLabel}
                        </span>
                      )}
                    </button>
                  </div>
                )}

                {/* Fiat Payment Track (shown only when enabled & selected) */}
                {hasFiatProviders && activeTrack === 'fiat' && (
                  <div className="space-y-4">
                    <div className="flex items-baseline justify-between rounded-xl border border-zinc-200 bg-zinc-50/70 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        {fiatStrings.fiatDue}
                      </span>
                      <div className="text-right">
                        <span className="text-xl font-bold tabular-nums text-zinc-950 dark:text-white">
                          {order.fiat_amount || order.amount_usd}
                        </span>
                        <span className="ml-1 text-xs font-semibold text-zinc-500">
                          {order.fiat_currency || 'USD'}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-zinc-950 dark:text-white">
                          {providerShortLabelLocalized(selectedFiatId, locale)}
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          {fiatStrings.officialDirect}
                        </span>
                      </div>

                      {fiatError && (
                        <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
                          {fiatError}
                        </div>
                      )}

                      {fiatResult?.action_type === 'qr' && fiatResult.qr_code_url ? (
                        <div className="mt-4 flex flex-col items-center rounded-xl border border-zinc-100 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                          <div className="rounded-xl bg-white p-3 shadow-sm">
                            <QRCodeSVG value={fiatResult.qr_code_url} size={180} level="M" />
                          </div>
                          <p className="mt-3 text-center text-xs text-zinc-500 dark:text-zinc-400">
                            {fiatStrings.scanPrompt(providerShortLabelLocalized(selectedFiatId, locale))}
                          </p>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={fiatLoading}
                          onClick={() => initiateFiatPayment(selectedFiatId)}
                          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                        >
                          {fiatLoading ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              {fiatStrings.creatingFiat}
                            </>
                          ) : (
                            <>
                              {fiatStrings.payWith(providerShortLabelLocalized(selectedFiatId, locale))}
                              <ExternalLink className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      )}
                      <div ref={fiatFormRef} className="hidden" />
                    </div>

                    {fiatProviders.length > 1 && (
                      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800">
                        <button
                          type="button"
                          onClick={() => setShowOtherFiat((v) => !v)}
                          className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
                        >
                          <span>{fiatStrings.otherMethods(fiatProviders.length - 1)}</span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform ${showOtherFiat ? 'rotate-180' : ''}`}
                          />
                        </button>
                        {showOtherFiat && (
                          <div className="space-y-1 border-t border-zinc-100 p-1.5 dark:border-zinc-800">
                            {fiatProviders
                              .filter((p) => p.id !== selectedFiatId)
                              .map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedFiatId(p.id);
                                    setFiatResult(null);
                                    setFiatError('');
                                    setShowOtherFiat(false);
                                  }}
                                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
                                >
                                  <span>{providerShortLabelLocalized(p.id, locale)}</span>
                                  <span className="font-mono text-[10px] text-zinc-400">{p.region}</span>
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    )}

                    {hasUSDCDiscount && (
                      <button
                        type="button"
                        onClick={() => setActiveTrack('crypto')}
                        className="flex w-full items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-left transition hover:bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/30"
                      >
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                          <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          {fiatStrings.usdcUpsell(discountLabel)}
                        </span>
                        <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          ${order.amount_usd} USDC →
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* Original Crypto Checkout Track (always shown when no fiat enabled, or when USDC tab selected) */}
                {(!hasFiatProviders || activeTrack === 'crypto') && (
                <>
                {hasUSDCDiscount && (
                  <div className="flex items-center justify-between rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-3.5 py-2 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/25">
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800 dark:text-emerald-300">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      {fiatStrings.usdcDiscountTitle(discountLabel)}
                    </span>
                    <span className="text-zinc-400 line-through tabular-nums">
                      {fiatStrings.origPrice} {order.fiat_amount} {order.fiat_currency || 'USD'}
                    </span>
                  </div>
                )}
                {/* Network Selector */}
                <div>
                  <label className="mb-2 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {t('checkout.selectNetwork')}
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {config.chains.map((c) => {
                      const active = selectedChain?.chain_id === c.chain_id;
                      return (
                        <button
                          key={c.chain_id}
                          type="button"
                          onClick={() => handleSelectChain(c)}
                          className={`relative flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                            active
                              ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                              : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700'
                          }`}
                        >
                          <ChainIcon chainId={c.chain_id} className="h-4 w-4 shrink-0" />
                          <span className="truncate">{c.name.replace(' (Testnet)', '')}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Stablecoin Selector */}
                {selectedChain && selectedChain.tokens.length > 0 && (
                  <div>
                    <label className="mb-2 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      {t('checkout.selectToken')}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {selectedChain.tokens.map((tok) => {
                        const active = selectedToken?.symbol === tok.symbol;
                        return (
                          <button
                            key={tok.symbol}
                            type="button"
                            onClick={() => setSelectedTokenSymbol(tok.symbol)}
                            className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                              active
                                ? 'border-zinc-950 bg-zinc-50 text-zinc-950 dark:border-zinc-300 dark:bg-zinc-900 dark:text-white'
                                : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <TokenIcon symbol={tok.symbol} className="h-4.5 w-4.5" />
                              {tok.symbol}
                            </span>
                            {active && <Check className="h-3.5 w-3.5 text-emerald-500" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Recurring Subscription Renewal Reminder Opt-in (Shown ONLY on recurring links) */}
                {order.billing_interval_days && order.billing_interval_days > 0 && (
                  <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                      <input
                        type="checkbox"
                        checked={wantRenewal}
                        onChange={(e) => {
                          setWantRenewal(e.target.checked);
                          if (!e.target.checked) {
                            setRenewalSaved(false);
                            setRenewalError('');
                            api.saveOrderRenewalEmail(order.id, '').catch(() => {});
                          }
                        }}
                        className="h-4 w-4 rounded border-zinc-300 text-zinc-950 focus:ring-zinc-950"
                      />
                      <span>
                        {t('checkout.renewalLabel')} ({order.billing_interval_days} {t('checkout.renewalPeriod')})
                      </span>
                    </label>
                    {wantRenewal && (
                      <div className="mt-2.5 space-y-1.5">
                        <div className="flex gap-2">
                          <input
                            type="email"
                            value={renewalEmail}
                            onChange={(e) => {
                              setRenewalEmail(e.target.value);
                              setRenewalSaved(false);
                              setRenewalError('');
                            }}
                            onBlur={async () => {
                              if (!renewalEmail.trim()) return;
                              try {
                                await api.saveOrderRenewalEmail(order.id, renewalEmail.trim());
                                setRenewalSaved(true);
                                setRenewalError('');
                              } catch (err) {
                                setRenewalError(err instanceof Error ? err.message : 'Invalid email');
                              }
                            }}
                            placeholder={t('checkout.renewalPlaceholder')}
                            className="w-full rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (!renewalEmail.trim()) return;
                              try {
                                await api.saveOrderRenewalEmail(order.id, renewalEmail.trim());
                                setRenewalSaved(true);
                                setRenewalError('');
                              } catch (err) {
                                setRenewalError(err instanceof Error ? err.message : 'Invalid email');
                              }
                            }}
                            className="shrink-0 rounded-md bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950"
                          >
                            {t('common.confirm')}
                          </button>
                        </div>
                        {renewalSaved && (
                          <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                            {t('checkout.renewalSaved')}
                          </p>
                        )}
                        {renewalError && (
                          <p className="text-[11px] text-rose-500">{renewalError}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Segmented Payment Mode Switch */}
                {isEVMChain && (
                  <div className="rounded-lg border border-zinc-200 bg-zinc-100/70 p-1 dark:border-zinc-800 dark:bg-zinc-900">
                    <div className={`grid gap-1 ${config.onramp?.enabled ? 'grid-cols-3' : 'grid-cols-2'}`}>
                      {[
                        { id: 'wallet' as const, label: config.onramp?.enabled ? t('checkout.tabWallet') : t('checkout.tabWalletFull'), icon: Wallet },
                        { id: 'qr' as const, label: config.onramp?.enabled ? t('checkout.tabQR') : t('checkout.tabQRFull'), icon: QrCode },
                        ...(config.onramp?.enabled
                          ? [{ id: 'card' as const, label: t('checkout.tabCard'), icon: CreditCard }]
                          : []),
                      ].map((tab) => {
                        const Icon = tab.icon;
                        const active = payTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setPayTab(tab.id)}
                            className={`relative flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-colors ${
                              active
                                ? 'text-zinc-950 dark:text-white'
                                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="checkoutPayMode"
                                transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                                className="absolute inset-0 rounded-md bg-white shadow-sm dark:bg-zinc-800"
                              />
                            )}
                            <Icon className="relative z-10 h-3.5 w-3.5" />
                            <span className="relative z-10">{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Payment Method Body */}
                <AnimatePresence mode="wait">
                  {isEVMChain && payTab === 'wallet' ? (
                    <motion.div
                      key="wallet-mode"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-3"
                    >
                      {!isConnected ? (
                        <div className="space-y-2">
                          {connectors.map((connector) => (
                            <button
                              key={connector.uid}
                              type="button"
                              disabled={isConnecting}
                              onClick={() => connect({ connector })}
                              className="flex w-full items-center justify-between rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-900 transition hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-600"
                            >
                              <span className="flex items-center gap-2.5">
                                <Wallet className="h-4 w-4 text-zinc-500" />
                                {t('checkout.connect')} {connector.name}
                              </span>
                              <ArrowUpRight className="h-4 w-4 text-zinc-400" />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
                            <span className="font-mono text-zinc-700 dark:text-zinc-300">
                              {connectedAddress?.slice(0, 6)}...{connectedAddress?.slice(-4)}
                            </span>
                            <button
                              type="button"
                              onClick={() => disconnect()}
                              className="font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                            >
                              {t('checkout.changeWallet')}
                            </button>
                          </div>

                          <button
                            type="button"
                            disabled={isSwitching || isSending}
                            onClick={handleOneClickPay}
                            className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-white transition hover:opacity-95 active:scale-[0.99] disabled:opacity-50"
                            style={{ backgroundColor: primaryColor }}
                          >
                            {isSwitching ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                {t('checkout.switchingChain')} {selectedChain?.name}
                              </>
                            ) : isSending ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                {t('checkout.signInWallet')}
                              </>
                            ) : walletChainId !== selectedChain?.evm_chain_id ? (
                              <>{t('checkout.switchAndPay')} ${order.amount_usd}</>
                            ) : (
                              <>{t('checkout.payNow')} {order.amount_usd} {selectedToken?.symbol}</>
                            )}
                          </button>
                        </div>
                      )}

                      {walletError && (
                        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{walletError}</span>
                        </div>
                      )}

                      {submittedTxHash && (
                        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
                          <span className="flex items-center gap-2">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            {t('checkout.txBroadcasted')}
                          </span>
                          {activeExplorerTxUrl && (
                            <a
                              href={activeExplorerTxUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-medium underline"
                            >
                              {t('checkout.viewTx')} <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      )}
                    </motion.div>
                  ) : payTab === 'card' ? (
                    <motion.div
                      key="card-mode"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
                    >
                      <div className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                        <p className="font-semibold text-zinc-900 dark:text-white">
                          {t('checkout.cardTitle')}
                        </p>
                        <p className="leading-relaxed">
                          {t('checkout.cardDesc')}
                        </p>
                      </div>

                      {selectedChain?.is_testnet && config.onramp?.provider !== 'custom' ? (
                        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{t('checkout.cardTestnetWarn')}</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={onRampLoading || !selectedChain || !selectedToken}
                          onClick={async () => {
                            if (!selectedChain || !selectedToken) return;
                            setOnRampError('');
                            setOnRampLoading(true);
                            try {
                              const res = await api.getOrderOnRampURL(
                                order.id,
                                selectedChain.chain_id,
                                selectedToken.symbol
                              );
                              window.open(res.url, '_blank', 'noopener,noreferrer');
                            } catch (err) {
                              setOnRampError(err instanceof Error ? err.message : 'Unable to open card checkout');
                            } finally {
                              setOnRampLoading(false);
                            }
                          }}
                          className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-white transition hover:opacity-95 active:scale-[0.99] disabled:opacity-50"
                          style={{ backgroundColor: primaryColor }}
                        >
                          {onRampLoading ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              {t('checkout.cardBtnLoading')}
                            </>
                          ) : (
                            <>
                              <CreditCard className="h-4 w-4" />
                              {t('checkout.cardBtn')} ${order.amount_usd}
                              <ExternalLink className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      )}

                      {onRampError && (
                        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{onRampError}</span>
                        </div>
                      )}

                      <p className="text-[11px] leading-relaxed text-zinc-400">
                        {t('checkout.cardFootnote')}
                      </p>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="qr-mode"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
                    >
                      <div className="flex items-center gap-4">
                        <div className="shrink-0 rounded-lg border border-zinc-200 bg-white p-2.5">
                          <QRCodeSVG value={activeReceiveAddress} size={120} level="M" />
                        </div>
                        <div className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                          <p className="font-semibold text-zinc-900 dark:text-white">
                            {t('checkout.qrTitle')}
                          </p>
                          <p>{t('checkout.qrHint')}</p>
                        </div>
                      </div>

                      <div className="space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                        <div className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-900">
                          <div className="min-w-0">
                            <div className="text-[11px] text-zinc-500">{t('checkout.receiveAddr')}</div>
                            <div className="truncate font-mono text-xs text-zinc-900 dark:text-zinc-100">
                              {activeReceiveAddress}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText('addr', activeReceiveAddress)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                          >
                            {copiedKey === 'addr' ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-500" /> {t('common.copied')}
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> {t('common.copy')}
                              </>
                            )}
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-900">
                          <div>
                            <div className="text-[11px] text-zinc-500">{t('checkout.exactAmount')}</div>
                            <div className="tabular-nums font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                              {order.amount_usd} {selectedToken?.symbol}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText('amt', order.amount_usd)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                          >
                            {copiedKey === 'amt' ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-500" /> {t('common.copied')}
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> {t('common.copy')}
                              </>
                            )}
                          </button>
                        </div>

                        <div className="flex items-start gap-2 rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>
                            {pickLocale(locale, {
                              en: 'Send the exact amount shown above. If withdrawing from an exchange, add their withdrawal fee so the delivered amount matches.',
                              'zh-TW': '請務必轉入上方精確金額。若使用交易所提幣，請自行加上提幣手續費，避免因扣費少付導致系統無法自動核銷。',
                              'zh-CN': '请务必转入上方精确金额。若使用交易所提币，请自行加上提币手续费，避免因扣费少付导致系统无法自动核销。',
                              ja: '上記の正確な金額を送金してください。取引所から出金する場合は、送金手数料を上乗せして着金額が一致するようにしてください。',
                              ko: '위에 표시된 정확한 금액을 송금해 주세요. 거래소에서 출금할 경우 출금 수수료를 더해 실제 도착 금액이 일치하도록 해주세요.',
                            })}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Manual TxHash instant verification fallback */}
                <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
                  <button
                    type="button"
                    onClick={() => setShowVerifyTx((v) => !v)}
                    className="text-[11px] font-medium text-zinc-500 underline-offset-2 hover:text-zinc-900 hover:underline dark:text-zinc-400 dark:hover:text-zinc-200"
                  >
                    {showVerifyTx
                      ? pickLocale(locale, {
                          en: 'Hide manual verification',
                          'zh-TW': '收起手動核對',
                          'zh-CN': '收起手动核对',
                          ja: '手動確認を閉じる',
                          ko: '수동 확인 닫기',
                        })
                      : pickLocale(locale, {
                          en: 'Already sent but not updated? Paste TxHash to verify now',
                          'zh-TW': '已轉帳但未自動跳轉？點此貼上交易雜湊（TxHash）立即核對',
                          'zh-CN': '已转账但未自动跳转？点此贴上交易哈希（TxHash）立即核对',
                          ja: '送金済みなのに完了しない場合：TxHash を貼り付けて即時確認',
                          ko: '송금했는데 완료되지 않나요? TxHash를 붙여넣어 즉시 확인',
                        })}
                  </button>
                  {showVerifyTx && (
                    <div className="mt-2.5 space-y-2 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={manualTxHash}
                          onChange={(e) => setManualTxHash(e.target.value)}
                          placeholder={pickLocale(locale, {
                            en: 'Paste 0x... / TRON / Solana TxHash',
                            'zh-TW': '貼上 0x... / TRON / Solana 交易雜湊',
                            'zh-CN': '贴上 0x... / TRON / Solana 交易哈希',
                            ja: '0x... / TRON / Solana の TxHash を貼り付け',
                            ko: '0x... / TRON / Solana 트랜잭션 해시 붙여넣기',
                          })}
                          className="min-w-0 flex-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                        />
                        <button
                          type="button"
                          disabled={verifyingTx || !manualTxHash.trim() || !selectedChain}
                          onClick={async () => {
                            if (!order || !selectedChain) return;
                            setVerifyingTx(true);
                            setVerifyFeedback(null);
                            try {
                              const res = await api.verifyOrderTx(order.id, selectedChain.chain_id, manualTxHash.trim());
                              setOrder(res.order);
                              setVerifyFeedback({ ok: res.verified, msg: res.message });
                            } catch (err) {
                              setVerifyFeedback({
                                ok: false,
                                msg: err instanceof Error ? err.message : 'Verification failed',
                              });
                            } finally {
                              setVerifyingTx(false);
                            }
                          }}
                          className="shrink-0 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950"
                        >
                          {verifyingTx
                            ? pickLocale(locale, { en: 'Checking...', 'zh-TW': '核對中...', 'zh-CN': '核对中...', ja: '確認中...', ko: '확인 중...' })
                            : pickLocale(locale, { en: 'Verify', 'zh-TW': '立即核對', 'zh-CN': '立即核对', ja: '確認', ko: '확인' })}
                        </button>
                      </div>
                      {verifyFeedback && (
                        <p
                          className={`text-[11px] ${
                            verifyFeedback.ok
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {verifyFeedback.msg}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
