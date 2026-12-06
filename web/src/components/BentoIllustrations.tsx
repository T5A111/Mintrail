import { Check, Lock, ShieldCheck, Webhook } from 'lucide-react';
import { ChainIcon, MintrailLogo, TokenIcon } from './BrandAndChainIcons';

/** 1. Zero-Private-Key Architecture (Minimal visual, no cramped text) */
export function IllustrationXPub() {
  return (
    <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-lg border border-zinc-200/80 bg-zinc-50/80 px-4 dark:border-zinc-800/80 dark:bg-zinc-950/70">
      <div className="flex w-full max-w-[260px] items-center justify-between gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-white shadow-xs dark:bg-zinc-900">
          <ShieldCheck className="h-5 w-5 text-emerald-500" />
        </div>

        <svg viewBox="0 0 60 72" fill="none" className="h-16 w-14 shrink-0" aria-hidden="true">
          <path
            d="M0 36 H22 C30 36 30 12 40 12 H60 M0 36 H60 M22 36 C30 36 30 60 40 60 H60"
            className="stroke-zinc-300 dark:stroke-zinc-700"
            strokeWidth="1.5"
          />
          <path
            d="M0 36 H22 C30 36 30 12 40 12 H60 M0 36 H60 M22 36 C30 36 30 60 40 60 H60"
            className="animate-rail-dash stroke-transparent transition-colors duration-300 group-hover:stroke-emerald-500"
            strokeWidth="1.75"
          />
        </svg>

        <div className="flex flex-1 flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
              <span className="h-1.5 flex-1 rounded-full bg-zinc-200 dark:bg-zinc-700" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 2. Multi-Chain Icon Matrix (Base, Arbitrum, Polygon, BSC, TRON, Solana) */
export function IllustrationMultiChain() {
  const chains = ['base', 'arbitrum', 'polygon', 'bsc', 'tron', 'solana'];
  return (
    <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-lg border border-zinc-200/80 bg-zinc-50/80 px-4 dark:border-zinc-800/80 dark:bg-zinc-950/70">
      <div className="grid grid-cols-3 gap-2.5">
        {chains.map((id) => (
          <div
            key={id}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-white shadow-xs transition-transform duration-300 group-hover:scale-105 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <ChainIcon chainId={id} className="h-5 w-5" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** 3. Clean Minimal Checkout Card */
export function IllustrationCheckout() {
  return (
    <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-lg border border-zinc-200/80 bg-zinc-50/80 px-4 dark:border-zinc-800/80 dark:bg-zinc-950/70">
      <div className="w-full max-w-[230px] rounded-xl border border-zinc-200 bg-white p-3.5 shadow-xs transition-transform duration-300 group-hover:-translate-y-0.5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between">
          <div className="tabular-nums font-mono text-base font-bold text-zinc-950 dark:text-white">
            $29.00
          </div>
          <div className="flex items-center gap-1">
            <TokenIcon symbol="USDC" className="h-4 w-4" />
            <ChainIcon chainId="base" className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          <div className="h-1 rounded-full bg-emerald-500" />
          <div className="h-1 rounded-full bg-emerald-500" />
          <div className="h-1 rounded-full bg-emerald-500" />
        </div>
        <div className="mt-3 flex h-7 w-full items-center justify-center rounded-lg bg-zinc-950 dark:bg-white">
          <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
        </div>
      </div>
    </div>
  );
}

/** 4. Clean Browser Window + Floating Checkout Modal (No overflowing code text) */
export function IllustrationEmbedModal() {
  return (
    <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-lg border border-zinc-200/80 bg-zinc-50/80 px-4 dark:border-zinc-800/80 dark:bg-zinc-950/70">
      <div className="relative h-24 w-full max-w-[240px] rounded-xl border border-zinc-200 bg-white p-2.5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        {/* Browser traffic lights */}
        <div className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
          <span className="h-1.5 w-1.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
          <span className="h-1.5 w-1.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
        </div>
        {/* Page skeleton lines */}
        <div className="mt-3 space-y-1.5">
          <div className="h-1.5 w-20 rounded-full bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-1.5 w-28 rounded-full bg-zinc-100 dark:bg-zinc-800/70" />
        </div>
        {/* Floating modal overlay */}
        <div className="absolute -bottom-1.5 right-3 w-28 rounded-lg border border-emerald-500/30 bg-white p-2.5 shadow-md transition-transform duration-300 group-hover:-translate-y-1 dark:bg-zinc-950">
          <div className="flex items-center justify-between">
            <span className="h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            <TokenIcon symbol="USDC" className="h-3.5 w-3.5" />
          </div>
          <div className="mt-2 h-4 w-full rounded bg-emerald-500/15" />
        </div>
      </div>
    </div>
  );
}

/** 5. Clean Signed Webhook Delivery Signal */
export function IllustrationWebhook() {
  return (
    <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-lg border border-zinc-200/80 bg-zinc-50/80 px-4 dark:border-zinc-800/80 dark:bg-zinc-950/70">
      <div className="flex w-full max-w-[230px] items-center justify-between">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <Webhook className="h-5 w-5 text-zinc-700 dark:text-zinc-300" />
        </div>

        <div className="relative mx-2 h-0.5 flex-1 bg-zinc-200 dark:bg-zinc-800">
          <div className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-emerald-500 transition-all duration-500 group-hover:w-full" />
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
          <Check className="h-3.5 w-3.5" />
          200
        </div>
      </div>
    </div>
  );
}

/** 6. Clean Single Binary Packaging */
export function IllustrationSingleBinary() {
  return (
    <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-lg border border-zinc-200/80 bg-zinc-50/80 px-4 dark:border-zinc-800/80 dark:bg-zinc-950/70">
      <div className="flex flex-col items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-200 bg-white shadow-xs transition-transform duration-300 group-hover:scale-105 dark:border-zinc-800 dark:bg-zinc-900">
          <MintrailLogo className="h-7 w-7" />
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            <Lock className="h-2.5 w-2.5 text-emerald-500" />
            Single Binary
          </span>
        </div>
      </div>
    </div>
  );
}
