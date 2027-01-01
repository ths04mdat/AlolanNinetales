import { useCallback, useEffect, useRef, useState } from 'react';
import type { ThemeConfig } from '../../shared/schema';
import type { PublicSurface } from './apiClient';
import { loadAudioEngine, playChalkTap } from './chalkAudio';
import { buildActionToast, type I18nDict } from './publicAppHelpers';
import type { AdvancementPayload } from '../components/minecraft/AdvancementToast';

export interface UseSoundscapeParams {
  theme?: ThemeConfig;
  activeSurface: PublicSurface;
  initialSurface: PublicSurface;
  embedModalOpen: boolean;
  isPreview: boolean;
  dict: I18nDict;
  showToast: (payload: AdvancementPayload) => void;
}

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

  useEffect(() => {
    if (theme && !userToggledRef.current && initialSurface !== 'work' && !isPreview && theme.soundDefaultOn) {
      setSoundEnabled(true);
    }
  }, [initialSurface, isPreview, theme]);

  useEffect(() => {
    if (!isPreview && soundEnabled) void loadAudioEngine().then((m) => m?.syncFromThemeAndPrefs(theme, false));
  }, [isPreview, soundEnabled, theme]);

  useEffect(() => {
    if (!isPreview && musicPlaying) {
      void loadAudioEngine().then((m) => m?.setDuckState({ modalOpen: embedModalOpen, workSurface: activeSurface === 'work' }));
    }
  }, [activeSurface, embedModalOpen, isPreview, musicPlaying]);

  useEffect(() => (isPreview ? undefined : () => { void loadAudioEngine().then((m) => m?.stopSoundscape(0.1)); }), [isPreview]);

  const toggleSound = useCallback(() => {
    userToggledRef.current = true;
    setSoundEnabled((prev) => {
      const next = !prev;
      playChalkTap(next ? 'toggleOn' : 'toggleOff', true);
      if (!next && musicPlaying) setMusicPlaying(false);
      void loadAudioEngine().then((m) => {
        if (!isPreview) m?.saveStoredAudioPrefs({ sfxEnabled: next });
        if (!next && musicPlaying) m?.stopSoundscape(0.4);
      });
      return next;
    });
  }, [isPreview, musicPlaying]);

  const toggleMusic = useCallback(() => {
    if (isPreview) return;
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
  }, [activeSurface, dict, embedModalOpen, hintSeen, isPreview, musicPlaying, showToast, soundEnabled, theme]);

  const toggleJukebox = useCallback(() => {
    if (!hintSeen) {
      setHintSeen(true);
      if (!isPreview) void loadAudioEngine().then((m) => m?.saveStoredAudioPrefs({ hasSeenMusicHint: true }));
    }
    setJukeboxOpen((prev) => { playChalkTap(prev ? 'modalClose' : 'modalOpen', soundEnabled); return !prev; });
  }, [hintSeen, isPreview, soundEnabled]);

  const onSyncFromPopover = useCallback((playing: boolean, enableSfx?: boolean) => {
    setMusicPlaying(playing);
    if (enableSfx && !soundEnabled) { userToggledRef.current = true; setSoundEnabled(true); }
  }, [soundEnabled]);

  return {
    soundEnabled,
    musicPlaying,
    jukeboxOpen,
    setJukeboxOpen,
    showMusicHint: activeSurface === 'overworld' && !isPreview && !musicPlaying && !hintSeen,
    toggleSound,
    toggleMusic,
    toggleJukebox,
    onSyncFromPopover,
  };
}
