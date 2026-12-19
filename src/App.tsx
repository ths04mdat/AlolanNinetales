import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { triggerFileDownload } from './components/cards/ContentItemRenderer';
import { ProfileHeader } from './components/header/ProfileHeader';
import { TopBar } from './components/header/TopBar';
import { CollectionSection } from './components/layout/CollectionSection';
import { DesktopQrWidget } from './components/layout/DesktopQrWidget';
import { ProfileFooter } from './components/layout/ProfileFooter';
import { FollowersModal } from './components/modals/FollowersModal';
import { MediaEmbedModal } from './components/modals/MediaEmbedModal';
import { ShareModal } from './components/modals/ShareModal';
import { StationPassModal } from './components/modals/StationPassModal';
import { StudioDraftBar } from './components/studio/StudioDraftBar';
import { StudioDrawer } from './components/studio/StudioDrawer';
import { ResshaAtmosphere } from './components/theme/ResshaAtmosphere';
import seedConfigJson from './data/profile.config.json';
import { copyTextToClipboard } from './lib/clipboard';
import {
  computeConfigFingerprint,
  computeTotalFollowers,
  resolveAtmosphereSettings,
  validateProfileConfig,
} from './lib/configValidation';
import {
  clearDraft,
  resolveActiveConfig,
  saveDraft,
  setStudioUnlocked,
  type ResolvedActiveConfig,
} from './lib/draftStorage';
import { DEFAULT_SITE_URL } from './lib/siteUrl';
import { applyLiveSyncToConfig, fetchLiveSyncSnapshot } from './lib/socialSync';
import type { LinkItem, LiveSyncEntry, ProfileConfig } from './types/config';

export interface AppProps {
  deployedConfig?: ProfileConfig;
}

interface ShareModalState {
  isOpen: boolean;
  mode: 'profile' | 'link';
  item?: LinkItem;
  initialTab: 'share' | 'qr';
}

const DEFAULT_DEPLOYED_CONFIG = seedConfigJson as ProfileConfig;
const TOAST_DURATION_MS = 3000;

function readReducedMotionPreference(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
  } catch {
    return false;
  }
}

/**
 * Root ToQGer Rainbow Line — Pastel Express bio-link application.
 * Public visitors see the clean deployed station; the owner can unlock the hidden
 * PBKDF2-SHA256 Rainbow Line Studio to preview local drafts and export `profile.config.json`.
 */
export function App({ deployedConfig = DEFAULT_DEPLOYED_CONFIG }: AppProps) {
  const deployedFingerprint = useMemo(
    () => computeConfigFingerprint(deployedConfig),
    [deployedConfig],
  );

  const [resolution, setResolution] = useState<ResolvedActiveConfig>(() =>
    resolveActiveConfig(deployedConfig),
  );
  const prevDeployedConfigRef = useRef(deployedConfig);

  useEffect(() => {
    if (prevDeployedConfigRef.current !== deployedConfig) {
      prevDeployedConfigRef.current = deployedConfig;
      setResolution(resolveActiveConfig(deployedConfig));
    }
  }, [deployedConfig]);

  const { activeConfig, hasDraft, hasConflict, isUnlocked } = resolution;

  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isFollowersOpen, setIsFollowersOpen] = useState(false);
  const [mediaModalItem, setMediaModalItem] = useState<LinkItem | null>(null);
  const [shareModalState, setShareModalState] = useState<ShareModalState>({
    isOpen: false,
    mode: 'profile',
    initialTab: 'share',
  });

  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(
    readReducedMotionPreference,
  );
  const resolvedAtmosphere = resolveAtmosphereSettings(activeConfig.theme);
  const configAtmosphereDefault =
    resolvedAtmosphere.enabled && resolvedAtmosphere.intensity !== 'off';
  const [visitorAtmosphereOverride, setVisitorAtmosphereOverride] = useState<boolean | null>(null);
  const prevConfigAtmosphereDefaultRef = useRef(configAtmosphereDefault);

  useEffect(() => {
    if (prevConfigAtmosphereDefaultRef.current !== configAtmosphereDefault) {
      prevConfigAtmosphereDefaultRef.current = configAtmosphereDefault;
      setVisitorAtmosphereOverride(null);
    }
  }, [configAtmosphereDefault]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!mediaQuery) {
      return;
    }

    setPrefersReducedMotion(Boolean(mediaQuery.matches));

    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }

    if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleChange);
      return () => mediaQuery.removeListener(handleChange);
    }
  }, []);

  const effectiveAtmosphereEnabled =
    !prefersReducedMotion && (visitorAtmosphereOverride ?? configAtmosphereDefault);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);
  const [liveSyncSnapshot, setLiveSyncSnapshot] = useState<Record<string, LiveSyncEntry> | null>(
    null,
  );
  const hasLiveSnapshotRef = useRef(false);
  hasLiveSnapshotRef.current = liveSyncSnapshot !== null;
  const latestActiveConfigRef = useRef(activeConfig);
  latestActiveConfigRef.current = activeConfig;

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (typeof window === 'undefined') return;
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, TOAST_DURATION_MS);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (toastTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const autoSyncEnabled = activeConfig.syncSettings?.autoSyncOnLoad !== false;
  const syncTriggerSignature = useMemo(
    () =>
      JSON.stringify({
        autoSyncEnabled,
        staticSyncPath: activeConfig.syncSettings?.staticSyncPath ?? '',
        customSyncEndpoint: activeConfig.syncSettings?.customSyncEndpoint ?? '',
        profileRef: activeConfig.profile.connectedAvatar ?? null,
        followerRefs: activeConfig.followers.map((f) => f.connectedAccount ?? null),
        itemRefs: activeConfig.sections.flatMap((s) =>
          s.items.map((i) => i.connectedAccount ?? null),
        ),
      }),
    [activeConfig, autoSyncEnabled],
  );

  useEffect(() => {
    if (!autoSyncEnabled) {
      if (hasLiveSnapshotRef.current) {
        setLiveSyncSnapshot(null);
      }
      return;
    }

    if (typeof fetch !== 'function') {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    void fetchLiveSyncSnapshot(latestActiveConfigRef.current, controller.signal)
      .then((snapshot) => {
        if (cancelled || controller.signal.aborted || !isMountedRef.current) return;
        if (Object.keys(snapshot).length > 0) {
          setLiveSyncSnapshot(snapshot);
        } else if (hasLiveSnapshotRef.current) {
          setLiveSyncSnapshot(null);
        }
      })
      .catch(() => {
        // Silently preserve vendored fallback assets and seeded follower counts.
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [autoSyncEnabled, syncTriggerSignature]);

  const syncedConfig = useMemo(() => {
    if (!autoSyncEnabled || !liveSyncSnapshot) {
      return activeConfig;
    }
    return applyLiveSyncToConfig(activeConfig, liveSyncSnapshot);
  }, [activeConfig, autoSyncEnabled, liveSyncSnapshot]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const fallbackTitle = `${syncedConfig.profile.displayName} (@${syncedConfig.profile.handle})`;
    document.title = syncedConfig.profile.pageTitle?.trim() || fallbackTitle;
  }, [
    syncedConfig.profile.displayName,
    syncedConfig.profile.handle,
    syncedConfig.profile.pageTitle,
  ]);

  const handleToggleAtmosphere = useCallback(() => {
    if (prefersReducedMotion) {
      showToast('Imagination Steam stays off while Reduced Motion is enabled');
      return;
    }
    setVisitorAtmosphereOverride((prev) => !(prev ?? configAtmosphereDefault));
  }, [configAtmosphereDefault, prefersReducedMotion, showToast]);

  const handleStudioChangeConfig = useCallback(
    (nextConfig: ProfileConfig) => {
      if (!isUnlocked) return;
      saveDraft(nextConfig, deployedFingerprint);
      setResolution({
        activeConfig: nextConfig,
        hasDraft: true,
        hasConflict: false,
        isUnlocked: true,
      });
    },
    [deployedFingerprint, isUnlocked],
  );

  const handleUnlockSuccess = useCallback(() => {
    setStudioUnlocked(true);
    const next = resolveActiveConfig(deployedConfig);
    setResolution(next);
    setIsAboutOpen(false);
    if (next.hasConflict) {
      setIsStudioOpen(false);
      showToast('Live site was updated — choose Keep Draft or Load Live Config');
    } else {
      setIsStudioOpen(true);
    }
  }, [deployedConfig, showToast]);

  const handleLockStudio = useCallback(() => {
    setStudioUnlocked(false);
    setIsStudioOpen(false);
    setResolution(resolveActiveConfig(deployedConfig));
    showToast('Studio locked — public view restored');
  }, [deployedConfig, showToast]);

  const handleDiscardDraft = useCallback(() => {
    clearDraft();
    setResolution((prev) => ({
      activeConfig: deployedConfig,
      hasDraft: false,
      hasConflict: false,
      isUnlocked: prev.isUnlocked,
    }));
    showToast('Discarded local draft — reverted to live config');
  }, [deployedConfig, showToast]);

  const handleKeepDraftOnConflict = useCallback(() => {
    saveDraft(activeConfig, deployedFingerprint);
    setResolution((prev) => ({
      ...prev,
      hasDraft: true,
      hasConflict: false,
    }));
    showToast('Kept local Studio draft');
  }, [activeConfig, deployedFingerprint, showToast]);

  const handleLoadLiveOnConflict = useCallback(() => {
    clearDraft();
    setResolution((prev) => ({
      activeConfig: deployedConfig,
      hasDraft: false,
      hasConflict: false,
      isUnlocked: prev.isUnlocked,
    }));
    showToast('Loaded live deployed config');
  }, [deployedConfig, showToast]);

  const handleExportJson = useCallback(() => {
    const validation = validateProfileConfig(activeConfig);
    if (!validation.ok) {
      showToast(`Cannot export invalid config: ${validation.errors[0]}`);
      return;
    }
    const formatted = `${JSON.stringify(activeConfig, null, 2)}\n`;
    triggerFileDownload('profile.config.json', 'application/json;charset=utf-8', formatted);
    showToast('Downloaded profile.config.json');
  }, [activeConfig, showToast]);

  const handleCopyJson = useCallback(() => {
    const validation = validateProfileConfig(activeConfig);
    if (!validation.ok) {
      showToast(`Cannot copy invalid config: ${validation.errors[0]}`);
      return;
    }
    const formatted = `${JSON.stringify(activeConfig, null, 2)}\n`;
    void copyTextToClipboard(formatted).then((ok) => {
      if (!isMountedRef.current) return;
      showToast(
        ok ? 'Copied profile.config.json to clipboard' : 'Unable to copy JSON to clipboard',
      );
    });
  }, [activeConfig, showToast]);

  const handleOpenProfileShare = useCallback((initialTab: 'share' | 'qr' = 'share') => {
    setShareModalState({
      isOpen: true,
      mode: 'profile',
      initialTab,
    });
  }, []);

  const handleOpenLinkShare = useCallback((item: LinkItem) => {
    setShareModalState({
      isOpen: true,
      mode: 'link',
      item,
      initialTab: 'share',
    });
  }, []);

  const totalFollowers = useMemo(() => computeTotalFollowers(syncedConfig), [syncedConfig]);
  const pageUrl =
    typeof window !== 'undefined' && window.location?.href
      ? window.location.href
      : DEFAULT_SITE_URL;

  const syncedAtmosphere = resolveAtmosphereSettings(syncedConfig.theme);
  const effectiveAtmosphereIntensity: 'subtle' | 'gentle' | 'off' = !effectiveAtmosphereEnabled
    ? 'off'
    : syncedAtmosphere.intensity === 'off'
      ? 'subtle'
      : syncedAtmosphere.intensity;

  return (
    <div className="relative min-h-screen">
      <ResshaAtmosphere
        atmosphereEnabled={effectiveAtmosphereEnabled}
        atmosphereIntensity={effectiveAtmosphereIntensity}
      />

      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed top-5 left-1/2 -translate-x-1/2 z-[60] px-4 w-full max-w-[420px] flex justify-center"
      >
        {toastMessage && (
          <div
            role="status"
            className="tq-modal-enter px-4 py-2 rounded-full border border-[var(--color-border-default)] bg-[#FFFDF6]/95 backdrop-blur-md shadow-[0_10px_28px_rgba(92,70,36,0.16)] text-[13px] font-medium text-[var(--ink-primary)] text-center"
          >
            {toastMessage}
          </div>
        )}
      </div>

      <main className="relative z-10 min-h-screen flex flex-col items-center sm:pt-10 sm:pb-14 sm:px-4">
        <div className="tq-card-shell relative overflow-hidden w-full max-w-[580px] min-h-screen sm:min-h-0 flex flex-col">
          <div aria-hidden="true" className="tq-rainbow-ribbon shrink-0" />

          <TopBar
            onOpenAbout={() => setIsAboutOpen(true)}
            onOpenShare={() => handleOpenProfileShare('share')}
          />

          <ProfileHeader
            profile={syncedConfig.profile}
            socials={syncedConfig.socials}
            totalFollowers={totalFollowers}
            onOpenFollowers={() => setIsFollowersOpen(true)}
          />

          <div className="px-3.5 sm:px-7 pb-8 flex-1 flex flex-col justify-between">
            <div className="flex flex-col gap-7">
              {syncedConfig.sections.map((section, sIdx) => (
                <CollectionSection
                  key={section.id}
                  section={section}
                  sectionIndex={sIdx}
                  fallbackOwnerName={syncedConfig.profile.displayName}
                  isUnlocked={isUnlocked}
                  onOpenEmbed={setMediaModalItem}
                  onOpenFilePreview={setMediaModalItem}
                  onShare={handleOpenLinkShare}
                  onCopyToast={showToast}
                />
              ))}
            </div>

            <ProfileFooter
              displayName={syncedConfig.profile.displayName}
              atmosphereEnabled={effectiveAtmosphereEnabled}
              onOpenShare={() => handleOpenProfileShare('share')}
              onOpenQr={() => handleOpenProfileShare('qr')}
              onToggleAtmosphere={handleToggleAtmosphere}
              onOpenAbout={() => setIsAboutOpen(true)}
            />
          </div>
        </div>
      </main>

      {syncedConfig.theme.showQrWidget !== false && <DesktopQrWidget url={pageUrl} />}

      {isUnlocked && (
        <>
          <StudioDraftBar
            hasDraft={hasDraft}
            hasConflict={hasConflict}
            onOpenStudio={() => setIsStudioOpen(true)}
            onExportJson={handleExportJson}
            onDiscardDraft={handleDiscardDraft}
            onKeepDraftOnConflict={handleKeepDraftOnConflict}
            onLoadLiveOnConflict={handleLoadLiveOnConflict}
            onLockStudio={handleLockStudio}
          />

          <StudioDrawer
            isOpen={isStudioOpen}
            config={activeConfig}
            onChangeConfig={handleStudioChangeConfig}
            onExportJson={handleExportJson}
            onCopyJson={handleCopyJson}
            onImportConfig={handleStudioChangeConfig}
            onDiscardDraft={handleDiscardDraft}
            onLockStudio={handleLockStudio}
            onClose={() => setIsStudioOpen(false)}
            onToast={showToast}
          />
        </>
      )}

      <FollowersModal
        isOpen={isFollowersOpen}
        profile={syncedConfig.profile}
        followers={syncedConfig.followers}
        totalFollowers={totalFollowers}
        onClose={() => setIsFollowersOpen(false)}
      />

      <MediaEmbedModal
        isOpen={mediaModalItem !== null}
        item={mediaModalItem}
        onClose={() => setMediaModalItem(null)}
        onShare={handleOpenLinkShare}
      />

      <ShareModal
        isOpen={shareModalState.isOpen}
        mode={shareModalState.mode}
        profile={syncedConfig.profile}
        item={shareModalState.item}
        pageUrl={pageUrl}
        initialTab={shareModalState.initialTab}
        onClose={() => setShareModalState((prev) => ({ ...prev, isOpen: false }))}
        onToast={showToast}
      />

      <StationPassModal
        isOpen={isAboutOpen}
        profile={syncedConfig.profile}
        studioAuth={activeConfig.studioAuth}
        atmosphereEnabled={effectiveAtmosphereEnabled}
        isUnlocked={isUnlocked}
        onToggleAtmosphere={handleToggleAtmosphere}
        onUnlockSuccess={handleUnlockSuccess}
        onOpenStudio={() => {
          setIsAboutOpen(false);
          setIsStudioOpen(true);
        }}
        onClose={() => setIsAboutOpen(false)}
      />
    </div>
  );
}

export default App;
