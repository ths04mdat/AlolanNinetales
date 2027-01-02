import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { SUPPORTED_LOCALES, type Locale } from '../shared/i18n';
import { sanitizeExternalUrl } from '../shared/sanitize';
import { isItemScheduledVisible } from '../shared/schedule';
import type { LinkItem, SiteConfig, SocialLink } from '../shared/schema';
import en from './i18n/en.json';
import { fetchPublicBootstrap, readInitialBootstrap, sendAnalyticsHit, type PublicBootstrapPayload, type PublicSurface } from './lib/apiClient';
import { playChalkTap } from './lib/chalkAudio';
import { I18nContext } from './lib/i18nContext';
import {
  CORE_ADVANCEMENT_IDS, buildActionToast, buildAdvancement, getPathSurface, getReferrerHost, inferEmbedPayload, matchesSurface,
  readSeenAdvancements, readStoredLocale, saveSeenAdvancements, saveStoredLocale,
  type AdvancementId, type EmbedDialogState, type I18nDict, type ShareDialogState,
} from './lib/publicAppHelpers';
import { useSoundscape } from './lib/useSoundscape';
import type { AdvancementPayload } from './components/minecraft/AdvancementToast';
import { ChalkHotbar } from './components/minecraft/ChalkHotbar';
import { StatusEffectsBar } from './components/minecraft/StatusEffectsBar';
import { CollectionSection } from './components/profile/CollectionSection';
import { ProfileHeader } from './components/profile/ProfileHeader';
import { TopBar } from './components/profile/TopBar';
import type { CardActionHandlers } from './components/cards/cardShared';

const AdvancementToast = lazy(() => import('./components/minecraft/AdvancementToast').then((m) => ({ default: m.AdvancementToast })));
const JukeboxPopover = lazy(() => import('./components/minecraft/JukeboxPopover').then((m) => ({ default: m.JukeboxPopover })));
const MinecraftChatLine = lazy(() => import('./components/minecraft/MinecraftChatLine').then((m) => ({ default: m.MinecraftChatLine })));
const LiveWidgetsStrip = lazy(() => import('./components/minecraft/LiveWidgetsStrip').then((m) => ({ default: m.LiveWidgetsStrip })));
const ProfileFooter = lazy(() => import('./components/profile/ProfileFooter').then((m) => ({ default: m.ProfileFooter })));
const ScenicChalkBackdrop = lazy(() => import('./components/minecraft/ScenicChalkBackdrop').then((m) => ({ default: m.ScenicChalkBackdrop })));
const ShareModal = lazy(() => import('./components/modals/ShareModal').then((m) => ({ default: m.ShareModal })));
const MediaEmbedModal = lazy(() => import('./components/modals/MediaEmbedModal').then((m) => ({ default: m.MediaEmbedModal })));
const VaultViewerModal = lazy(() => import('./components/modals/VaultViewerModal').then((m) => ({ default: m.VaultViewerModal })));

const OFFICIAL_OST_URL = 'https://open.spotify.com/album/3Gt7rOjcZQoHCfnKl5AkK7';

export interface PublicBioLinkAppProps {
  previewConfig?: SiteConfig;
  previewSurface?: PublicSurface;
  previewLocale?: Locale;
  isPreview?: boolean;
}

export function PublicBioLinkApp({
  previewConfig,
  previewSurface,
  previewLocale,
  isPreview = false,
}: PublicBioLinkAppProps) {
  const [bootstrap, setBootstrap] = useState<PublicBootstrapPayload | null>(() => (previewConfig ? null : readInitialBootstrap()));
  const [fallbackConfig, setFallbackConfig] = useState<SiteConfig | null>(null);
  const config = previewConfig ?? bootstrap?.config ?? fallbackConfig;
  const liveWidgets = bootstrap?.liveWidgets ?? { spotify: null, github: null };

  const initialSurfaceRef = useRef<PublicSurface>(previewSurface ?? getPathSurface());
  const [surface, setSurface] = useState<PublicSurface>(initialSurfaceRef.current);
  const activeSurface = previewSurface ?? surface;
  const [hasTransitionedFromOverworld, setHasTransitionedFromOverworld] = useState(false);

  const availableLocales = useMemo<readonly Locale[]>(() => {
    const filtered = (config?.enabledLocales ?? ['en']).filter((loc) => SUPPORTED_LOCALES.includes(loc));
    return filtered.length > 0 ? filtered : ['en'];
  }, [config?.enabledLocales]);

  const [selectedLocale, setSelectedLocale] = useState<Locale>(() => {
    if (previewLocale) return previewLocale;
    const stored = typeof window !== 'undefined' ? readStoredLocale(availableLocales) : null;
    if (stored) return stored;
    const defaultLoc = config?.defaultLocale ?? 'en';
    return availableLocales.includes(defaultLoc) ? defaultLoc : availableLocales[0];
  });
  const activeLocale = previewLocale ?? (availableLocales.includes(selectedLocale) ? selectedLocale : availableLocales[0]);
  const [dict, setDict] = useState<I18nDict>(en);

  const [activeEffectId, setActiveEffectId] = useState<string | null>(null);
  const [activeToast, setActiveToast] = useState<AdvancementPayload | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const grandAdvTimerRef = useRef<number | null>(null);
  const didTrackInitialRef = useRef(false);
  const [referenceNow] = useState<Date>(() => new Date());

  const [shareState, setShareState] = useState<ShareDialogState>({ isOpen: false, mode: 'profile', url: 'https://ths04.id.vn', title: '', initialTab: 'share' });
  const [embedState, setEmbedState] = useState<EmbedDialogState>({ isOpen: false, title: '', url: '', mediaKind: 'embed' });
  const [vaultState, setVaultState] = useState<{ isOpen: boolean; docId: string; title: string }>({ isOpen: false, docId: '', title: '' });

  const showToast = useCallback((payload: AdvancementPayload) => {
    setActiveToast(payload);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => { setActiveToast(null); toastTimerRef.current = null; }, 4500);
  }, []);

  const audio = useSoundscape({
    theme: config?.theme,
    activeSurface,
    initialSurface: initialSurfaceRef.current,
    embedModalOpen: embedState.isOpen,
    isPreview,
    dict,
    showToast,
  });
  const { soundEnabled } = audio;

  useEffect(() => {
    if (previewConfig || bootstrap || fallbackConfig) return;
    const controller = new AbortController();
    let cancelled = false;
    void fetchPublicBootstrap(controller.signal)
      .then((payload) => { if (!cancelled) setBootstrap(payload); })
      .catch(() => {
        if (cancelled || controller.signal.aborted) return;
        void import('../shared/seedConfig').then((mod) => {
          if (!cancelled) setFallbackConfig(mod.createSeedSiteConfig());
        });
      });
    return () => { cancelled = true; controller.abort(); };
  }, [previewConfig, bootstrap, fallbackConfig]);

  useEffect(() => {
    let cancelled = false;
    if (activeLocale === 'en') { setDict(en); return; }
    const loader = activeLocale === 'vi' ? import('./i18n/vi.json') : import('./i18n/de.json');
    void loader.then((mod) => { if (!cancelled) setDict((mod.default ?? mod) as I18nDict); });
    return () => { cancelled = true; };
  }, [activeLocale]);

  useEffect(() => {
    if (isPreview || !config) return;
    const intensity = activeSurface === 'work' ? config.workOverrides.minecraftIntensity : 'full';
    document.documentElement.setAttribute('data-surface', activeSurface);
    document.documentElement.setAttribute('data-intensity', intensity);
    document.documentElement.lang = activeLocale;
    document.title =
      activeSurface === 'work'
        ? config.workOverrides.pageTitle?.trim() || config.seo.workTitle?.trim() || config.seo.title
        : config.seo.title?.trim() || config.profile.pageTitle;
  }, [activeLocale, activeSurface, config, isPreview]);

  const trackEvent = useCallback(
    (eventType: 'page_view' | 'link_click', targetSurface: PublicSurface, targetId?: string | null) => {
      if (isPreview) return;
      sendAnalyticsHit({ eventType, surface: targetSurface, targetId: targetId ?? null, referrerHost: getReferrerHost() });
    },
    [isPreview],
  );

  useEffect(() => {
    if (isPreview || !config || didTrackInitialRef.current) return;
    didTrackInitialRef.current = true;
    trackEvent('page_view', activeSurface, null);
  }, [activeSurface, config, isPreview, trackEvent]);

  useEffect(() => {
    if (isPreview) return;
    const onPopState = () => { setSurface(getPathSurface()); setActiveEffectId(null); };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [isPreview]);

  useEffect(() => () => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    if (grandAdvTimerRef.current !== null) window.clearTimeout(grandAdvTimerRef.current);
  }, []);

  const triggerGrandAdvancementIfReady = useCallback(
    (seen: Set<string>, delayMs: number) => {
      if (isPreview || initialSurfaceRef.current === 'work' || activeSurface !== 'overworld') return;
      if (seen.has('all') || !CORE_ADVANCEMENT_IDS.every((coreId) => seen.has(coreId))) return;
      seen.add('all');
      saveSeenAdvancements(seen);
      if (grandAdvTimerRef.current !== null) window.clearTimeout(grandAdvTimerRef.current);
      grandAdvTimerRef.current = window.setTimeout(() => {
        grandAdvTimerRef.current = null;
        playChalkTap('grandAdvancement', soundEnabled);
        showToast(buildAdvancement('all', dict));
      }, delayMs);
    },
    [activeSurface, dict, isPreview, showToast, soundEnabled],
  );

  // If the 4th core advancement ('portal') was completed on /work, award "How Did We Get Here?" upon returning to /.
  useEffect(() => {
    if (activeSurface !== 'overworld' || isPreview || initialSurfaceRef.current === 'work') return;
    triggerGrandAdvancementIfReady(readSeenAdvancements(), 650);
  }, [activeSurface, isPreview, triggerGrandAdvancementIfReady]);

  const unlockAdvancement = useCallback(
    (id: AdvancementId) => {
      if (isPreview || initialSurfaceRef.current === 'work') return;
      const seen = readSeenAdvancements();
      if (seen.has(id)) return;
      seen.add(id);
      saveSeenAdvancements(seen);
      playChalkTap(id === 'all' ? 'grandAdvancement' : 'advancement', soundEnabled);
      showToast(buildAdvancement(id, dict));
      if (id !== 'all') {
        triggerGrandAdvancementIfReady(seen, 1750);
      }
    },
    [dict, isPreview, showToast, soundEnabled, triggerGrandAdvancementIfReady],
  );

  const profileShareUrl = useMemo(() => {
    const rawBase = config?.seo.canonicalUrl ?? (typeof window !== 'undefined' ? window.location.origin : 'https://ths04.id.vn');
    const cleanBase = rawBase.replace(/\/+$/, '');
    return activeSurface === 'work' ? `${cleanBase}/work` : cleanBase;
  }, [activeSurface, config?.seo.canonicalUrl]);

  const handleCopyProfileLink = useCallback(() => {
    void import('./lib/clipboard').then(({ copyToClipboard }) => copyToClipboard(profileShareUrl)).then((ok) => {
      if (!ok) return;
      playChalkTap('copy', soundEnabled);
      if (!isPreview) showToast(buildActionToast('copyLink', dict));
    });
  }, [dict, isPreview, profileShareUrl, showToast, soundEnabled]);

  const handleOpenOfficialOst = useCallback(() => {
    audio.setJukeboxOpen(false);
    setEmbedState({
      isOpen: true,
      title: 'Minecraft — Volume Alpha (C418)',
      url: OFFICIAL_OST_URL,
      fallbackUrl: OFFICIAL_OST_URL,
      mediaKind: 'embed',
    });
    unlockAdvancement('music');
  }, [audio, unlockAdvancement]);

  const handleSwitchSurface = useCallback(
    (next: PublicSurface) => {
      if (next === activeSurface) return;
      setSurface(next);
      setActiveEffectId(null);
      if (!isPreview && typeof window !== 'undefined') {
        const nextPath = next === 'work' ? '/work' : '/';
        if (window.location.pathname !== nextPath) window.history.pushState({ surface: next }, '', nextPath);
      }
      trackEvent('page_view', next, null);
      if (initialSurfaceRef.current === 'overworld' && next === 'work') {
        setHasTransitionedFromOverworld(true);
        unlockAdvancement('portal');
      }
    },
    [activeSurface, isPreview, trackEvent, unlockAdvancement],
  );

  const handleLocaleChange = useCallback(
    (next: Locale) => { setSelectedLocale(next); if (!isPreview) saveStoredLocale(next); },
    [isPreview],
  );

  const openProfileShare = useCallback(
    (tab: 'share' | 'qr') => {
      if (!config) return;
      setShareState({
        isOpen: true,
        mode: 'profile',
        url: profileShareUrl,
        title: activeSurface === 'work' ? config.workOverrides.displayName || config.profile.displayName : config.profile.displayName,
        subtitle: dict.share.subtitle,
        initialTab: tab,
      });
      if (tab === 'qr') unlockAdvancement('qr');
    },
    [activeSurface, config, dict.share.subtitle, profileShareUrl, unlockAdvancement],
  );

  const visibleSocials = useMemo<readonly SocialLink[]>(() => {
    const base = (config?.socials ?? []).filter((social) => matchesSurface(social.audience, activeSurface));
    if (activeSurface !== 'overworld' || base.length >= 8) return base;
    const seen = new Set(base.map((s) => s.label.trim().toLowerCase()));
    const extras: SocialLink[] = [];
    for (const sec of config?.sections ?? []) {
      if (!sec.enabled || !matchesSurface(sec.audience, activeSurface)) continue;
      for (const item of sec.items) {
        if (!item.enabled || (item.contentType !== 'social' && item.contentType !== 'link') || !item.url || !matchesSurface(item.audience, activeSurface)) continue;
        const key = item.title.trim().toLowerCase();
        const safe = sanitizeExternalUrl(item.url);
        if (!safe || seen.has(key)) continue;
        seen.add(key);
        extras.push({ id: `hotbar-${item.id}`, platform: item.platformBadge ?? key, label: item.title, url: safe, audience: item.audience });
        if (base.length + extras.length >= 8) return [...base, ...extras];
      }
    }
    return extras.length > 0 ? [...base, ...extras] : base;
  }, [activeSurface, config?.sections, config?.socials]);

  const handleHotbarClick = useCallback(
    (social: SocialLink) => trackEvent('link_click', activeSurface, social.id),
    [activeSurface, trackEvent],
  );

  const cardHandlers = useMemo<CardActionHandlers>(() => ({
    soundEnabled,
    onTrackClick: (item: LinkItem) => trackEvent('link_click', activeSurface, item.id),
    onShareItem: (item: LinkItem) => {
      const safeItemUrl = sanitizeExternalUrl(item.url ?? item.embedUrl ?? item.commerceMeta?.checkoutUrl ?? item.eventMeta?.rsvpUrl ?? '') ?? profileShareUrl;
      setShareState({ isOpen: true, mode: 'link', url: safeItemUrl, title: item.title, subtitle: item.subtitle, initialTab: 'share' });
    },
    onOpenEmbed: (item: LinkItem) => {
      const inferred = inferEmbedPayload(item);
      setEmbedState({ isOpen: true, title: item.title, fallbackUrl: item.url, ...inferred });
      if (item.statusEffectIds.includes('music') || item.platformBadge === 'spotify' || item.embedProvider?.toLowerCase() === 'spotify') {
        unlockAdvancement('music');
      }
    },
    onOpenVault: (item: LinkItem) => {
      const docId = item.fileMeta?.vaultDocId?.trim();
      if (docId) setVaultState({ isOpen: true, docId, title: item.fileMeta?.fileName ?? item.title });
    },
  }), [activeSurface, profileShareUrl, soundEnabled, trackEvent, unlockAdvancement]);

  const visibleSections = useMemo(
    () =>
      (config?.sections ?? []).filter((section) =>
        section.enabled &&
        matchesSurface(section.audience, activeSurface) &&
        section.items.some((item) =>
          matchesSurface(item.audience, activeSurface) &&
          isItemScheduledVisible(item, referenceNow) &&
          (!activeEffectId || (item.contentType !== 'divider' && item.statusEffectIds.includes(activeEffectId))),
        ),
      ),
    [activeEffectId, activeSurface, config?.sections, referenceNow],
  );

  if (!config) {
    return (
      <div data-surface={activeSurface} role="status" aria-live="polite" className="mc-chalkboard-surface min-h-screen flex items-center justify-center p-6 text-sm text-[var(--chalk-dust)]">
        {dict.modals.loading}
      </div>
    );
  }

  const surfaceIntensity = activeSurface === 'work' ? config.workOverrides.minecraftIntensity : 'full';
  const rootStyle = {
    '--chalk-dust-opacity': String(Math.min(0.045, Math.max(0, config.theme.chalkDustOpacity))),
    ...(config.theme.torchWarmthEnabled ? {} : { '--chalk-torch-warmth-opacity': '0' }),
  } as CSSProperties;
  const allowPortalToastOnWork =
    initialSurfaceRef.current === 'overworld' && hasTransitionedFromOverworld && activeToast?.id === 'portal';

  const spotifyForSurface = activeSurface === 'work' || !config.liveWidgets.spotifyEnabled ? null : liveWidgets.spotify;
  const githubForSurface = config.liveWidgets.githubEnabled ? liveWidgets.github : null;
  const MainTag = isPreview ? 'div' : 'main';

  return (
    <I18nContext.Provider value={dict}>
      <div data-surface={activeSurface} data-intensity={surfaceIntensity} style={rootStyle} className="mc-chalkboard-surface relative min-h-screen flex flex-col text-[var(--chalk-white)]">
        <Suspense fallback={null}>
          <ScenicChalkBackdrop surface={activeSurface} intensity={surfaceIntensity} isPreview={isPreview} />
        </Suspense>
        {!isPreview && (
          <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:min-h-11 focus:px-4 focus:inline-flex focus:items-center focus:rounded-[var(--radius-voxel)] focus:bg-[var(--mc-torch)] focus:text-[var(--chalk-on-accent)] focus:font-semibold">
            {dict.topbar.skipToContent}
          </a>
        )}
        <TopBar surface={activeSurface} showPortalSwitch={config.theme.showPortalSwitch} onSwitchSurface={handleSwitchSurface} locale={activeLocale} availableLocales={availableLocales} onChangeLocale={handleLocaleChange} onShareProfile={() => openProfileShare('share')} onOpenQr={() => openProfileShare('qr')} soundEnabled={soundEnabled} showSoundToggle={activeSurface === 'overworld' || soundEnabled} onToggleSound={audio.toggleSound} sticky={!isPreview} />
        <MainTag id={isPreview ? 'preview-main-content' : 'main-content'} className="mx-auto w-full max-w-[var(--layout-feed-max-width)] flex-1 px-4 pt-4 pb-4 flex flex-col gap-5 mc-portal-transition">
          <ProfileHeader profile={config.profile} workOverrides={config.workOverrides} surface={activeSurface} locale={activeLocale} />
          {config.statusEffects.length > 0 && surfaceIntensity !== 'off' && (
            <StatusEffectsBar effects={config.statusEffects} activeEffectId={activeEffectId} locale={activeLocale} label={dict.statusEffects.label} soundEnabled={soundEnabled} onToggleEffect={setActiveEffectId} />
          )}
          {(spotifyForSurface !== null || githubForSurface !== null) && (
            <Suspense fallback={null}>
              <LiveWidgetsStrip spotify={spotifyForSurface} github={githubForSurface} surface={activeSurface} spotifyMode={config.liveWidgets.spotifyMode} labels={dict.liveWidgets} />
            </Suspense>
          )}
          {visibleSections.length > 0 ? (
            <div className="flex flex-col gap-6">
              {visibleSections.map((section) => (
                <CollectionSection key={section.id} section={section} surface={activeSurface} locale={activeLocale} activeEffectId={activeEffectId} now={referenceNow} handlers={cardHandlers} />
              ))}
            </div>
          ) : (
            <div className="mc-voxel-panel p-6 flex flex-col items-center gap-2 text-center">
              <p className="m-0 mc-display text-2xl text-[var(--chalk-white)]">{activeEffectId ? dict.empty.noFilteredTitle : dict.empty.noLinksTitle}</p>
              <p className="m-0 text-sm text-[var(--chalk-dust)]">{activeEffectId ? dict.empty.noFilteredDesc : dict.empty.noLinksDesc}</p>
              {activeEffectId && (
                <button type="button" onClick={() => { playChalkTap('potionOff', soundEnabled); setActiveEffectId(null); }} className="mt-2 min-h-11 px-4 rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border border-[var(--mc-torch)] text-sm font-semibold cursor-pointer">
                  {dict.empty.clearFilterCta}
                </button>
              )}
            </div>
          )}
          <Suspense fallback={null}>
            <ProfileFooter onShare={() => openProfileShare('share')} onOpenQr={() => openProfileShare('qr')} soundEnabled={soundEnabled} onToggleSound={audio.toggleSound} onOpenOfficialOst={activeSurface === 'overworld' ? handleOpenOfficialOst : undefined} contactEmail={config.workOverrides.contactEmail} locale={activeLocale} availableLocales={availableLocales} onChangeLocale={handleLocaleChange} />
          </Suspense>
        </MainTag>
        <ChalkHotbar socials={visibleSocials} soundEnabled={soundEnabled} onTrackClick={handleHotbarClick} onHotkeyUsed={() => unlockAdvancement('hotbar')} quickActions={{ onCopyLink: handleCopyProfileLink, onToggleMusic: audio.toggleMusic, onToggleJukebox: !isPreview && activeSurface === 'overworld' ? audio.toggleJukebox : undefined, musicPlaying: audio.musicPlaying, jukeboxOpen: audio.jukeboxOpen, showMusicHint: audio.showMusicHint }} floating={!isPreview} isPreview={isPreview} showVitals={activeSurface === 'overworld'} />
        {audio.jukeboxOpen && !isPreview && (
          <Suspense fallback={null}>
            <JukeboxPopover
              isOpen={audio.jukeboxOpen}
              onClose={() => { playChalkTap('modalClose', soundEnabled); audio.setJukeboxOpen(false); }}
              playing={audio.musicPlaying}
              soundEnabled={soundEnabled}
              theme={config.theme}
              activeSurface={activeSurface}
              embedModalOpen={embedState.isOpen}
              onTogglePlay={audio.toggleMusic}
              onToggleSound={audio.toggleSound}
              onPlaybackSync={audio.onSyncFromPopover}
              onOpenOfficialOst={handleOpenOfficialOst}
            />
          </Suspense>
        )}
        {audio.chatNotice !== null && !isPreview && (
          <Suspense fallback={null}>
            <MinecraftChatLine
              sender={config.profile.displayName}
              mode={audio.chatNotice}
              surface={activeSurface}
              playingMessage={dict.chat.musicPlayingHint}
              unlockMessage={dict.chat.musicUnlockHint}
              totemLabel={dict.chat.totemName}
            />
          </Suspense>
        )}
        {activeToast !== null && (
          <Suspense fallback={null}>
            <AdvancementToast advancement={activeToast} surface={activeSurface} allowOnWorkTransition={allowPortalToastOnWork} onDismiss={() => setActiveToast(null)} dismissLabel={dict.advancement.dismiss} />
          </Suspense>
        )}
        {shareState.isOpen && (
          <Suspense fallback={null}>
            <ShareModal isOpen={shareState.isOpen} onClose={() => setShareState((prev) => ({ ...prev, isOpen: false }))} url={shareState.url} title={shareState.title} subtitle={shareState.subtitle} mode={shareState.mode} initialTab={shareState.initialTab} soundEnabled={soundEnabled} onQrOpened={() => unlockAdvancement('qr')} onCopySuccess={() => { playChalkTap('copy', soundEnabled); if (!isPreview) showToast(buildActionToast('copyLink', dict)); }} labels={{ ...dict.share, close: dict.modals.close, copyFailed: dict.errors.copyFailed }} />
          </Suspense>
        )}
        {embedState.isOpen && (
          <Suspense fallback={null}>
            <MediaEmbedModal isOpen={embedState.isOpen} onClose={() => setEmbedState((prev) => ({ ...prev, isOpen: false }))} title={embedState.title} url={embedState.url} fallbackUrl={embedState.fallbackUrl} mediaKind={embedState.mediaKind} textContent={embedState.textContent} soundEnabled={soundEnabled} labels={{ close: dict.modals.close, mediaSandboxNote: dict.modals.mediaSandboxNote, openProvider: dict.modals.openProvider }} />
          </Suspense>
        )}
        {vaultState.isOpen && (
          <Suspense fallback={null}>
            <VaultViewerModal isOpen={vaultState.isOpen} onClose={() => setVaultState((prev) => ({ ...prev, isOpen: false }))} docId={vaultState.docId} title={vaultState.title} surface={activeSurface} soundEnabled={soundEnabled} labels={{ ...dict.vault, close: dict.modals.close, retry: dict.errors.retry }} />
          </Suspense>
        )}
      </div>
    </I18nContext.Provider>
  );
}

export default function App() {
  return <PublicBioLinkApp />;
}
