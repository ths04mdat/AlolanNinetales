import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowsClockwise, Check, Copy, LinkSimple, PencilSimple, Trash, WarningCircle } from '@phosphor-icons/react';
import { sanitizeExternalUrl, sanitizeSlug } from '../../../shared/sanitize';
import { copyToClipboard } from '../../lib/clipboard';
import {
  StudioAuthError,
  deleteStudioShortlink,
  fetchStudioAnalytics,
  upsertStudioShortlink,
  type AnalyticsRangeDays,
  type AnalyticsSummary,
  type ShortlinkRecord,
} from '../../lib/studioApiClient';
import { DailyTrafficChart, RankedBreakdownBars } from './AnalyticsCharts';

export interface ShortlinksAnalyticsTabProps {
  shortlinks: readonly ShortlinkRecord[];
  onShortlinksChange: (
    updater: ShortlinkRecord[] | ((prev: ShortlinkRecord[]) => ShortlinkRecord[]),
  ) => void;
  onAuthError?: (error: StudioAuthError) => void;
}

const SHORTLINK_ORIGIN = 'https://ths04.id.vn';
const ANALYTICS_RANGES: readonly AnalyticsRangeDays[] = [7, 30, 90];

const FIELD =
  'min-h-11 w-full px-3 py-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-sm';
const BTN =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const BTN_PRIMARY =
  'min-h-11 min-w-11 px-4 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[1.5px] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const LABEL = 'text-xs font-semibold text-[var(--chalk-dust)]';
const H3 = 'm-0 mc-display text-xl text-[var(--chalk-white)]';
const toggleCls = (active: boolean) =>
  `min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer ${
    active
      ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)]'
      : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)] hover:border-[var(--chalk-border)]'
  }`;

export function ShortlinksAnalyticsTab({
  shortlinks,
  onShortlinksChange,
  onAuthError,
}: ShortlinksAnalyticsTabProps) {
  const [slugInput, setSlugInput] = useState('');
  const [targetUrlInput, setTargetUrlInput] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [enabledInput, setEnabledInput] = useState(true);
  const [editingLinkItemId, setEditingLinkItemId] = useState<string | null>(null);
  const [editingOriginalSlug, setEditingOriginalSlug] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [formStatus, setFormStatus] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [rangeDays, setRangeDays] = useState<AnalyticsRangeDays>(30);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [analyticsRetryNonce, setAnalyticsRetryNonce] = useState(0);
  const formErrorRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const showFormError = useCallback((message: string) => {
    setFormStatus(null);
    setFormError(message);
    window.setTimeout(() => formErrorRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setAnalytics(null);
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    void fetchStudioAnalytics(rangeDays, controller.signal)
      .then((summary) => {
        if (!cancelled) { setAnalytics(summary); setAnalyticsLoading(false); }
      })
      .catch((error: unknown) => {
        if (cancelled || controller.signal.aborted) return;
        if (error instanceof StudioAuthError) { onAuthError?.(error); return; }
        setAnalytics(null);
        setAnalyticsError(error instanceof Error ? error.message : 'Unable to load analytics.');
        setAnalyticsLoading(false);
      });
    return () => { cancelled = true; controller.abort(); };
  }, [rangeDays, analyticsRetryNonce, onAuthError]);

  const resetForm = () => {
    setSlugInput('');
    setTargetUrlInput('');
    setLabelInput('');
    setEnabledInput(true);
    setEditingLinkItemId(null);
    setEditingOriginalSlug(null);
  };

  const handleSaveShortlink = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const slugResult = sanitizeSlug(slugInput);
    if (!slugResult.ok) { showFormError(slugResult.reason); return; }
    const safeTargetUrl = sanitizeExternalUrl(targetUrlInput);
    if (!safeTargetUrl) { showFormError('Enter a valid http, https, mailto, or tel target URL.'); return; }
    const cleanLabel = labelInput.trim();
    if (!cleanLabel) { showFormError('Enter a descriptive label for this shortlink.'); return; }

    setFormError(null); setFormStatus(null); setIsSaving(true);
    try {
      const saved = await upsertStudioShortlink(slugResult.slug, {
        targetUrl: safeTargetUrl, label: cleanLabel, linkItemId: editingLinkItemId, enabled: enabledInput,
      });
      if (!mountedRef.current) return;
      onShortlinksChange((prev) => [saved.shortlink, ...prev.filter((item) => item.slug !== saved.shortlink.slug)]);
      resetForm();
      setFormStatus(`Saved shortlink ${SHORTLINK_ORIGIN}/${saved.shortlink.slug}.`);
    } catch (error: unknown) {
      if (!mountedRef.current) return;
      if (error instanceof StudioAuthError) { onAuthError?.(error); return; }
      showFormError(error instanceof Error ? error.message : 'Failed to save shortlink.');
    } finally {
      if (mountedRef.current) setIsSaving(false);
    }
  };

  const handleToggleEnabled = async (item: ShortlinkRecord) => {
    setFormError(null); setBusySlug(item.slug);
    try {
      const saved = await upsertStudioShortlink(item.slug, {
        targetUrl: item.targetUrl, label: item.label, linkItemId: item.linkItemId, enabled: !item.enabled,
      });
      if (!mountedRef.current) return;
      onShortlinksChange((prev) => prev.map((row) => (row.slug === saved.shortlink.slug ? saved.shortlink : row)));
      setFormStatus(`${SHORTLINK_ORIGIN}/${saved.shortlink.slug} ${saved.shortlink.enabled ? 'enabled' : 'disabled'}.`);
    } catch (error: unknown) {
      if (!mountedRef.current) return;
      if (error instanceof StudioAuthError) { onAuthError?.(error); return; }
      showFormError(error instanceof Error ? error.message : 'Failed to update shortlink.');
    } finally {
      if (mountedRef.current) setBusySlug(null);
    }
  };

  const handleDelete = async (slug: string) => {
    setFormError(null); setBusySlug(slug);
    try {
      await deleteStudioShortlink(slug);
      if (!mountedRef.current) return;
      onShortlinksChange((prev) => prev.filter((row) => row.slug !== slug));
      if (editingOriginalSlug === slug) resetForm();
      setFormStatus(`Deleted shortlink /${slug}.`);
    } catch (error: unknown) {
      if (!mountedRef.current) return;
      if (error instanceof StudioAuthError) { onAuthError?.(error); return; }
      showFormError(error instanceof Error ? error.message : 'Failed to delete shortlink.');
    } finally {
      if (mountedRef.current) setBusySlug(null);
    }
  };

  const handleCopy = async (slug: string) => {
    const fullUrl = `${SHORTLINK_ORIGIN}/${slug}`;
    const ok = await copyToClipboard(fullUrl);
    if (!mountedRef.current) return;
    if (!ok) {
      showFormError(`Clipboard unavailable. Copy manually: ${fullUrl}`);
      return;
    }
    setFormError(null);
    setCopiedSlug(slug);
    window.setTimeout(() => {
      if (mountedRef.current) setCopiedSlug((curr) => (curr === slug ? null : curr));
    }, 1500);
  };

  const handleEdit = (item: ShortlinkRecord) => {
    setSlugInput(item.slug);
    setTargetUrlInput(item.targetUrl);
    setLabelInput(item.label);
    setEnabledInput(item.enabled);
    setEditingLinkItemId(item.linkItemId);
    setEditingOriginalSlug(item.slug);
    setFormError(null);
    setFormStatus(`Editing /${item.slug}`);
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 pb-5 border-b border-[var(--chalk-line)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={H3}>Branded Shortlinks</h3>
          <span className="mc-mono text-xs text-[var(--chalk-faint)]">{SHORTLINK_ORIGIN}/:slug</span>
        </div>

        {formError && (
          <div
            ref={formErrorRef}
            role="alert"
            tabIndex={-1}
            className="p-3 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] border-[1.5px] border-[var(--mc-redstone)] text-xs text-[var(--mc-redstone)] flex items-start gap-2 focus-visible:outline-2 focus-visible:outline-[var(--mc-torch)]"
          >
            <WarningCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden={true} />
            <span>{formError}</span>
          </div>
        )}
        {formStatus && <p role="status" className="m-0 text-xs text-[var(--mc-emerald)]">{formStatus}</p>}

        <form onSubmit={(event) => void handleSaveShortlink(event)} noValidate className="p-3.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)] flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="shortlink-slug" className={LABEL}>Slug</label>
              <input id="shortlink-slug" type="text" placeholder="e.g. gh" value={slugInput} onChange={(e) => setSlugInput(e.target.value)} className={`${FIELD} mc-mono`} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="shortlink-label" className={LABEL}>Label</label>
              <input id="shortlink-label" type="text" placeholder="GitHub Profile" value={labelInput} onChange={(e) => setLabelInput(e.target.value)} className={FIELD} />
            </div>
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="shortlink-target-url" className={LABEL}>Target URL</label>
              <input id="shortlink-target-url" type="url" placeholder="https://github.com/ths04mdat" value={targetUrlInput} onChange={(e) => setTargetUrlInput(e.target.value)} className={FIELD} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={enabledInput} onClick={() => setEnabledInput((v) => !v)} className={toggleCls(enabledInput)}>
              {enabledInput ? 'Enabled' : 'Disabled'}
            </button>
            <button type="submit" disabled={isSaving} className={BTN_PRIMARY}>
              <LinkSimple className="w-4 h-4 shrink-0" aria-hidden={true} />
              <span>{isSaving ? 'Saving…' : 'Save Shortlink'}</span>
            </button>
            {editingOriginalSlug && (
              <button type="button" onClick={resetForm} className={BTN}>Cancel Edit</button>
            )}
          </div>
        </form>

        <div className="flex flex-col gap-2">
          {shortlinks.length === 0 ? (
            <p className="m-0 p-3 text-xs text-[var(--chalk-faint)] border border-dashed border-[var(--chalk-line)] rounded-[var(--radius-voxel)]">
              No shortlinks configured yet.
            </p>
          ) : (
            shortlinks.map((item) => {
              const fullUrl = `${SHORTLINK_ORIGIN}/${item.slug}`;
              const isBusy = busySlug === item.slug;
              return (
                <article key={item.slug} className="p-3 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)] flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mc-mono text-sm font-semibold text-[var(--mc-torch)] break-all">{fullUrl}</span>
                      <span className={`mc-mono text-xs px-2 py-0.5 rounded-[var(--radius-voxel)] border ${item.enabled ? 'border-[var(--mc-emerald)] text-[var(--mc-emerald)]' : 'border-[var(--chalk-border)] text-[var(--chalk-faint)]'}`}>
                        {item.enabled ? 'Active' : 'Disabled'}
                      </span>
                    </div>
                    <p className="m-0 text-xs text-[var(--chalk-white)] truncate">{item.label}</p>
                    <p className="m-0 mc-mono text-xs text-[var(--chalk-faint)] truncate">{item.targetUrl}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button type="button" aria-label={`Copy URL for ${item.slug}`} onClick={() => void handleCopy(item.slug)} className={BTN}>
                      {copiedSlug === item.slug ? <Check className="w-4 h-4 text-[var(--mc-emerald)]" aria-hidden={true} /> : <Copy className="w-4 h-4" aria-hidden={true} />}
                      <span>{copiedSlug === item.slug ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button type="button" disabled={isBusy} aria-label={`Toggle ${item.slug} enabled`} aria-pressed={item.enabled} onClick={() => void handleToggleEnabled(item)} className={BTN}>
                      <span>{item.enabled ? 'Disable' : 'Enable'}</span>
                    </button>
                    <button type="button" aria-label={`Edit shortlink ${item.slug}`} onClick={() => handleEdit(item)} className={BTN}>
                      <PencilSimple className="w-4 h-4" aria-hidden={true} />
                      <span>Edit</span>
                    </button>
                    <button type="button" disabled={isBusy} aria-label={`Delete shortlink ${item.slug}`} onClick={() => void handleDelete(item.slug)} className={BTN}>
                      <Trash className="w-4 h-4 text-[var(--mc-redstone)]" aria-hidden={true} />
                      <span>Delete</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={H3}>Privacy-First Analytics</h3>
          <div role="group" aria-label="Analytics date range" className="inline-flex items-center gap-1.5">
            {ANALYTICS_RANGES.map((days) => (
              <button key={days} type="button" aria-pressed={rangeDays === days} onClick={() => setRangeDays(days)} className={toggleCls(rangeDays === days)}>
                {days}d
              </button>
            ))}
          </div>
        </div>

        {analyticsLoading && (
          <p role="status" className="m-0 text-xs text-[var(--chalk-dust)] inline-flex items-center gap-1.5">
            <ArrowsClockwise className="w-4 h-4 shrink-0 text-[var(--mc-torch)]" aria-hidden={true} />
            <span>Loading {rangeDays}d analytics…</span>
          </p>
        )}

        {analyticsError && (
          <div role="alert" className="p-3 rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--mc-redstone)] bg-[var(--chalk-board)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--mc-redstone)]">
            <span>{analyticsError}</span>
            <button type="button" onClick={() => setAnalyticsRetryNonce((n) => n + 1)} className={BTN}>Retry</button>
          </div>
        )}

        {analytics && !analyticsLoading && analytics.rangeDays === rangeDays && (
          <>
            <div data-testid="analytics-kpi-grid" className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {[
                { label: 'Total Views', value: String(analytics.totalViews), accent: 'text-[var(--mc-torch)]' },
                { label: 'Link Clicks', value: String(analytics.totalClicks), accent: 'text-[var(--mc-emerald)]' },
                { label: 'CTR', value: `${(analytics.ctr * 100).toFixed(1)}%`, accent: 'text-[var(--chalk-white)]' },
                { label: 'Shortlink Hits', value: String(analytics.shortlinkHits), accent: 'text-[var(--mc-diamond)]' },
                { label: 'Vault Views', value: String(analytics.vaultViews), accent: 'text-[var(--mc-portal)]' },
              ].map((kpi) => (
                <div key={kpi.label} className="p-3 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)]">
                  <p className="m-0 text-xs text-[var(--chalk-faint)]">{kpi.label}</p>
                  <p className={`m-0 mt-1 mc-mono mc-tabular text-xl font-semibold ${kpi.accent}`}>{kpi.value}</p>
                </div>
              ))}
            </div>

            <DailyTrafficChart points={analytics.dailySeries} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <RankedBreakdownBars title="Surfaces" items={analytics.bySurface} accentVar="var(--mc-torch)" />
              <RankedBreakdownBars title="Top Links" items={analytics.topLinks} accentVar="var(--mc-emerald)" />
              <RankedBreakdownBars title="Top Referrers" items={analytics.topReferrers} accentVar="var(--mc-diamond)" />
              <RankedBreakdownBars title="Devices" items={analytics.byDevice} accentVar="var(--mc-grass)" />
              <RankedBreakdownBars title="Countries" items={analytics.byCountry} accentVar="var(--mc-portal)" />
            </div>
          </>
        )}
      </section>
    </div>
  );
}
