import { useEffect, useRef, useState } from 'react';
import {
  AMBIENT_PRESETS,
  type AmbientPresetId,
} from '../../../shared/audioPresets';
import type { ThemeConfig } from '../../../shared/schema';
import type { PublicSurface } from '../../lib/apiClient';
import {
  playProceduralSfx,
  resolvePresetLabel,
  saveStoredAudioPrefs,
  setDuckState,
  setVolumes,
  startSoundscape,
  switchPreset,
  syncFromThemeAndPrefs,
  type SoundscapeVolumes,
} from '../../lib/audio/audioEngine';
import { useI18n } from '../../lib/i18nContext';
import {
  ChalkCloseIcon,
  ChalkSoundOffIcon,
  ChalkSoundOnIcon,
} from '../common/ChalkIcons';
import { Play } from '../common/ChalkUiIcons';

export interface JukeboxPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  playing: boolean;
  soundEnabled: boolean;
  theme?: ThemeConfig;
  activeSurface: PublicSurface;
  embedModalOpen: boolean;
  onTogglePlay: () => void;
  onToggleSound: () => void;
  onPlaybackSync: (playing: boolean, enableSfx?: boolean) => void;
  onOpenOfficialOst?: () => void;
}

/**
 * Lazy-loaded Pastel Chalk Stained-Glass Jukebox Soundscape Mixer anchored above the Hotbar.
 * Talks directly to the lazy Web Audio engine so zero mixer code enters the initial bundle.
 */
export function JukeboxPopover({
  isOpen,
  onClose,
  playing,
  soundEnabled,
  theme,
  activeSurface,
  embedModalOpen,
  onTogglePlay,
  onToggleSound,
  onPlaybackSync,
  onOpenOfficialOst,
}: JukeboxPopoverProps) {
  const dict = useI18n();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const jukebox = dict.jukebox;

  const initialSnap = useRef(syncFromThemeAndPrefs(theme, false));
  const [activePreset, setActivePreset] = useState<AmbientPresetId>(initialSnap.current.preset);
  const [volumes, setLocalVolumes] = useState<SoundscapeVolumes>(initialSnap.current.volumes);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target || panelRef.current?.contains(target)) return;
      if (target.closest('[data-jukebox-trigger="true"]')) return;
      onClose();
    };
    window.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSelectPreset = (preset: AmbientPresetId) => {
    setActivePreset(preset);
    saveStoredAudioPrefs({ preset, hasSeenMusicHint: true, musicMuted: false });
    playProceduralSfx('glass');

    void (async () => {
      if (playing) {
        await switchPreset(preset, theme?.ambientAudioUrl);
        return;
      }
      setDuckState({ modalOpen: embedModalOpen, workSurface: activeSurface === 'work' });
      const started = await startSoundscape({
        preset,
        customTrackUrl: theme?.ambientAudioUrl,
        volumes,
      });
      if (started) {
        if (!soundEnabled) saveStoredAudioPrefs({ sfxEnabled: true });
        onPlaybackSync(true, true);
      }
    })();
  };

  const handleChangeVolume = (channel: keyof SoundscapeVolumes, raw: number) => {
    const value = Math.min(1, Math.max(0, Math.round(raw * 100) / 100));
    setLocalVolumes((prev) => ({ ...prev, [channel]: value }));
    setVolumes({ [channel]: value });
    saveStoredAudioPrefs(
      channel === 'music'
        ? { musicVolume: value }
        : channel === 'nature'
          ? { natureVolume: value }
          : { sfxVolume: value },
    );
  };

  const activeTitle = resolvePresetLabel(activePreset, jukebox, theme?.ambientAudioTitle);

  return (
    <section
      ref={panelRef}
      role="dialog"
      aria-label={jukebox.title}
      data-jukebox-popover="true"
      className="mc-jukebox-popover fixed bottom-[7.8rem] sm:bottom-[8.4rem] left-1/2 -translate-x-1/2 z-50 w-[min(372px,calc(100vw-20px))] p-4 flex flex-col gap-3.5 text-[var(--chalk-white)]"
    >
      <div className="flex items-center gap-3 pb-2.5 border-b border-[var(--chalk-line)]">
        <span aria-hidden="true" data-size="sm" className="mc-item-frame-mini w-11 h-11 shrink-0">
          <img
            src="/assets/chalk/motifs/jukebox-disc.webp"
            alt=""
            className={`w-full h-full object-contain select-none ${playing ? 'mc-disc-spinning' : ''}`.trim()}
          />
        </span>

        <div className="min-w-0 flex-1">
          <p className="m-0 mc-display text-xl leading-tight text-[var(--chalk-white)] truncate">
            {jukebox.title}
          </p>
          <p className="m-0 mc-mono text-[11px] text-[var(--mc-diamond)] truncate">
            {playing ? jukebox.playingNow.replace('{track}', activeTitle) : activeTitle}
          </p>
        </div>

        <button
          type="button"
          aria-pressed={playing}
          aria-label={playing ? dict.hotbar.musicPause : dict.hotbar.musicPlay}
          onClick={onTogglePlay}
          className={`min-w-11 min-h-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer transition-colors ${
            playing
              ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)]'
              : 'bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[var(--chalk-border)] hover:border-[var(--mc-torch)]'
          }`}
        >
          <Play className="w-3.5 h-3.5 shrink-0" weight="fill" aria-hidden="true" />
          <span>{playing ? jukebox.pause : jukebox.play}</span>
        </button>

        <button
          type="button"
          aria-label={dict.modals.close}
          onClick={onClose}
          className="min-w-11 min-h-11 inline-flex items-center justify-center shrink-0 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] cursor-pointer transition-colors"
        >
          <ChalkCloseIcon className="w-4 h-4" aria-hidden={true} />
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="mc-mono text-[11px] uppercase tracking-wider text-[var(--chalk-faint)]">
          {jukebox.moodsLabel}
        </span>
        <div role="radiogroup" aria-label={jukebox.moodsLabel} className="grid grid-cols-2 gap-1.5">
          {AMBIENT_PRESETS.map((preset) => {
            const selected = activePreset === preset.id;
            const label = resolvePresetLabel(preset.id, jukebox, theme?.ambientAudioTitle);
            return (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => handleSelectPreset(preset.id)}
                className={`min-h-11 px-2.5 py-1.5 text-left text-xs font-semibold rounded-[var(--radius-voxel)] border-[1.5px] cursor-pointer transition-colors truncate ${
                  selected
                    ? 'mc-stained-chip mc-glass-amber border-[var(--mc-torch)] text-[var(--mc-torch)]'
                    : 'bg-[var(--chalk-tile)] border-[var(--chalk-line)] text-[var(--chalk-white)] hover:border-[var(--chalk-border)]'
                }`}
              >
                <span className="relative z-[1] block truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="jukebox-vol-music" className="text-xs font-semibold text-[var(--chalk-dust)]">
            {jukebox.melodyVolume}
          </label>
          <span className="mc-mono mc-tabular text-[11px] text-[var(--mc-torch)]">
            {Math.round(volumes.music * 100)}%
          </span>
        </div>
        <input
          id="jukebox-vol-music"
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volumes.music}
          onChange={(e) => handleChangeVolume('music', Number(e.target.value))}
          className="mc-audio-slider min-h-8 w-full cursor-pointer"
        />

        <div className="flex items-center justify-between gap-2">
          <label htmlFor="jukebox-vol-nature" className="text-xs font-semibold text-[var(--chalk-dust)]">
            {jukebox.natureVolume}
          </label>
          <span className="mc-mono mc-tabular text-[11px] text-[var(--mc-emerald)]">
            {Math.round(volumes.nature * 100)}%
          </span>
        </div>
        <input
          id="jukebox-vol-nature"
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volumes.nature}
          onChange={(e) => handleChangeVolume('nature', Number(e.target.value))}
          className="mc-audio-slider min-h-8 w-full cursor-pointer"
        />

        <div className="flex items-center justify-between gap-2">
          <label htmlFor="jukebox-vol-sfx" className="text-xs font-semibold text-[var(--chalk-dust)]">
            {jukebox.sfxVolume}
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => playProceduralSfx('glass')}
              className="min-h-8 px-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--chalk-line)] hover:border-[var(--mc-diamond)] text-[11px] font-semibold text-[var(--mc-diamond)] cursor-pointer"
            >
              {jukebox.testSfx}
            </button>
            <span className="mc-mono mc-tabular text-[11px] text-[var(--mc-diamond)] w-9 text-right">
              {Math.round(volumes.sfx * 100)}%
            </span>
          </div>
        </div>
        <input
          id="jukebox-vol-sfx"
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volumes.sfx}
          onChange={(e) => handleChangeVolume('sfx', Number(e.target.value))}
          className="mc-audio-slider min-h-8 w-full cursor-pointer"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--chalk-line)]">
        <button
          type="button"
          aria-pressed={soundEnabled}
          onClick={onToggleSound}
          className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold text-[var(--chalk-white)] cursor-pointer"
        >
          {soundEnabled ? (
            <ChalkSoundOnIcon className="w-4 h-4 text-[var(--mc-torch)] shrink-0" aria-hidden={true} />
          ) : (
            <ChalkSoundOffIcon className="w-4 h-4 text-[var(--chalk-dust)] shrink-0" aria-hidden={true} />
          )}
          <span>{soundEnabled ? dict.topbar.soundOn : dict.topbar.soundOff}</span>
        </button>

        {onOpenOfficialOst && (
          <button
            type="button"
            onClick={onOpenOfficialOst}
            className="mc-stained-chip mc-glass-soul min-h-11 px-3 inline-flex items-center gap-1.5 rounded-[var(--radius-voxel)] text-xs font-semibold text-[var(--mc-diamond)] hover:border-[var(--mc-torch)] cursor-pointer"
          >
            <span className="relative z-[1]">{dict.hotbar.openOfficialOst}</span>
          </button>
        )}
      </div>

      <p className="m-0 text-[10px] text-center text-[var(--chalk-faint)]">
        {jukebox.copyrightNote}
      </p>
    </section>
  );
}
