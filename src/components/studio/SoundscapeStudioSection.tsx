import { useEffect, useRef, useState } from 'react';
import { Play, SpeakerHigh, Stop, UploadSimple } from '@phosphor-icons/react';
import {
  AMBIENT_PRESETS,
  DEFAULT_AMBIENT_PRESET,
  DEFAULT_AUDIO_MIX,
  type AmbientPresetId,
} from '../../../shared/audioPresets';
import type { SiteConfig } from '../../../shared/schema';
import { playChalkTap } from '../../lib/chalkAudio';
import { uploadStudioMedia } from '../../lib/studioApiClient';

export interface SoundscapeStudioSectionProps {
  config: SiteConfig;
  onChangeConfig: (nextOrUpdater: SiteConfig | ((prev: SiteConfig) => SiteConfig)) => void;
}

const FIELD =
  'min-h-11 w-full px-3 py-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-sm';
const BTN =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const FILE_LABEL =
  `${BTN} focus-within:border-[var(--mc-torch)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--mc-torch)]`;
const LABEL = 'text-xs font-semibold text-[var(--chalk-dust)]';
const H3 = 'm-0 mc-display text-xl text-[var(--chalk-white)]';
const SECTION = 'flex flex-col gap-3 pb-5 border-b border-[var(--chalk-line)]';

const pickCls = (active: boolean) =>
  `min-h-11 px-3 py-2 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer text-left transition-colors ${
    active
      ? 'bg-[var(--chalk-tile-active)] text-[var(--mc-torch)] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)]'
      : 'bg-[var(--chalk-card)] text-[var(--chalk-dust)] border-[var(--chalk-line)] hover:border-[var(--chalk-border)]'
  }`;

const opt = (v: string) => (v.trim().length > 0 ? v : undefined);

function deriveTrackTitle(fileName: string): string {
  return fileName.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 80);
}

/**
 * Studio Appearance sub-section for managing Pale Garden soundscape defaults,
 * live Web Audio auditioning, and same-origin Cloudflare R2 CC0 audio uploads.
 */
export function SoundscapeStudioSection({
  config,
  onChangeConfig,
}: SoundscapeStudioSectionProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const mountedRef = useRef(true);
  const seqRef = useRef(0);

  const activePreset: AmbientPresetId = config.theme.ambientPreset ?? DEFAULT_AMBIENT_PRESET;
  const musicVol = config.theme.ambientMusicVolume ?? DEFAULT_AUDIO_MIX.music;
  const natureVol = config.theme.ambientNatureVolume ?? DEFAULT_AUDIO_MIX.nature;
  const sfxVol = config.theme.sfxVolume ?? DEFAULT_AUDIO_MIX.sfx;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      seqRef.current += 1;
      void import('../../lib/audio/audioEngine').then((mod) => mod.stopSoundscape(0.1)).catch(() => {});
    };
  }, []);

  const patchTheme = (patch: Partial<SiteConfig['theme']>) =>
    onChangeConfig((prev) => ({ ...prev, theme: { ...prev.theme, ...patch } }));

  const syncPreviewVolumes = (next: { music?: number; nature?: number; sfx?: number }) => {
    void import('../../lib/audio/audioEngine').then((mod) => mod.setVolumes(next)).catch(() => {});
  };

  const handleSelectPreset = (preset: AmbientPresetId) => {
    patchTheme({ ambientPreset: preset });
    if (isPreviewPlaying) {
      void import('../../lib/audio/audioEngine')
        .then((mod) => mod.switchPreset(preset, config.theme.ambientAudioUrl))
        .catch(() => {});
    }
  };

  const handleTogglePreview = async () => {
    const mod = await import('../../lib/audio/audioEngine');
    if (isPreviewPlaying) {
      mod.stopSoundscape(0.35);
      if (mountedRef.current) setIsPreviewPlaying(false);
      return;
    }
    const ok = await mod.startSoundscape({
      preset: activePreset,
      customTrackUrl: config.theme.ambientAudioUrl,
      volumes: { music: musicVol, nature: natureVol, sfx: sfxVol },
    });
    if (mountedRef.current) setIsPreviewPlaying(ok);
  };

  const handleAudioUpload = async (file: File | undefined) => {
    if (!file) return;
    const seq = ++seqRef.current;
    setUploadError(null);
    setIsUploading(true);
    try {
      const result = await uploadStudioMedia('audio', file);
      if (!mountedRef.current || seq !== seqRef.current) return;
      patchTheme({
        ambientAudioUrl: result.url,
        ambientAudioTitle: config.theme.ambientAudioTitle?.trim() || deriveTrackTitle(file.name),
        ambientPreset: 'cc0-piano-track',
      });
    } catch (error: unknown) {
      if (!mountedRef.current || seq !== seqRef.current) return;
      setUploadError(error instanceof Error ? error.message : 'Audio upload failed');
    } finally {
      if (mountedRef.current && seq === seqRef.current) setIsUploading(false);
    }
  };

  return (
    <section className={SECTION}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={H3}>Soundscape &amp; Audio</h3>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={isPreviewPlaying}
            onClick={() => void handleTogglePreview()}
            className={BTN}
          >
            {isPreviewPlaying ? (
              <Stop className="w-4 h-4 text-[var(--mc-redstone)] shrink-0" aria-hidden={true} />
            ) : (
              <Play className="w-4 h-4 text-[var(--mc-torch)] shrink-0" aria-hidden={true} />
            )}
            <span>{isPreviewPlaying ? 'Stop Preview' : 'Preview Soundscape'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              syncPreviewVolumes({ sfx: sfxVol });
              playChalkTap('press', true);
            }}
            className={BTN}
          >
            <SpeakerHigh className="w-4 h-4 text-[var(--mc-diamond)] shrink-0" aria-hidden={true} />
            <span>Test Glass</span>
          </button>
          <button
            type="button"
            onClick={() => {
              syncPreviewVolumes({ sfx: sfxVol });
              playChalkTap('advancement', true);
            }}
            className={BTN}
          >
            <span>Test Chime</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className={LABEL}>Default Ambient Preset</span>
        <div role="group" aria-label="Default ambient preset" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {AMBIENT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              aria-pressed={activePreset === preset.id}
              onClick={() => handleSelectPreset(preset.id)}
              className={pickCls(activePreset === preset.id)}
            >
              {preset.defaultTitle}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="app-vol-music" className={LABEL}>Default Music Volume</label>
            <span className="mc-mono mc-tabular text-xs text-[var(--mc-torch)]">{Math.round(musicVol * 100)}%</span>
          </div>
          <input
            id="app-vol-music"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={musicVol}
            onChange={(e) => {
              const v = Number(e.target.value);
              patchTheme({ ambientMusicVolume: v });
              syncPreviewVolumes({ music: v });
            }}
            className="min-h-11 w-full accent-[var(--mc-torch)] cursor-pointer"
          />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="app-vol-nature" className={LABEL}>Default Nature Volume</label>
            <span className="mc-mono mc-tabular text-xs text-[var(--mc-emerald)]">{Math.round(natureVol * 100)}%</span>
          </div>
          <input
            id="app-vol-nature"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={natureVol}
            onChange={(e) => {
              const v = Number(e.target.value);
              patchTheme({ ambientNatureVolume: v });
              syncPreviewVolumes({ nature: v });
            }}
            className="min-h-11 w-full accent-[var(--mc-emerald)] cursor-pointer"
          />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="app-vol-sfx" className={LABEL}>Default SFX Volume</label>
            <span className="mc-mono mc-tabular text-xs text-[var(--mc-diamond)]">{Math.round(sfxVol * 100)}%</span>
          </div>
          <input
            id="app-vol-sfx"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={sfxVol}
            onChange={(e) => {
              const v = Number(e.target.value);
              patchTheme({ sfxVolume: v });
              syncPreviewVolumes({ sfx: v });
            }}
            className="min-h-11 w-full accent-[var(--mc-diamond)] cursor-pointer"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="app-ambient-title" className={LABEL}>Custom CC0 Track Title</label>
          <input
            id="app-ambient-title"
            type="text"
            placeholder="Pale Garden Dusk (CC0 Piano)"
            value={config.theme.ambientAudioTitle ?? ''}
            onChange={(e) => patchTheme({ ambientAudioTitle: opt(e.target.value) })}
            className={FIELD}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="app-ambient-url" className={LABEL}>Custom Track Path (/assets/audio/ or /media/uploads/)</label>
          <div className="flex items-center gap-2">
            <input
              id="app-ambient-url"
              type="text"
              placeholder="/assets/audio/ambient-pale-garden.mp3"
              value={config.theme.ambientAudioUrl ?? ''}
              onChange={(e) => patchTheme({ ambientAudioUrl: opt(e.target.value) })}
              className={FIELD}
            />
            <label htmlFor="app-audio-upload" className={`${FILE_LABEL} shrink-0`}>
              <UploadSimple className="w-4 h-4 shrink-0" aria-hidden={true} />
              <span>{isUploading ? 'Uploading…' : 'Upload Audio'}</span>
              <input
                id="app-audio-upload"
                type="file"
                accept="audio/mpeg,audio/ogg,audio/wav,audio/mp4,.mp3,.ogg,.wav,.m4a"
                className="sr-only"
                onChange={(e) => {
                  void handleAudioUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      </div>
      {uploadError && <p role="alert" className="m-0 text-xs text-[var(--mc-redstone)]">{uploadError}</p>}
    </section>
  );
}
