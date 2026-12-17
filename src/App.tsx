import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ContentItemRenderer, triggerFileDownload } from './components/cards/ContentItemRenderer';
import { ProfileHeader } from './components/header/ProfileHeader';
import { TopBar } from './components/header/TopBar';
import { DesktopQrWidget } from './components/layout/DesktopQrWidget';
import { ProfileFooter } from './components/layout/ProfileFooter';
import { AlolanAboutModal } from './components/modals/AlolanAboutModal';
import { FollowersModal } from './components/modals/FollowersModal';
import { MediaEmbedModal } from './components/modals/MediaEmbedModal';
import { ShareModal } from './components/modals/ShareModal';
import { StudioDraftBar } from './components/studio/StudioDraftBar';
import { StudioDrawer } from './components/studio/StudioDrawer';
import { AlolanAtmosphere } from './components/theme/AlolanAtmosphere';
import seedConfigJson from './data/profile.config.json';
import { computeConfigFingerprint, computeTotalFollowers } from './lib/configValidation';
import {
  clearDraft,
  resolveActiveConfig,
  saveDraft,
  setStudioUnlocked,
  type ResolvedActiveConfig,
} from './lib/draftStorage';
import type { LinkItem, ProfileConfig } from './types/config';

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

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document === 'undefined' || typeof document.execCommand !== 'function') {
    return false;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.opacity = '0';

  try {
    document.body.appendChild(textarea);
    textarea.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    textarea.parentNode?.removeChild(textarea);
  }
}

/**
 * Root Alolan Ninetales Buttercream Aurora bio-link application.
 * Public visitors see the clean deployed config; the owner can unlock the hidden
 * PBKDF2-SHA256 Studio to preview local drafts and export `profile.config.json`.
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
  const configSnowDefault =
    activeConfig.theme.snowEnabled && activeConfig.theme.snowIntensity !== 'off';
  const [visitorSnowOverride, setVisitorSnowOverride] = useState<boolean | null>(null);
  const prevConfigSnowDefaultRef = useRef(configSnowDefault);

  useEffect(() => {
    if (prevConfigSnowDefaultRef.current !== configSnowDefault) {
      prevConfigSnowDefaultRef.current = configSnowDefault;
      setVisitorSnowOverride(null);
    }
  }, [configSnowDefault]);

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

  const effectiveSnowEnabled =
    !prefersReducedMotion && (visitorSnowOverride ?? configSnowDefault);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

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
    return () => {
      if (toastTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const fallbackTitle = `${activeConfig.profile.displayName} (@${activeConfig.profile.handle})`;
    document.title = activeConfig.profile.pageTitle?.trim() || fallbackTitle;
  }, [
    activeConfig.profile.displayName,
    activeConfig.profile.handle,
    activeConfig.profile.pageTitle,
  ]);

  const handleToggleSnow = useCallback(() => {
    if (prefersReducedMotion) {
      showToast('Snowfall stays off while Reduced Motion is enabled');
      return;
    }
    setVisitorSnowOverride((prev) => !(prev ?? configSnowDefault));
  }, [configSnowDefault, prefersReducedMotion, showToast]);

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
    const formatted = `${JSON.stringify(activeConfig, null, 2)}\n`;
    triggerFileDownload('profile.config.json', 'application/json;charset=utf-8', formatted);
    showToast('Downloaded profile.config.json');
  }, [activeConfig, showToast]);

  const handleCopyJson = useCallback(() => {
    const formatted = `${JSON.stringify(activeConfig, null, 2)}\n`;
    void copyTextToClipboard(formatted).then((ok) => {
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

  const totalFollowers = useMemo(() => computeTotalFollowers(activeConfig), [activeConfig]);
  const pageUrl =
    typeof window !== 'undefined' && window.location?.href
      ? window.location.href
      : 'https://ths04mdat.github.io/';

  return (
    <div className="relative min-h-screen">
      <AlolanAtmosphere snowEnabled={effectiveSnowEnabled} />

      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed top-5 left-1/2 -translate-x-1/2 z-[60] px-4 w-full max-w-[420px] flex justify-center"
      >
        {toastMessage && (
          <div
            role="status"
            className="an-modal-enter px-4 py-2 rounded-full border border-[rgba(216,198,152,0.95)] bg-[#FFFDF4]/95 backdrop-blur-md shadow-[0_10px_28px_rgba(64,52,32,0.16)] text-[13px] font-medium text-[var(--ink-primary)] text-center"
          >
            {toastMessage}
          </div>
        )}
      </div>

      <main className="relative z-10 min-h-screen flex flex-col items-center sm:pt-10 sm:pb-14 sm:px-4">
        <div className="an-card-shell relative overflow-hidden w-full max-w-[580px] min-h-screen sm:min-h-0 flex flex-col">
          <TopBar
            onOpenAbout={() => setIsAboutOpen(true)}
            onOpenShare={() => handleOpenProfileShare('share')}
          />

          <ProfileHeader
            profile={activeConfig.profile}
            socials={activeConfig.socials}
            totalFollowers={totalFollowers}
            onOpenFollowers={() => setIsFollowersOpen(true)}
          />

          <div className="px-3.5 sm:px-7 pb-8 flex-1 flex flex-col justify-between">
            <div className="flex flex-col gap-7">
              {activeConfig.sections.map((section) => {
                const visibleItems = section.items.filter((item) => item.enabled !== false);
                if (visibleItems.length === 0 && !isUnlocked && section.items.length > 0) {
                  return null;
                }
                const headingId = `section-heading-${section.id}`;
                const hasTitle = section.title.trim().length > 0;

                return (
                  <section
                    key={section.id}
                    aria-labelledby={hasTitle ? headingId : undefined}
                    className="flex flex-col gap-[14px]"
                  >
                    {hasTitle && (
                      <h3
                        id={headingId}
                        className="text-[14px] sm:text-[16px] font-bold text-center text-[var(--ink-primary)] tracking-[-0.01em] pt-1"
                      >
                        {section.title}
                      </h3>
                    )}

                    <div className="flex flex-col gap-[14px]">
                      {visibleItems.map((item) => (
                        <ContentItemRenderer
                          key={item.id}
                          item={item}
                          fallbackOwnerName={activeConfig.profile.displayName}
                          onOpenEmbed={setMediaModalItem}
                          onOpenFilePreview={setMediaModalItem}
                          onShare={handleOpenLinkShare}
                          onCopyToast={showToast}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>

            <ProfileFooter
              displayName={activeConfig.profile.displayName}
              snowEnabled={effectiveSnowEnabled}
              onOpenShare={() => handleOpenProfileShare('share')}
              onOpenQr={() => handleOpenProfileShare('qr')}
              onToggleSnow={handleToggleSnow}
              onOpenAbout={() => setIsAboutOpen(true)}
            />
          </div>
        </div>
      </main>

      {activeConfig.theme.showQrWidget !== false && <DesktopQrWidget url={pageUrl} />}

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
        profile={activeConfig.profile}
        followers={activeConfig.followers}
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
        profile={activeConfig.profile}
        item={shareModalState.item}
        pageUrl={pageUrl}
        initialTab={shareModalState.initialTab}
        onClose={() => setShareModalState((prev) => ({ ...prev, isOpen: false }))}
        onToast={showToast}
      />

      <AlolanAboutModal
        isOpen={isAboutOpen}
        profile={activeConfig.profile}
        studioAuth={activeConfig.studioAuth}
        snowEnabled={effectiveSnowEnabled}
        isUnlocked={isUnlocked}
        onToggleSnow={handleToggleSnow}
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
