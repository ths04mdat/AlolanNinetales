import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { SUPPORTED_LOCALES, type Locale } from '../shared/i18n';
import { sanitizeExternalUrl } from '../shared/sanitize';
import { isItemScheduledVisible } from '../shared/schedule';
import type { LinkItem, SiteConfig, SocialLink } from '../shared/schema';
import en from './i18n/en.json';
import { fetchPublicBootstrap, readInitialBootstrap, sendAnalyticsHit, type PublicBootstrapPayload, type PublicSurface } from './lib/apiClient';
import {
  buildAdvancement, getPathSurface, getReferrerHost, inferEmbedPayload, matchesSurface,
  readSeenAdvancements, readStoredLocale, saveSeenAdvancements, saveStoredLocale,
  type AdvancementId, type EmbedDialogState, type I18nDict, type ShareDialogState,
} from './lib/publicAppHelpers';
import type { AdvancementPayload } from './components/minecraft/AdvancementToast';
import { ChalkHotbar } from './components/minecraft/ChalkHotbar';
import { StatusEffectsBar } from './components/minecraft/StatusEffectsBar';
import { CollectionSection } from './components/profile/CollectionSection';
import { ProfileFooter } from './components/profile/ProfileFooter';
import { ProfileHeader } from './components/profile/ProfileHeader';
import { TopBar } from './components/profile/TopBar';
import type { CardActionHandlers } from './components/cards/cardShared';

const AdvancementToast = lazy(() => import('./components/minecraft/AdvancementToast').then((m) => ({ default: m.AdvancementToast })));
const LiveWidgetsStrip = lazy(() => import('./components/minecraft/LiveWidgetsStrip').then((m) => ({ default: m.LiveWidgetsStrip })));
const ShareModal = lazy(() => import('./components/modals/ShareModal').then((m) => ({ default: m.ShareModal })));
const MediaEmbedModal = lazy(() => import('./components/modals/MediaEmbedModal').then((m) => ({ default: m.MediaEmbedModal })));
const VaultViewerModal = lazy(() => import('./components/modals/VaultViewerModal').then((m) => ({ default: m.VaultViewerModal })));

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
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => config?.theme.soundDefaultOn ?? false);
  const [activeToast, setActiveToast] = useState<AdvancementPayload | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const didTrackInitialRef = useRef(false);
  const [referenceNow] = useState<Date>(() => new Date());

  const [shareState, setShareState] = useState<ShareDialogState>({ isOpen: false, mode: 'profile', url: 'https://ths04.id.vn', title: '', initialTab: 'share' });
  const [embedState, setEmbedState] = useState<EmbedDialogState>({ isOpen: false, title: '', url: '', mediaKind: 'embed' });
  const [vaultState, setVaultState] = useState<{ isOpen: boolean; docId: string; title: string }>({ isOpen: false, docId: '', title: '' });

  useEffect(() => {
    if (previewConfig || bootstrap || fallbackConfig) return;
    const controller = new AbortController();
    let cancelled = false;
    void fetchPublicBootstrap(controller.signal)
      .then((payload) => {
        if (!cancelled) setBootstrap(payload);
      })
      .catch(() => {
        if (cancelled || controller.signal.aborted) return;
        void import('../shared/seedConfig').then((mod) => {
          if (!cancelled) setFallbackConfig(mod.createSeedSiteConfig());
        });
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [previewConfig, bootstrap, fallbackConfig]);

  useEffect(() => {
    let cancelled = false;
    if (activeLocale === 'en') {
      setDict(en);
      return;
    }
    const loader = activeLocale === 'vi' ? import('./i18n/vi.json') : import('./i18n/de.json');
    void loader.then((mod) => {
      if (!cancelled) setDict((mod.default ?? mod) as I18nDict);
    });
    return () => {
      cancelled = true;
    };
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
      sendAnalyticsHit({
        eventType,
        surface: targetSurface,
        targetId: targetId ?? null,
        referrerHost: getReferrerHost(),
      });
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
    const onPopState = () => {
      setSurface(getPathSurface());
      setActiveEffectId(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [isPreview]);

  useEffect(() => () => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
  }, []);

  const unlockAdvancement = useCallback(
    (id: AdvancementId) => {
      if (isPreview || initialSurfaceRef.current === 'work') return;
      const seen = readSeenAdvancements();
      if (seen.has(id)) return;
      seen.add(id);
      saveSeenAdvancements(seen);
      setActiveToast(buildAdvancement(id, dict));
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setActiveToast(null);
        toastTimerRef.current = null;
      }, 5000);
    },
    [dict, isPreview],
  );

  const profileShareUrl = useMemo(() => {
    const rawBase = config?.seo.canonicalUrl ?? (typeof window !== 'undefined' ? window.location.origin : 'https://ths04.id.vn');
    const cleanBase = rawBase.replace(/\/+$/, '');
    return activeSurface === 'work' ? `${cleanBase}/work` : cleanBase;
  }, [activeSurface, config?.seo.canonicalUrl]);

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
    (next: Locale) => {
      setSelectedLocale(next);
      if (!isPreview) saveStoredLocale(next);
    },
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

  const visibleSocials = useMemo(
    () => (config?.socials ?? []).filter((social) => matchesSurface(social.audience, activeSurface)),
    [activeSurface, config?.socials],
  );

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
      <div
        data-surface={activeSurface}
        role="status"
        aria-live="polite"
        className="mc-chalkboard-surface min-h-screen flex items-center justify-center p-6 text-sm text-[var(--chalk-dust)]"
      >
        {dict.modals.loading}
      </div>
    );
  }

  const surfaceIntensity = activeSurface === 'work' ? config.workOverrides.minecraftIntensity : 'full';
  const rootStyle = {
    '--chalk-dust-opacity': String(Math.min(0.045, Math.max(0, config.theme.chalkDustOpacity))),
    ...(config.theme.torchWarmthEnabled ? {} : { '--chalk-torch-warmth-opacity': '0' }),
  } as CSSProperties;
  const toggleSound = () => setSoundEnabled((prev) => !prev);
  const allowPortalToastOnWork =
    initialSurfaceRef.current === 'overworld' &&
    hasTransitionedFromOverworld &&
    activeToast?.id === 'portal';

  const spotifyForSurface = activeSurface === 'work' || !config.liveWidgets.spotifyEnabled ? null : liveWidgets.spotify;
  const githubForSurface = config.liveWidgets.githubEnabled ? liveWidgets.github : null;
  const MainTag = isPreview ? 'div' : 'main';

  return (
    <div data-surface={activeSurface} data-intensity={surfaceIntensity} style={rootStyle} className="mc-chalkboard-surface min-h-screen flex flex-col text-[var(--chalk-white)]">
      {!isPreview && (
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:min-h-11 focus:px-4 focus:inline-flex focus:items-center focus:rounded-[var(--radius-voxel)] focus:bg-[var(--mc-torch)] focus:text-[var(--chalk-on-accent)] focus:font-semibold">
          {dict.topbar.skipToContent}
        </a>
      )}
      <TopBar surface={activeSurface} showPortalSwitch={config.theme.showPortalSwitch} onSwitchSurface={handleSwitchSurface} locale={activeLocale} availableLocales={availableLocales} onChangeLocale={handleLocaleChange} onShareProfile={() => openProfileShare('share')} onOpenQr={() => openProfileShare('qr')} soundEnabled={soundEnabled} showSoundToggle={activeSurface === 'overworld' || soundEnabled} onToggleSound={toggleSound} sticky={!isPreview} />
      <MainTag id={isPreview ? 'preview-main-content' : 'main-content'} className="mx-auto w-full max-w-[var(--layout-feed-max-width)] flex-1 px-4 pt-5 pb-4 flex flex-col gap-6 mc-portal-transition">
        <ProfileHeader profile={config.profile} workOverrides={config.workOverrides} surface={activeSurface} locale={activeLocale} />
        <ChalkHotbar socials={visibleSocials} soundEnabled={soundEnabled} onTrackClick={handleHotbarClick} onHotkeyUsed={() => unlockAdvancement('hotbar')} />
        {config.statusEffects.length > 0 && surfaceIntensity !== 'off' && (
          <StatusEffectsBar effects={config.statusEffects} activeEffectId={activeEffectId} locale={activeLocale} label={dict.statusEffects.label} onToggleEffect={setActiveEffectId} />
        )}
        {(spotifyForSurface !== null || githubForSurface !== null) && (
          <Suspense fallback={null}>
            <LiveWidgetsStrip spotify={spotifyForSurface} github={githubForSurface} surface={activeSurface} spotifyMode={config.liveWidgets.spotifyMode} labels={dict.liveWidgets} />
          </Suspense>
        )}
        {visibleSections.length > 0 ? (
          <div className="flex flex-col gap-7">
            {visibleSections.map((section) => (
              <CollectionSection key={section.id} section={section} surface={activeSurface} locale={activeLocale} activeEffectId={activeEffectId} now={referenceNow} handlers={cardHandlers} />
            ))}
          </div>
        ) : (
          <div className="mc-voxel-panel p-6 flex flex-col items-center gap-2 text-center">
            <p className="m-0 mc-display text-2xl text-[var(--chalk-white)]">{activeEffectId ? dict.empty.noFilteredTitle : dict.empty.noLinksTitle}</p>
            <p className="m-0 text-sm text-[var(--chalk-dust)]">{activeEffectId ? dict.empty.noFilteredDesc : dict.empty.noLinksDesc}</p>
            {activeEffectId && (
              <button type="button" onClick={() => setActiveEffectId(null)} className="mt-2 min-h-11 px-4 rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border border-[var(--mc-torch)] text-sm font-semibold cursor-pointer">
                {dict.empty.clearFilterCta}
              </button>
            )}
          </div>
        )}
        <ProfileFooter onShare={() => openProfileShare('share')} onOpenQr={() => openProfileShare('qr')} soundEnabled={soundEnabled} onToggleSound={toggleSound} contactEmail={config.workOverrides.contactEmail} locale={activeLocale} availableLocales={availableLocales} onChangeLocale={handleLocaleChange} />
      </MainTag>
      {activeToast !== null && (
        <Suspense fallback={null}>
          <AdvancementToast advancement={activeToast} surface={activeSurface} allowOnWorkTransition={allowPortalToastOnWork} onDismiss={() => setActiveToast(null)} dismissLabel={dict.advancement.dismiss} />
        </Suspense>
      )}
      {shareState.isOpen && (
        <Suspense fallback={null}>
          <ShareModal isOpen={shareState.isOpen} onClose={() => setShareState((prev) => ({ ...prev, isOpen: false }))} url={shareState.url} title={shareState.title} subtitle={shareState.subtitle} mode={shareState.mode} initialTab={shareState.initialTab} onQrOpened={() => unlockAdvancement('qr')} labels={{ ...dict.share, close: dict.modals.close, copyFailed: dict.errors.copyFailed }} />
        </Suspense>
      )}
      {embedState.isOpen && (
        <Suspense fallback={null}>
          <MediaEmbedModal isOpen={embedState.isOpen} onClose={() => setEmbedState((prev) => ({ ...prev, isOpen: false }))} title={embedState.title} url={embedState.url} fallbackUrl={embedState.fallbackUrl} mediaKind={embedState.mediaKind} textContent={embedState.textContent} labels={{ close: dict.modals.close, mediaSandboxNote: dict.modals.mediaSandboxNote, openProvider: dict.modals.openProvider }} />
        </Suspense>
      )}
      {vaultState.isOpen && (
        <Suspense fallback={null}>
          <VaultViewerModal isOpen={vaultState.isOpen} onClose={() => setVaultState((prev) => ({ ...prev, isOpen: false }))} docId={vaultState.docId} title={vaultState.title} surface={activeSurface} labels={{ ...dict.vault, close: dict.modals.close, retry: dict.errors.retry }} />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return <PublicBioLinkApp />;
}
