import { useEffect, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  CloudArrowUp,
  DownloadSimple,
  Trash,
  UploadSimple,
  WarningCircle,
} from '@phosphor-icons/react';
import { SiteConfigSchema, type SiteConfig } from '../../../shared/schema';
import { renderOgCardPngBase64 } from '../../lib/ogCanvasRenderer';
import {
  StudioAuthError,
  discardStudioDraft,
  publishStudioDraft,
  rollbackStudioRevision,
  type RevisionSummary,
} from '../../lib/studioApiClient';

export interface PublishHistoryTabProps {
  draftConfig: SiteConfig;
  publishedConfig: SiteConfig;
  hasUnpublishedChanges: boolean;
  hasPendingLocalSave?: boolean;
  revisions: readonly RevisionSummary[];
  onChangeDraftConfig: (nextOrUpdater: SiteConfig | ((prev: SiteConfig) => SiteConfig)) => void;
  onFlushDraft?: () => Promise<boolean>;
  onRefreshStudioState: () => Promise<void>;
  onAuthError?: (error: StudioAuthError) => void;
  renderOgFn?: (config: SiteConfig, surface: 'overworld' | 'work') => Promise<string | undefined>;
}

const FIELD =
  'min-h-11 w-full px-3 py-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-sm';
const BTN =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const BTN_PRIMARY =
  'min-h-11 min-w-11 px-4 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[1.5px] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const FILE_LABEL =
  `${BTN} focus-within:border-[var(--mc-torch)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--mc-torch)]`;
const LABEL = 'text-xs font-semibold text-[var(--chalk-dust)]';
const H3 = 'm-0 mc-display text-xl text-[var(--chalk-white)]';

function countEnabledItems(config: SiteConfig): number {
  return config.sections.reduce(
    (sum, section) => sum + (section.enabled ? section.items.filter((item) => item.enabled).length : 0),
    0,
  );
}

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function formatTimestamp(iso: string): string {
  return iso.replace('T', ' ').slice(0, 16);
}

export function PublishHistoryTab({
  draftConfig,
  publishedConfig,
  hasUnpublishedChanges,
  hasPendingLocalSave = false,
  revisions,
  onChangeDraftConfig,
  onFlushDraft,
  onRefreshStudioState,
  onAuthError,
  renderOgFn = renderOgCardPngBase64,
}: PublishHistoryTabProps) {
  const effectiveHasUnpublished = hasUnpublishedChanges || hasPendingLocalSave;
  const [summary, setSummary] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const [rollingBackId, setRollingBackId] = useState<string | null>(null);
  const [jsonPaste, setJsonPaste] = useState('');
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);

  const importErrorRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const focusImportErrors = (issues: string[]) => {
    setActionStatus(null);
    setImportErrors(issues);
    window.setTimeout(() => importErrorRef.current?.focus(), 0);
  };

  const draftProfile = `${draftConfig.profile.displayName} (@${draftConfig.profile.handle.replace(/^@+/, '')}) · ${draftConfig.profile.headerStyle}`;
  const liveProfile = `${publishedConfig.profile.displayName} (@${publishedConfig.profile.handle.replace(/^@+/, '')}) · ${publishedConfig.profile.headerStyle}`;
  const draftEnabledCount = countEnabledItems(draftConfig);
  const liveEnabledCount = countEnabledItems(publishedConfig);
  const diffRows = [
    { label: 'Profile', draft: draftProfile, live: liveProfile, changed: draftProfile !== liveProfile },
    { label: 'Sections', draft: String(draftConfig.sections.length), live: String(publishedConfig.sections.length), changed: draftConfig.sections.length !== publishedConfig.sections.length },
    { label: 'Enabled Items', draft: String(draftEnabledCount), live: String(liveEnabledCount), changed: draftEnabledCount !== liveEnabledCount },
    { label: 'Work Overrides', draft: sameJson(draftConfig.workOverrides, publishedConfig.workOverrides) ? 'Unchanged' : 'Changed', live: 'Baseline', changed: !sameJson(draftConfig.workOverrides, publishedConfig.workOverrides) },
    { label: 'Theme', draft: sameJson(draftConfig.theme, publishedConfig.theme) ? 'Unchanged' : 'Changed', live: 'Baseline', changed: !sameJson(draftConfig.theme, publishedConfig.theme) },
    { label: 'Locales', draft: draftConfig.enabledLocales.join(', '), live: publishedConfig.enabledLocales.join(', '), changed: !sameJson(draftConfig.enabledLocales, publishedConfig.enabledLocales) },
    { label: 'Live Widgets', draft: sameJson(draftConfig.liveWidgets, publishedConfig.liveWidgets) ? 'Unchanged' : 'Changed', live: 'Baseline', changed: !sameJson(draftConfig.liveWidgets, publishedConfig.liveWidgets) },
  ];

  const handlePublishLive = async () => {
    setActionError(null); setIsPublishing(true);
    try {
      if (onFlushDraft) {
        setActionStatus('Saving pending draft edits before publishing…');
        const flushed = await onFlushDraft();
        if (!mountedRef.current) return;
        if (!flushed) {
          setActionStatus(null);
          setActionError('Unable to save latest draft edits before publishing. Fix the save error and retry.');
          return;
        }
      }
      setActionStatus('Baking 1200×630 OG cards and publishing…');
      const [ogOverworldPngBase64, ogWorkPngBase64] = await Promise.all([renderOgFn(draftConfig, 'overworld'), renderOgFn(draftConfig, 'work')]);
      const result = await publishStudioDraft({ summary: summary.trim() || undefined, ogOverworldPngBase64, ogWorkPngBase64 });
      await onRefreshStudioState();
      if (!mountedRef.current) return;
      setSummary(''); setConfirmDiscard(false); setActionStatus(`Published live revision ${result.revisionId}.`);
    } catch (error: unknown) {
      if (!mountedRef.current) return;
      if (error instanceof StudioAuthError) { onAuthError?.(error); return; }
      setActionStatus(null); setActionError(error instanceof Error ? error.message : 'Failed to publish draft.');
    } finally {
      if (mountedRef.current) setIsPublishing(false);
    }
  };

  const handleConfirmDiscard = async () => {
    setActionError(null); setIsDiscarding(true);
    try {
      await discardStudioDraft();
      await onRefreshStudioState();
      if (!mountedRef.current) return;
      setConfirmDiscard(false); setActionStatus('Draft discarded and reset to published config.');
    } catch (error: unknown) {
      if (!mountedRef.current) return;
      if (error instanceof StudioAuthError) { onAuthError?.(error); return; }
      setActionError(error instanceof Error ? error.message : 'Failed to discard draft.');
    } finally {
      if (mountedRef.current) setIsDiscarding(false);
    }
  };

  const handleRollback = async (revision: RevisionSummary) => {
    setActionError(null); setRollingBackId(revision.id);
    try {
      await rollbackStudioRevision(revision.id);
      await onRefreshStudioState();
      if (!mountedRef.current) return;
      setActionStatus(`Rolled back to revision "${revision.summary ?? revision.id}".`);
    } catch (error: unknown) {
      if (!mountedRef.current) return;
      if (error instanceof StudioAuthError) { onAuthError?.(error); return; }
      setActionError(error instanceof Error ? error.message : 'Failed to roll back revision.');
    } finally {
      if (mountedRef.current) setRollingBackId(null);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draftConfig, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'howdidwegethere-config.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setActionStatus('Exported howdidwegethere-config.json.');
  };

  const isBusy = isPublishing || isDiscarding || rollingBackId !== null;

  const importJsonText = (raw: string) => {
    if (isBusy) return;
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch (error: unknown) {
      focusImportErrors([
        error instanceof Error ? `Invalid JSON syntax: ${error.message}` : 'Invalid JSON syntax.',
      ]);
      return;
    }

    const result = SiteConfigSchema.safeParse(parsedJson);
    if (!result.success) {
      const formatted = result.error.issues.map((issue) => {
        const path = issue.path.length > 0 ? issue.path.join('.') : 'root';
        return `${path}: ${issue.message}`;
      });
      focusImportErrors(formatted);
      return;
    }

    setImportErrors([]);
    onChangeDraftConfig(result.data);
    setActionStatus('Imported backup JSON into draft. Review diff and Publish Live when ready.');
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file || isBusy) return;
    try {
      const text = await file.text();
      if (!mountedRef.current) return;
      importJsonText(text);
    } catch {
      if (mountedRef.current) focusImportErrors(['Unable to read the selected JSON file.']);
    }
  };

  const latestRevisions = revisions.slice(0, 20);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3 pb-5 border-b border-[var(--chalk-line)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={H3}>Draft vs Published Diff</h3>
          <span className={`mc-mono text-xs px-2.5 py-1 rounded-[var(--radius-voxel)] border ${effectiveHasUnpublished ? 'border-[var(--mc-torch)] text-[var(--mc-torch)]' : 'border-[var(--mc-emerald)] text-[var(--mc-emerald)]'}`}>
            {effectiveHasUnpublished ? 'Unpublished changes' : 'Up to date'}
          </span>
        </div>

        <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
          {diffRows.map((row) => (
            <li key={row.label} className={`p-2.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border text-xs flex flex-wrap items-center justify-between gap-2 ${row.changed ? 'border-[var(--mc-torch)]' : 'border-[var(--chalk-line)]'}`}>
              <span className="font-semibold text-[var(--chalk-white)]">{row.label}</span>
              <span className="mc-mono mc-tabular text-[var(--chalk-dust)]">
                {row.changed ? `${row.live} → ${row.draft}` : row.draft}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3 pb-5 border-b border-[var(--chalk-line)]">
        <h3 className={H3}>Publish & Discard</h3>
        {actionStatus && <p role="status" className="m-0 text-xs text-[var(--mc-emerald)]">{actionStatus}</p>}
        {actionError && (
          <div role="alert" className="p-3 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] border-[1.5px] border-[var(--mc-redstone)] text-xs text-[var(--mc-redstone)] flex items-center gap-2">
            <WarningCircle className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>{actionError}</span>
          </div>
        )}

        <div className="flex flex-col gap-1">
          <label htmlFor="publish-summary" className={LABEL}>Release Summary (optional)</label>
          <input id="publish-summary" type="text" placeholder="e.g. Updated project showcase & OG cards" value={summary} onChange={(e) => setSummary(e.target.value)} className={FIELD} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={isPublishing || isDiscarding} onClick={() => void handlePublishLive()} className={BTN_PRIMARY}>
            <CloudArrowUp className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>{isPublishing ? 'Publishing…' : 'Publish Live'}</span>
          </button>

          {!confirmDiscard ? (
            <button type="button" disabled={!effectiveHasUnpublished || isPublishing || isDiscarding} onClick={() => setConfirmDiscard(true)} className={BTN}>
              <Trash className="w-4 h-4 shrink-0 text-[var(--mc-redstone)]" aria-hidden={true} />
              <span>Discard Draft</span>
            </button>
          ) : (
            <div className="inline-flex flex-wrap items-center gap-1.5">
              <button type="button" disabled={isDiscarding} onClick={() => void handleConfirmDiscard()} className={`${BTN} border-[var(--mc-redstone)] text-[var(--mc-redstone)]`}>
                <span>{isDiscarding ? 'Discarding…' : 'Confirm Discard'}</span>
              </button>
              <button type="button" disabled={isDiscarding} onClick={() => setConfirmDiscard(false)} className={BTN}>Cancel</button>
            </div>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3 pb-5 border-b border-[var(--chalk-line)]">
        <h3 className={H3}>JSON Backup Export & Import</h3>

        {importErrors.length > 0 && (
          <div
            ref={importErrorRef}
            role="alert"
            tabIndex={-1}
            className="p-3 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] border-[1.5px] border-[var(--mc-redstone)] text-xs text-[var(--mc-redstone)] flex flex-col gap-1.5 focus-visible:outline-2 focus-visible:outline-[var(--mc-torch)]"
          >
            <strong className="flex items-center gap-1.5">
              <WarningCircle className="w-4 h-4 shrink-0" aria-hidden={true} />
              <span>Backup JSON validation failed ({importErrors.length} {importErrors.length === 1 ? 'issue' : 'issues'})</span>
            </strong>
            <ul className="m-0 pl-5 flex flex-col gap-0.5 mc-mono">
              {importErrors.map((msg, idx) => <li key={`${idx}-${msg}`}>{msg}</li>)}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleExportJson} className={BTN}>
            <DownloadSimple className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>Export JSON</span>
          </button>
          <label
            htmlFor="import-json-file"
            aria-disabled={isBusy}
            className={`${FILE_LABEL} ${isBusy ? 'opacity-60 pointer-events-none' : ''}`}
          >
            <UploadSimple className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>Import JSON File</span>
            <input
              id="import-json-file"
              type="file"
              accept="application/json,.json"
              disabled={isBusy}
              className="sr-only"
              onChange={(e) => {
                void handleImportFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="paste-backup-json" className={LABEL}>Paste Backup JSON</label>
          <textarea id="paste-backup-json" rows={4} value={jsonPaste} onChange={(e) => setJsonPaste(e.target.value)} className={`${FIELD} mc-mono text-xs`} />
          <button type="button" disabled={isBusy} onClick={() => importJsonText(jsonPaste)} className={`${BTN} self-start`}>
            Validate & Import JSON
          </button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className={H3}>Revision History (Latest 20)</h3>
        {latestRevisions.length === 0 ? (
          <p className="m-0 p-3 text-xs text-[var(--chalk-faint)] border border-dashed border-[var(--chalk-line)] rounded-[var(--radius-voxel)]">
            No published revisions yet.
          </p>
        ) : (
          <ul className="m-0 p-0 list-none flex flex-col gap-2">
            {latestRevisions.map((rev) => (
              <li key={rev.id} className="p-3 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)] flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="m-0 text-sm font-semibold text-[var(--chalk-white)] truncate">{rev.summary ?? 'Untitled release'}</p>
                  <p className="m-0 mc-mono mc-tabular text-xs text-[var(--chalk-faint)] truncate">
                    {formatTimestamp(rev.publishedAt)} · {rev.id}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={rollingBackId !== null || isPublishing}
                  aria-label={`Rollback to ${rev.summary ?? rev.id}`}
                  onClick={() => void handleRollback(rev)}
                  className={BTN}
                >
                  <ArrowCounterClockwise className="w-4 h-4 shrink-0" aria-hidden={true} />
                  <span>{rollingBackId === rev.id ? 'Rolling back…' : 'Rollback'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
