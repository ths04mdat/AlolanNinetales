import { useCallback, useEffect, useRef, useState } from 'react';
import type { ThemeConfig } from '../../shared/schema';
import type { PublicSurface } from './apiClient';
import { loadAudioEngine, playChalkTap } from './chalkAudio';
import { buildActionToast, type I18nDict } from './publicAppHelpers';
import type { AdvancementPayload } from '../components/minecraft/AdvancementToast';
import type { MinecraftChatMode } from '../components/minecraft/MinecraftChatLine';

export interface UseSoundscapeParams {
  theme?: ThemeConfig;
  activeSurface: PublicSurface;
  initialSurface: PublicSurface;
  embedModalOpen: boolean;
  isPreview: boolean;
  dict: I18nDict;
  showToast: (payload: AdvancementPayload) => void;
}

const CHAT_AUTO_HIDE_MS = 11000;

function readPrefs(isPreview: boolean): Record<string, unknown> {
  if (isPreview || typeof window === 'undefined') return {};
  try {
    return JSON.parse(window.localStorage.getItem('hwgh_audio_prefs') || '{}') as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function useSoundscape({
  theme,
  activeSurface,
  initialSurface,
  embedModalOpen,
  isPreview,
  dict,
  showToast,
}: UseSoundscapeParams) {
  const prefs = useRef(readPrefs(isPreview)).current;
  const userToggledRef = useRef(typeof prefs.sfxEnabled === 'boolean');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    isPreview || initialSurface === 'work'
      ? false
      : typeof prefs.sfxEnabled === 'boolean'
        ? prefs.sfxEnabled
        : Boolean(theme?.soundDefaultOn),
  );
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [jukeboxOpen, setJukeboxOpen] = useState(false);
  const [hintSeen, setHintSeen] = useState<boolean>(() => Boolean(prefs.hasSeenMusicHint));
  const [chatNotice, setChatNotice] = useState<MinecraftChatMode | null>(null);

  const autoAttemptedRef = useRef(false);
  const userManuallyInteractedRef = useRef(false);
  const chatTimerRef = useRef<number | null>(null);
  const unlockCleanupRef = useRef<(() => void) | null>(null);
  const activeSurfaceRef = useRef(activeSurface);
  const embedModalOpenRef = useRef(embedModalOpen);
  activeSurfaceRef.current = activeSurface;
  embedModalOpenRef.current = embedModalOpen;

  const clearChatTimer = useCallback(() => {
    if (chatTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(chatTimerRef.current);
      chatTimerRef.current = null;
    }
  }, []);

  const clearUnlockListeners = useCallback(() => {
    unlockCleanupRef.current?.();
    unlockCleanupRef.current = null;
  }, []);

  const showPlayingChatNotice = useCallback(() => {
    clearChatTimer();
    setChatNotice('playing');
    if (typeof window !== 'undefined') {
      chatTimerRef.current = window.setTimeout(() => {
        chatTimerRef.current = null;
        setChatNotice(null);
      }, CHAT_AUTO_HIDE_MS);
    }
  }, [clearChatTimer]);

  useEffect(() => {
    if (theme && !userToggledRef.current && initialSurface !== 'work' && !isPreview && theme.soundDefaultOn) {
      setSoundEnabled(true);
    }
  }, [initialSurface, isPreview, theme]);

  useEffect(() => {
    if (
      isPreview ||
      !theme ||
      initialSurface === 'work' ||
      prefs.musicMuted === true ||
      autoAttemptedRef.current
    ) {
      return;
    }
    autoAttemptedRef.current = true;
    let cancelled = false;

    void loadAudioEngine().then(async (m) => {
      if (!m || cancelled || userManuallyInteractedRef.current) return;
      const snap = m.syncFromThemeAndPrefs(theme, false);
      m.setDuckState({ modalOpen: embedModalOpen, workSurface: activeSurface === 'work' });
      const outcome = await m.tryAutoStartSoundscape({
        preset: snap.preset,
        customTrackUrl: theme.ambientAudioUrl,
        volumes: snap.volumes,
      });
      if (cancelled || userManuallyInteractedRef.current) return;

      if (outcome === 'playing') {
        setMusicPlaying(true);
        if (!userToggledRef.current) setSoundEnabled(true);
        showPlayingChatNotice();
        return;
      }

      if (outcome === 'blocked' && typeof window !== 'undefined') {
        setChatNotice('unlock');
        const handleFirstGesture = (event: Event) => {
          const target = event.target instanceof HTMLElement ? event.target : null;
          if (
            target?.closest('[data-slot-key="F"]') ||
            target?.closest('[data-jukebox-trigger="true"]') ||
            (event instanceof KeyboardEvent && (event.key === 'f' || event.key === 'F'))
          ) {
            clearUnlockListeners();
            return;
          }
          clearUnlockListeners();
          if (cancelled || userManuallyInteractedRef.current) return;
          if (activeSurfaceRef.current === 'work') {
            setChatNotice(null);
            return;
          }
          const latestSnap = m.syncFromThemeAndPrefs(theme, false);
          m.setDuckState({
            modalOpen: embedModalOpenRef.current,
            workSurface: false,
          });
          void m
            .startSoundscape({
              preset: latestSnap.preset,
              customTrackUrl: theme.ambientAudioUrl,
              volumes: latestSnap.volumes,
            })
            .then((started) => {
              if (cancelled || !started || userManuallyInteractedRef.current) return;
              setMusicPlaying(true);
              if (!userToggledRef.current) setSoundEnabled(true);
              showPlayingChatNotice();
            });
        };

        window.addEventListener('pointerdown', handleFirstGesture, { capture: true, passive: true });
        window.addEventListener('keydown', handleFirstGesture, { capture: true, passive: true });
        unlockCleanupRef.current = () => {
          window.removeEventListener('pointerdown', handleFirstGesture, { capture: true });
          window.removeEventListener('keydown', handleFirstGesture, { capture: true });
        };
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    activeSurface,
    clearUnlockListeners,
    embedModalOpen,
    initialSurface,
    isPreview,
    prefs.musicMuted,
    showPlayingChatNotice,
    theme,
  ]);

  useEffect(() => {
    if (!isPreview && soundEnabled) void loadAudioEngine().then((m) => m?.syncFromThemeAndPrefs(theme, false));
  }, [isPreview, soundEnabled, theme]);

  useEffect(() => {
    if (!isPreview && musicPlaying) {
      void loadAudioEngine().then((m) => m?.setDuckState({ modalOpen: embedModalOpen, workSurface: activeSurface === 'work' }));
    }
  }, [activeSurface, embedModalOpen, isPreview, musicPlaying]);

  useEffect(
    () =>
      isPreview
        ? undefined
        : () => {
            clearChatTimer();
            clearUnlockListeners();
            void loadAudioEngine().then((m) => m?.stopSoundscape(0.1));
          },
    [clearChatTimer, clearUnlockListeners, isPreview],
  );

  const toggleSound = useCallback(() => {
    userToggledRef.current = true;
    setSoundEnabled((prev) => {
      const next = !prev;
      playChalkTap(next ? 'toggleOn' : 'toggleOff', true);
      if (!next) {
        userManuallyInteractedRef.current = true;
        clearUnlockListeners();
        clearChatTimer();
        setChatNotice(null);
        if (musicPlaying) setMusicPlaying(false);
      }
      void loadAudioEngine().then((m) => {
        if (!isPreview) m?.saveStoredAudioPrefs(next ? { sfxEnabled: true } : { sfxEnabled: false, musicMuted: true });
        if (!next && musicPlaying) m?.stopSoundscape(0.4);
      });
      return next;
    });
  }, [clearChatTimer, clearUnlockListeners, isPreview, musicPlaying]);

  const toggleMusic = useCallback(() => {
    if (isPreview) return;
    userManuallyInteractedRef.current = true;
    clearUnlockListeners();
    clearChatTimer();
    setChatNotice(null);
    if (!hintSeen) setHintSeen(true);
    void loadAudioEngine().then(async (m) => {
      if (!m) return;
      const res = await m.runToggleMusic({
        currentlyPlaying: musicPlaying,
        soundEnabled,
        workSurface: activeSurface === 'work',
        modalOpen: embedModalOpen,
        theme,
        jukeboxDict: dict.jukebox,
      });
      setMusicPlaying(res.playing);
      if (res.enableSfx) { userToggledRef.current = true; setSoundEnabled(true); }
      showToast(buildActionToast(res.playing ? 'nowPlaying' : 'musicPaused', dict, res.trackLabel));
    });
  }, [activeSurface, clearChatTimer, clearUnlockListeners, dict, embedModalOpen, hintSeen, isPreview, musicPlaying, showToast, soundEnabled, theme]);

  const toggleJukebox = useCallback(() => {
    if (!hintSeen) {
      setHintSeen(true);
      if (!isPreview) void loadAudioEngine().then((m) => m?.saveStoredAudioPrefs({ hasSeenMusicHint: true }));
    }
    setJukeboxOpen((prev) => { playChalkTap(prev ? 'modalClose' : 'modalOpen', soundEnabled); return !prev; });
  }, [hintSeen, isPreview, soundEnabled]);

  const onSyncFromPopover = useCallback((playing: boolean, enableSfx?: boolean) => {
    userManuallyInteractedRef.current = true;
    clearUnlockListeners();
    if (!playing) {
      clearChatTimer();
      setChatNotice(null);
    }
    setMusicPlaying(playing);
    if (enableSfx && !soundEnabled) { userToggledRef.current = true; setSoundEnabled(true); }
  }, [clearChatTimer, clearUnlockListeners, soundEnabled]);

  return {
    soundEnabled,
    musicPlaying,
    jukeboxOpen,
    setJukeboxOpen,
    chatNotice: activeSurface === 'overworld' && !isPreview ? chatNotice : null,
    showMusicHint: activeSurface === 'overworld' && !isPreview && !musicPlaying && !hintSeen,
    toggleSound,
    toggleMusic,
    toggleJukebox,
    onSyncFromPopover,
  };
}
