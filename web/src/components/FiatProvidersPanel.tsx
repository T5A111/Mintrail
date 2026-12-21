import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  Loader2,
  Lock,
  Plus,
  Save,
} from 'lucide-react';
import { api, type AdminProviderDTO } from '../lib/api';
import { useI18n } from '../lib/i18n';
import {
  getFiatPanelStrings,
  isProviderRelevantForLocale,
  localizeFieldLabel,
  localizeProviderMeta,
  providerShortLabelLocalized,
  sortProvidersForLocale,
} from '../lib/fiatI18n';

export function FiatProvidersPanel({ onToast }: { onToast: (msg: string) => void }) {
  const { locale } = useI18n();
  const s = getFiatPanelStrings(locale);

  const [providers, setProviders] = useState<AdminProviderDTO[]>([]);
  const [discountPct, setDiscountPct] = useState('0');
  const [savingDiscount, setSavingDiscount] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Clean collapsible UX: only added/configured channels show in list; click "+ Add Channel" dropdown to add more.
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const [drafts, setDrafts] = useState<
    Record<string, { enabled: boolean; sandbox: boolean; values: Record<string, string> }>
  >({});

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.adminListProviders();
      setProviders(res.providers);
      setDiscountPct(res.usdc_discount_percent || '0');
      const nextDrafts: Record<
        string,
        { enabled: boolean; sandbox: boolean; values: Record<string, string> }
      > = {};
      const existing: string[] = [];
      for (const p of res.providers) {
        nextDrafts[p.id] = {
          enabled: p.enabled,
          sandbox: p.sandbox,
          values: { ...p.values },
        };
        if (p.enabled || p.configured) {
          existing.push(p.id);
        }
      }
      setDrafts(nextDrafts);
      setAddedIds(existing);
    } catch (err) {
      onToast(err instanceof Error ? err.message : s.loadErr);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [dropdownOpen]);

  const sortedAll = useMemo(() => sortProvidersForLocale(providers, locale), [providers, locale]);
  const localOptions = useMemo(
    () => sortedAll.filter((p) => isProviderRelevantForLocale(p.id, locale)),
    [sortedAll, locale]
  );
  const otherOptions = useMemo(
    () => sortedAll.filter((p) => !isProviderRelevantForLocale(p.id, locale)),
    [sortedAll, locale]
  );

  const visibleProviders = useMemo(
    () => sortedAll.filter((p) => addedIds.includes(p.id) || p.enabled || p.configured),
    [sortedAll, addedIds]
  );

  const handleAddChannel = (id: string) => {
    setAddedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setExpandedId(id);
    setDropdownOpen(false);
  };

  const saveDiscount = async () => {
    setSavingDiscount(true);
    try {
      await api.adminUpdateSettings({ usdc_discount_percent: discountPct } as never);
      onToast(s.discountSaved);
    } catch (err) {
      onToast(err instanceof Error ? err.message : s.discountErr);
    } finally {
      setSavingDiscount(false);
    }
  };

  const saveProvider = async (id: string) => {
    const d = drafts[id];
    if (!d) return;
    setSavingId(id);
    try {
      const res = await api.adminUpdateProvider(id, d);
      setProviders(res.providers);
      const updated = res.providers.find((p) => p.id === id);
      if (updated) {
        setDrafts((prev) => ({
          ...prev,
          [id]: {
            enabled: updated.enabled,
            sandbox: updated.sandbox,
            values: { ...updated.values },
          },
        }));
      }
      onToast(s.savedToast(providerShortLabelLocalized(id, locale)));
      setExpandedId(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : s.saveErr);
    } finally {
      setSavingId(null);
    }
  };

  const quickToggleEnable = async (p: AdminProviderDTO) => {
    const d = drafts[p.id] ?? { enabled: p.enabled, sandbox: p.sandbox, values: { ...p.values } };
    const next = { ...d, enabled: !d.enabled };
    setDrafts((prev) => ({ ...prev, [p.id]: next }));
    setSavingId(p.id);
    try {
      const res = await api.adminUpdateProvider(p.id, next);
      setProviders(res.providers);
      onToast(s.savedToast(providerShortLabelLocalized(p.id, locale)));
    } catch (err) {
      // Revert on failure
      setDrafts((prev) => ({ ...prev, [p.id]: d }));
      onToast(err instanceof Error ? err.message : s.saveErr);
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-xs text-zinc-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        {s.loading}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Clean Hairline USDC Discount Bar */}
      <div className="border-b border-zinc-200/70 pb-6 dark:border-zinc-800/70">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-semibold text-zinc-950 dark:text-white">
              {s.discountTitle}
            </div>
            <p className="mt-1 text-[12.5px] text-zinc-500 dark:text-zinc-400">{s.discountDesc}</p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <input
                type="number"
                min={0}
                max={99}
                step={0.5}
                value={discountPct}
                onChange={(e) => setDiscountPct(e.target.value)}
                className="w-20 rounded-full border border-zinc-200 bg-white px-3 py-1.5 pr-6 font-mono text-xs text-zinc-900 outline-none focus:border-zinc-950 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-zinc-400">
                %
              </span>
            </div>
            <button
              type="button"
              disabled={savingDiscount}
              onClick={saveDiscount}
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {savingDiscount ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {s.saveDiscount}
            </button>
          </div>
        </div>
      </div>

      {/* Channels Section Header + "+ Add Channel" Dropdown */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div>
          <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">{s.channelsTitle}</h3>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            <Lock className="h-3 w-3 text-emerald-600" />
            {s.securityNotice}
          </p>
        </div>

        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            {s.addChannel}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 z-30 mt-2 w-72 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg dark:border-zinc-800 dark:bg-zinc-950">
              <div className="max-h-80 overflow-y-auto p-1.5">
                <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  {s.groupLocal}
                </div>
                {localOptions.map((p) => {
                  const isAdded = addedIds.includes(p.id) || p.enabled || p.configured;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleAddChannel(p.id)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-zinc-100 dark:hover:bg-zinc-900"
                    >
                      <span className="font-medium text-zinc-900 dark:text-zinc-100">
                        {providerShortLabelLocalized(p.id, locale)}
                      </span>
                      {isAdded ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400">
                          <Check className="h-3 w-3" />
                          {s.addedTag}
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] text-zinc-400">{p.region}</span>
                      )}
                    </button>
                  );
                })}

                {otherOptions.length > 0 && (
                  <>
                    <div className="mt-1.5 border-t border-zinc-100 px-2.5 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:border-zinc-800">
                      {s.groupOther}
                    </div>
                    {otherOptions.map((p) => {
                      const isAdded = addedIds.includes(p.id) || p.enabled || p.configured;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleAddChannel(p.id)}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-zinc-100 dark:hover:bg-zinc-900"
                        >
                          <span className="font-medium text-zinc-700 dark:text-zinc-300">
                            {providerShortLabelLocalized(p.id, locale)}
                          </span>
                          {isAdded ? (
                            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400">
                              <Check className="h-3 w-3" />
                              {s.addedTag}
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-zinc-400">{p.region}</span>
                          )}
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Empty State or Compact Collapsible Channel List */}
      {visibleProviders.length === 0 ? (
        <div className="border-t border-zinc-200/70 py-12 text-center dark:border-zinc-800/70">
          <h4 className="text-[14px] font-semibold text-zinc-950 dark:text-white">{s.emptyTitle}</h4>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            {s.emptyDesc}
          </p>
          <button
            type="button"
            onClick={() => setDropdownOpen(true)}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-900 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:hover:border-zinc-700"
          >
            <Plus className="h-3.5 w-3.5" />
            {s.addChannel}
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleProviders.map((p) => {
            const d = drafts[p.id] ?? { enabled: p.enabled, sandbox: p.sandbox, values: {} };
            const isExpanded = expandedId === p.id;
            const shortName = providerShortLabelLocalized(p.id, locale);
            const meta = localizeProviderMeta(p.id, locale, p.name, p.description);

            return (
              <div
                key={p.id}
                className="overflow-hidden rounded-xl border border-zinc-200 bg-white transition dark:border-zinc-800 dark:bg-zinc-950"
              >
                {/* Compact 1-Row Summary Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : p.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
                      <CreditCard className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-zinc-950 dark:text-white">
                          {shortName}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            d.enabled
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                              : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400'
                          }`}
                        >
                          {d.enabled ? s.statusActive : s.statusInactive}
                        </span>
                        {d.sandbox && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                            {s.testModeBadge}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                        {meta.description}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2.5">
                    {/* Quick Enable Toggle */}
                    <button
                      type="button"
                      disabled={savingId === p.id}
                      onClick={() => quickToggleEnable(p)}
                      aria-label={s.enableChannel}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                        d.enabled ? 'bg-emerald-600' : 'bg-zinc-200 dark:bg-zinc-800'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                          d.enabled ? 'translate-x-4' : 'translate-x-1'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : p.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
                    >
                      <span>{isExpanded ? s.collapseBtn : s.editBtn}</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                      />
                    </button>
                  </div>
                </div>

                {/* Expanded Configuration Drawer */}
                {isExpanded && (
                  <div className="border-t border-zinc-100 bg-zinc-50/40 px-4 py-4 dark:border-zinc-800/80 dark:bg-zinc-900/30">
                    {/* Toggles Row */}
                    <div className="mb-3 flex flex-wrap items-center gap-5">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-900 dark:text-white">
                        <input
                          type="checkbox"
                          checked={d.enabled}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [p.id]: { ...d, enabled: e.target.checked },
                            }))
                          }
                          className="h-3.5 w-3.5 rounded border-zinc-300 accent-emerald-600"
                        />
                        {s.enableChannel}
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                        <input
                          type="checkbox"
                          checked={d.sandbox}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [p.id]: { ...d, sandbox: e.target.checked },
                            }))
                          }
                          className="h-3.5 w-3.5 rounded border-zinc-300"
                        />
                        {s.sandbox}
                      </label>
                    </div>

                    {/* Plain Notify URL Copy Row */}
                    <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-zinc-200/80 bg-white px-3 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
                      <span className="truncate font-mono text-zinc-600 dark:text-zinc-300">
                        <strong className="font-sans font-medium text-zinc-500">{s.notifyUrlLabel}:</strong>{' '}
                        {p.webhook_url}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(p.webhook_url);
                          setCopiedId(p.id);
                          setTimeout(() => setCopiedId(null), 1500);
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10px] text-zinc-600 hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      >
                        {copiedId === p.id ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedId === p.id ? s.copied : s.copy}
                      </button>
                    </div>

                    {/* Dynamic Fields */}
                    <div className="grid gap-3 sm:grid-cols-2">
                      {p.fields.map((f) => {
                        const val = d.values[f.key] ?? '';
                        const fieldLabel = localizeFieldLabel(f.key, locale, f.label);
                        const updateField = (nextVal: string) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [p.id]: {
                              ...d,
                              values: { ...d.values, [f.key]: nextVal },
                            },
                          }));
                        return (
                          <div key={f.key} className={f.multiline ? 'sm:col-span-2' : ''}>
                            <label className="mb-1 flex items-center justify-between text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                              <span>{fieldLabel}</span>
                              {f.secret && (
                                <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                                  {s.encryptedBadge}
                                </span>
                              )}
                            </label>
                            {f.options ? (
                              <select
                                value={val || f.options[0]}
                                onChange={(e) => updateField(e.target.value)}
                                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                              >
                                {f.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : f.multiline ? (
                              <textarea
                                rows={3}
                                value={val}
                                placeholder={f.placeholder || (f.secret ? s.secretPlaceholder : '')}
                                onChange={(e) => updateField(e.target.value)}
                                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-mono text-xs text-zinc-900 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                              />
                            ) : (
                              <input
                                type="text"
                                value={val}
                                placeholder={f.placeholder || (f.secret ? s.secretPlaceholder : '')}
                                onChange={(e) => updateField(e.target.value)}
                                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-mono text-xs text-zinc-900 outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        disabled={savingId === p.id}
                        onClick={() => saveProvider(p.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                      >
                        {savingId === p.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        {s.saveBtn(shortName)}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
