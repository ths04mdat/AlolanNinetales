import { useCallback, useEffect, useRef, useState, type ComponentType, type KeyboardEvent } from 'react';
import {
  ArrowClockwise,
  ArrowLeft,
  ArrowsClockwise,
  Briefcase,
  ChartBar,
  CheckCircle,
  CloudArrowUp,
  Eye,
  LinkSimple,
  LockKey,
  Palette,
  PencilSimple,
  WarningCircle,
} from '@phosphor-icons/react';
import type { SiteConfig } from '../../../shared/schema';
import {
  StudioAuthError,
  fetchStudioState,
  saveStudioDraft,
  type RevisionSummary,
  type ShortlinkRecord,
  type StudioStateResponse,
  type SyncedAvatarRow,
  type VaultDocumentMeta,
} from '../../lib/studioApiClient';
import { mergeSyncedAvatarRow } from '../../lib/studioAvatarHelpers';
import { AppearanceTab } from './AppearanceTab';
import { LinksTab } from './LinksTab';
import { PublishHistoryTab } from './PublishHistoryTab';
import { ShortlinksAnalyticsTab } from './ShortlinksAnalyticsTab';
import { StudioPreviewPane } from './StudioPreviewPane';
import { SyncAndWidgetsTab } from './SyncAndWidgetsTab';
import { WorkAndVaultTab } from './WorkAndVaultTab';

export type StudioTabId = 'links' | 'appearance' | 'work-vault' | 'shortlinks-analytics' | 'sync-widgets' | 'publish';

export type StudioSaveStatus = 'idle' | 'saving' | 'saved' | 'error';
type StudioLoadState = 'loading' | 'ready' | 'auth-error' | 'error';
type MobilePane = 'editor' | 'preview';

interface StudioMeta {
  draftEtag: string;
  publishedEtag: string;
  hasUnpublishedChanges: boolean;
  revisions: RevisionSummary[];
  shortlinks: ShortlinkRecord[];
  syncedAvatars: SyncedAvatarRow[];
  vaultDocs: VaultDocumentMeta[];
}

interface TabDefinition {
  id: StudioTabId;
  label: string;
  heading: string;
  description: string;
  Icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const DRAFT_SAVE_DEBOUNCE_MS = 600;
const STUDIO_TABS: ReadonlyArray<TabDefinition> = [
  { id: 'links', label: 'Links', heading: 'Links & Profile', description: 'Edit profile identity, organize biome sections, reorder cards, schedule windows, and add content templates.', Icon: LinkSimple },
  { id: 'appearance', label: 'Appearance', heading: 'Appearance & Themes', description: 'Configure identity, header style, voxel avatar shape, chalk atmosphere, hotbar socials, status effects, and locales.', Icon: Palette },
  { id: 'work-vault', label: 'Work & Vault', heading: 'Work Surface & PDF Vault', description: 'Customize recruiter /work overrides and bake client-side redacted WebP vault documents.', Icon: Briefcase },
  { id: 'shortlinks-analytics', label: 'Shortlinks & Analytics', heading: 'Shortlinks & Analytics', description: 'Manage edge ths04.id.vn/:slug shortlinks and inspect 7/30/90-day privacy-safe traffic trends.', Icon: ChartBar },
  { id: 'sync-widgets', label: 'Sync & Widgets', heading: 'Avatar Sync & Live Widgets', description: 'Sync connected account avatars into R2 and configure Spotify and GitHub live widgets.', Icon: ArrowsClockwise },
  { id: 'publish', label: 'Publish', heading: 'Publish & Revisions', description: 'Review draft diffs, bake 1200x630 OG PNG cards, publish live, export JSON, or roll back.', Icon: CloudArrowUp },
];

const BTN_PRIMARY =
  'min-h-11 min-w-11 px-4 inline-flex items-center justify-center gap-2 rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[1.5px] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)] text-sm font-semibold cursor-pointer';
const BTN_SECONDARY =
  'min-h-11 min-w-11 px-4 inline-flex items-center justify-center gap-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--chalk-border)] text-sm font-semibold cursor-pointer';

export default function StudioApp() {
  const [loadState, setLoadState] = useState<StudioLoadState>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [draftConfig, setDraftConfig] = useState<SiteConfig | null>(null);
  const [publishedConfig, setPublishedConfig] = useState<SiteConfig | null>(null);
  const [meta, setMeta] = useState<StudioMeta | null>(null);
  const [saveStatus, setSaveStatus] = useState<StudioSaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTabId>('links');
  const [mobilePane, setMobilePane] = useState<MobilePane>('editor');

  const draftRef = useRef<SiteConfig | null>(null);
  const publishedEtagRef = useRef('');
  const saveTimerRef = useRef<number | null>(null);
  const saveAbortRef = useRef<AbortController | null>(null);
  const saveSeqRef = useRef(0);
  const persistedSeqRef = useRef(0);
  const inFlightSaveRef = useRef<{ seq: number; promise: Promise<boolean> } | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const applyStudioState = useCallback((state: StudioStateResponse) => {
    draftRef.current = state.draft;
    publishedEtagRef.current = state.publishedEtag;
    persistedSeqRef.current = saveSeqRef.current;
    setDraftConfig(state.draft);
    setPublishedConfig(state.published);
    setMeta({
      draftEtag: state.draftEtag, publishedEtag: state.publishedEtag, hasUnpublishedChanges: state.hasUnpublishedChanges,
      revisions: state.revisions, shortlinks: state.shortlinks, syncedAvatars: state.syncedAvatars, vaultDocs: state.vaultDocs,
    });
    setSaveStatus('idle');
    setSaveError(null);
    setLoadState('ready');
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setLoadState('loading');
    setLoadError(null);

    void fetchStudioState(controller.signal)
      .then((state) => {
        if (!cancelled) applyStudioState(state);
      })
      .catch((error: unknown) => {
        if (cancelled || controller.signal.aborted) return;
        setLoadError(error instanceof Error ? error.message : 'Unable to load Studio state');
        setLoadState(error instanceof StudioAuthError ? 'auth-error' : 'error');
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [retryNonce, applyStudioState]);

  const handleRefreshStudioState = useCallback(async () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    saveAbortRef.current?.abort();
    inFlightSaveRef.current = null;
    saveSeqRef.current += 1;
    const state = await fetchStudioState();
    applyStudioState(state);
  }, [applyStudioState]);

  const handleAuthError = useCallback((error: StudioAuthError) => {
    setLoadError(error.message);
    setLoadState('auth-error');
  }, []);

  useEffect(() => () => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveAbortRef.current?.abort();
  }, []);

  const dispatchDraftSave = useCallback((config: SiteConfig, seq: number): Promise<boolean> => {
    const controller = new AbortController();
    saveAbortRef.current = controller;
    const promise = saveStudioDraft(config, controller.signal)
      .then((saved) => {
        if (seq !== saveSeqRef.current || controller.signal.aborted) return false;
        persistedSeqRef.current = seq;
        setMeta((prev) => (prev ? { ...prev, draftEtag: saved.etag, hasUnpublishedChanges: saved.etag !== publishedEtagRef.current } : prev));
        setSaveStatus('saved');
        setSaveError(null);
        return true;
      })
      .catch((error: unknown) => {
        if (seq !== saveSeqRef.current || controller.signal.aborted) return false;
        if (error instanceof StudioAuthError) { setLoadError(error.message); setLoadState('auth-error'); return false; }
        setSaveStatus('error');
        setSaveError(error instanceof Error ? error.message : 'Failed to save draft');
        return false;
      })
      .finally(() => { if (inFlightSaveRef.current?.seq === seq) inFlightSaveRef.current = null; });
    inFlightSaveRef.current = { seq, promise };
    return promise;
  }, []);

  const handleDraftChange = useCallback(
    (nextOrUpdater: SiteConfig | ((prev: SiteConfig) => SiteConfig)) => {
      const current = draftRef.current;
      if (!current) return;
      const nextConfig = typeof nextOrUpdater === 'function' ? nextOrUpdater(current) : nextOrUpdater;
      draftRef.current = nextConfig;
      setDraftConfig(nextConfig);
      const seq = saveSeqRef.current + 1;
      saveSeqRef.current = seq;
      setSaveStatus('saving');
      setSaveError(null);
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      saveAbortRef.current?.abort();
      saveTimerRef.current = window.setTimeout(() => { saveTimerRef.current = null; void dispatchDraftSave(nextConfig, seq); }, DRAFT_SAVE_DEBOUNCE_MS);
    },
    [dispatchDraftSave],
  );

  const flushPendingDraftSave = useCallback(async (): Promise<boolean> => {
    const current = draftRef.current;
    if (!current) return false;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      return dispatchDraftSave(current, saveSeqRef.current);
    }
    if (inFlightSaveRef.current && inFlightSaveRef.current.seq === saveSeqRef.current) return inFlightSaveRef.current.promise;
    if (saveSeqRef.current > persistedSeqRef.current) {
      const seq = saveSeqRef.current + 1;
      saveSeqRef.current = seq;
      setSaveStatus('saving');
      setSaveError(null);
      return dispatchDraftSave(current, seq);
    }
    return true;
  }, [dispatchDraftSave]);

  const handleVaultDocsChange = useCallback(
    (updater: VaultDocumentMeta[] | ((prev: VaultDocumentMeta[]) => VaultDocumentMeta[])) =>
      setMeta((prev) => (prev ? { ...prev, vaultDocs: typeof updater === 'function' ? updater(prev.vaultDocs) : updater } : prev)),
    [],
  );
  const handleShortlinksChange = useCallback(
    (updater: ShortlinkRecord[] | ((prev: ShortlinkRecord[]) => ShortlinkRecord[])) =>
      setMeta((prev) => (prev ? { ...prev, shortlinks: typeof updater === 'function' ? updater(prev.shortlinks) : updater } : prev)),
    [],
  );
  const handleSyncedAvatarsChange = useCallback(
    (updater: SyncedAvatarRow[] | ((prev: SyncedAvatarRow[]) => SyncedAvatarRow[])) =>
      setMeta((prev) => (prev ? { ...prev, syncedAvatars: typeof updater === 'function' ? updater(prev.syncedAvatars) : updater } : prev)),
    [],
  );
  const handleUpsertSyncedAvatar = useCallback((row: SyncedAvatarRow) => handleSyncedAvatarsChange((prev) => mergeSyncedAvatarRow(prev, row)), [handleSyncedAvatarsChange]);

  const handleTabKeyDown = useCallback((event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const keyMap: Record<string, number> = {
      ArrowRight: (index + 1) % STUDIO_TABS.length,
      ArrowLeft: (index - 1 + STUDIO_TABS.length) % STUDIO_TABS.length,
      Home: 0,
      End: STUDIO_TABS.length - 1,
    };
    const nextIndex = keyMap[event.key];
    if (nextIndex === undefined) return;
    event.preventDefault();
    setActiveTab(STUDIO_TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }, []);

  if (loadState === 'loading') {
    return (
      <main data-surface="studio" className="mc-chalkboard-surface min-h-screen flex items-center justify-center p-6 text-[var(--chalk-white)]">
        <section role="status" aria-live="polite" className="mc-voxel-panel max-w-md w-full p-6 flex items-center gap-3">
          <ArrowsClockwise className="w-5 h-5 shrink-0 text-[var(--mc-torch)] animate-spin" aria-hidden="true" />
          <span className="text-sm text-[var(--chalk-dust)]">Loading Chalk Studio state…</span>
        </section>
      </main>
    );
  }

  if (loadState !== 'ready' || !draftConfig || !publishedConfig || !meta) {
    const isAuth = loadState === 'auth-error';
    return (
      <main data-surface="studio" className="mc-chalkboard-surface min-h-screen flex items-center justify-center p-6 text-[var(--chalk-white)]">
        <section className="mc-voxel-panel max-w-md w-full p-6 flex flex-col items-start gap-4">
          <div className={`inline-flex items-center gap-2 ${isAuth ? 'text-[var(--mc-torch)]' : 'text-[var(--mc-redstone)]'}`}>
            {isAuth ? <LockKey className="w-6 h-6 shrink-0" aria-hidden="true" /> : <WarningCircle className="w-6 h-6 shrink-0" aria-hidden="true" />}
            <span className="mc-mono text-xs uppercase tracking-wider">{isAuth ? 'Cloudflare Access' : 'Studio Error'}</span>
          </div>
          <h1 className="m-0 mc-display text-3xl leading-tight text-[var(--chalk-white)]">
            {isAuth ? 'Sign in with Cloudflare Access' : 'Unable to Load Studio'}
          </h1>
          <p className="m-0 text-sm leading-relaxed text-[var(--chalk-dust)]">
            {isAuth
              ? 'This Studio route is protected by Cloudflare Access. Complete sign-in and retry to unlock your draft workspace.'
              : loadError ?? 'Something went wrong while loading Studio state.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setRetryNonce((prev) => prev + 1)} className={BTN_PRIMARY}>
              <ArrowClockwise className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Retry</span>
            </button>
            <a href="/" className={BTN_SECONDARY}>
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Back to Overworld</span>
            </a>
          </div>
        </section>
      </main>
    );
  }

  const activeTabDef = STUDIO_TABS.find((tab) => tab.id === activeTab) ?? STUDIO_TABS[0];
  const tabStats: Record<StudioTabId, string> = {
    links: `${draftConfig.sections.length} sections · ${draftConfig.socials.length} hotbar links`,
    appearance: `${draftConfig.enabledLocales.length} locales · header: ${draftConfig.profile.headerStyle}`,
    'work-vault': `${meta.vaultDocs.length} vault documents · intensity: ${draftConfig.workOverrides.minecraftIntensity}`,
    'shortlinks-analytics': `${meta.shortlinks.length} shortlinks configured`,
    'sync-widgets': `${meta.syncedAvatars.length} synced avatars · GitHub ${draftConfig.liveWidgets.githubEnabled ? 'on' : 'off'}`,
    publish: `${meta.revisions.length} revisions · draft ${meta.draftEtag.slice(0, 8)}`,
  };

  return (
    <div data-surface="studio" className="mc-chalkboard-surface min-h-screen flex flex-col text-[var(--chalk-white)]">
      <header className="sticky top-0 z-30 bg-[var(--chalk-board)] border-b border-[var(--chalk-line)]">
        <div className="mx-auto max-w-[1480px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <a href="/" className={BTN_SECONDARY} aria-label="Back to Overworld">
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Overworld</span>
            </a>
            <div className="min-w-0">
              <h1 className="m-0 mc-display text-2xl sm:text-3xl leading-none text-[var(--chalk-white)] truncate">Chalk Studio</h1>
              <p className="m-0 mc-mono text-xs text-[var(--chalk-faint)] truncate">/studio · live draft workspace</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {meta.hasUnpublishedChanges && (
              <span className="mc-mono text-xs px-2.5 py-1.5 rounded-[var(--radius-voxel)] border border-[var(--mc-torch)] bg-[var(--chalk-tile)] text-[var(--mc-torch)]">
                Unpublished changes
              </span>
            )}
            <span role="status" aria-live="polite" className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-card)] text-xs font-semibold text-[var(--chalk-dust)]">
              {saveStatus === 'saving' && <><ArrowsClockwise className="w-4 h-4 shrink-0 text-[var(--mc-torch)]" aria-hidden="true" /><span>Saving…</span></>}
              {saveStatus === 'saved' && <><CheckCircle className="w-4 h-4 shrink-0 text-[var(--mc-emerald)]" aria-hidden="true" /><span>Draft saved</span></>}
              {saveStatus === 'error' && <><WarningCircle className="w-4 h-4 shrink-0 text-[var(--mc-redstone)]" aria-hidden="true" /><span>{saveError ?? 'Save failed'}</span></>}
              {saveStatus === 'idle' && <span className="mc-mono text-[var(--chalk-faint)]">{meta.hasUnpublishedChanges ? 'Draft ahead of live' : 'Up to date'}</span>}
            </span>
          </div>
        </div>
      </header>

      <div data-testid="studio-mobile-toggle" role="group" aria-label="Mobile Studio view mode" className="lg:hidden px-4 pt-3 flex items-center gap-2">
        <button type="button" aria-pressed={mobilePane === 'editor'} onClick={() => setMobilePane('editor')} className={`flex-1 ${mobilePane === 'editor' ? BTN_PRIMARY : BTN_SECONDARY}`}>
          <PencilSimple className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Editor</span>
        </button>
        <button type="button" aria-pressed={mobilePane === 'preview'} onClick={() => setMobilePane('preview')} className={`flex-1 ${mobilePane === 'preview' ? BTN_PRIMARY : BTN_SECONDARY}`}>
          <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Preview</span>
        </button>
      </div>

      <main className="mx-auto w-full max-w-[1480px] flex-1 p-4 lg:grid lg:grid-cols-[minmax(0,55%)_minmax(0,45%)] lg:items-start lg:gap-5">
        <section className={`${mobilePane === 'editor' ? 'flex' : 'hidden'} lg:flex flex-col gap-4 min-w-0`}>
          <nav role="tablist" aria-label="Studio workspace sections" className="flex flex-wrap items-center gap-1.5 p-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)] shadow-[4px_4px_0_var(--chalk-shadow-hard)]">
            {STUDIO_TABS.map(({ id, label, Icon }, index) => {
              const isSelected = id === activeTab;
              return (
                <button
                  key={id}
                  ref={(el) => { tabRefs.current[index] = el; }}
                  id={`studio-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`studio-panel-${id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setActiveTab(id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={`min-h-11 min-w-11 px-3 inline-flex items-center gap-1.5 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer transition-colors ${isSelected ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)]' : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)] hover:text-[var(--chalk-white)] hover:border-[var(--chalk-border)]'}`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden={true} />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <section id={`studio-panel-${activeTabDef.id}`} role="tabpanel" aria-labelledby={`studio-tab-${activeTabDef.id}`} className="mc-voxel-panel p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--chalk-line)]">
              <h2 className="m-0 mc-display text-2xl leading-tight text-[var(--chalk-white)]">{activeTabDef.heading}</h2>
              <span className="mc-mono text-xs text-[var(--chalk-faint)]">{tabStats[activeTabDef.id]}</span>
            </div>
            <p className="m-0 text-sm leading-relaxed text-[var(--chalk-dust)]">{activeTabDef.description}</p>

            {activeTabDef.id === 'links' && <LinksTab config={draftConfig} vaultDocs={meta.vaultDocs} onChangeConfig={handleDraftChange} onSyncedAvatar={handleUpsertSyncedAvatar} onAuthError={handleAuthError} />}
            {activeTabDef.id === 'appearance' && <AppearanceTab config={draftConfig} onChangeConfig={handleDraftChange} />}
            {activeTabDef.id === 'work-vault' && (
              <WorkAndVaultTab config={draftConfig} vaultDocs={meta.vaultDocs} onChangeConfig={handleDraftChange} onVaultDocsChange={handleVaultDocsChange} />
            )}
            {activeTabDef.id === 'shortlinks-analytics' && (
              <ShortlinksAnalyticsTab shortlinks={meta.shortlinks} onShortlinksChange={handleShortlinksChange} onAuthError={handleAuthError} />
            )}
            {activeTabDef.id === 'sync-widgets' && (
              <SyncAndWidgetsTab config={draftConfig} syncedAvatars={meta.syncedAvatars} onChangeConfig={handleDraftChange} onSyncedAvatarsChange={handleSyncedAvatarsChange} onAuthError={handleAuthError} />
            )}
            {activeTabDef.id === 'publish' && (
              <PublishHistoryTab draftConfig={draftConfig} publishedConfig={publishedConfig} hasUnpublishedChanges={meta.hasUnpublishedChanges} hasPendingLocalSave={saveStatus === 'saving' || saveStatus === 'error'} revisions={meta.revisions} onChangeDraftConfig={handleDraftChange} onFlushDraft={flushPendingDraftSave} onRefreshStudioState={handleRefreshStudioState} onAuthError={handleAuthError} />
            )}
          </section>
        </section>

        <div className={`${mobilePane === 'preview' ? 'block' : 'hidden'} lg:block lg:sticky lg:top-20 min-w-0`}>
          <StudioPreviewPane draftConfig={draftConfig} publishedConfig={publishedConfig} syncedAvatars={meta.syncedAvatars} />
        </div>
      </main>
    </div>
  );
}
