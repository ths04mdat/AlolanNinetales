import { useMemo, useState } from 'react';
import {
  Briefcase,
  Compass,
  Desktop,
  DeviceMobile,
  Eye,
  FileDashed,
  Translate,
} from '@phosphor-icons/react';
import type { Locale } from '../../../shared/i18n';
import type { SiteConfig } from '../../../shared/schema';
import { PublicBioLinkApp } from '../../App';
import type { PublicSurface } from '../../lib/apiClient';
import type { SyncedAvatarRow } from '../../lib/studioApiClient';
import { hydrateConfigWithSyncedAvatars } from '../../lib/studioAvatarHelpers';

export type PreviewViewport = 'mobile' | 'desktop';
export type PreviewSource = 'draft' | 'published';

export interface StudioPreviewPaneProps {
  draftConfig: SiteConfig;
  publishedConfig: SiteConfig;
  syncedAvatars?: readonly SyncedAvatarRow[];
  className?: string;
}

const LOCALE_OPTIONS: ReadonlyArray<{ value: Locale; label: string }> = [
  { value: 'en', label: 'EN' },
  { value: 'vi', label: 'VI' },
  { value: 'de', label: 'DE' },
];

function toggleButtonClass(active: boolean): string {
  return [
    'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5',
    'rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer transition-colors',
    active
      ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)]'
      : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)] hover:text-[var(--chalk-white)] hover:border-[var(--chalk-border)]',
  ].join(' ');
}

export function StudioPreviewPane({
  draftConfig,
  publishedConfig,
  syncedAvatars,
  className = '',
}: StudioPreviewPaneProps) {
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [surface, setSurface] = useState<PublicSurface>('overworld');
  const [source, setSource] = useState<PreviewSource>('draft');
  const [locale, setLocale] = useState<Locale>('en');

  const rawConfig = source === 'draft' ? draftConfig : publishedConfig;
  const activeConfig = useMemo(
    () => (syncedAvatars && syncedAvatars.length > 0 ? hydrateConfigWithSyncedAvatars(rawConfig, syncedAvatars) : rawConfig),
    [rawConfig, syncedAvatars],
  );
  const surfaceLabel = surface === 'work' ? 'Recruiter /work' : 'Overworld /';
  const sourceLabel = source === 'draft' ? 'Draft' : 'Published';

  return (
    <section
      data-testid="studio-preview-pane"
      aria-labelledby="studio-preview-heading"
      className={`mc-voxel-panel p-4 flex flex-col gap-3 min-w-0 ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--chalk-line)]">
        <div className="flex items-center gap-2 min-w-0">
          <Eye className="w-5 h-5 shrink-0 text-[var(--mc-diamond)]" aria-hidden="true" />
          <h2
            id="studio-preview-heading"
            className="m-0 mc-display text-xl leading-tight text-[var(--chalk-white)]"
          >
            Live Preview
          </h2>
        </div>

        <span className="mc-mono text-xs px-2.5 py-1 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] border border-[var(--chalk-line)] text-[var(--chalk-dust)]">
          {sourceLabel} · {surfaceLabel} · {locale.toUpperCase()}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Preview viewport width"
          className="inline-flex items-center gap-1"
        >
          <button
            type="button"
            aria-pressed={viewport === 'mobile'}
            onClick={() => setViewport('mobile')}
            className={toggleButtonClass(viewport === 'mobile')}
          >
            <DeviceMobile className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Mobile</span>
          </button>
          <button
            type="button"
            aria-pressed={viewport === 'desktop'}
            onClick={() => setViewport('desktop')}
            className={toggleButtonClass(viewport === 'desktop')}
          >
            <Desktop className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Desktop</span>
          </button>
        </div>

        <div
          role="group"
          aria-label="Preview surface"
          className="inline-flex items-center gap-1"
        >
          <button
            type="button"
            aria-pressed={surface === 'overworld'}
            onClick={() => setSurface('overworld')}
            className={toggleButtonClass(surface === 'overworld')}
          >
            <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Overworld /</span>
          </button>
          <button
            type="button"
            aria-pressed={surface === 'work'}
            onClick={() => setSurface('work')}
            className={toggleButtonClass(surface === 'work')}
          >
            <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Recruiter /work</span>
          </button>
        </div>

        <div
          role="group"
          aria-label="Preview config source"
          className="inline-flex items-center gap-1"
        >
          <button
            type="button"
            aria-pressed={source === 'draft'}
            onClick={() => setSource('draft')}
            className={toggleButtonClass(source === 'draft')}
          >
            <FileDashed className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Draft</span>
          </button>
          <button
            type="button"
            aria-pressed={source === 'published'}
            onClick={() => setSource('published')}
            className={toggleButtonClass(source === 'published')}
          >
            <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Published</span>
          </button>
        </div>

        <label
          htmlFor="studio-preview-locale"
          className="min-h-11 px-2.5 inline-flex items-center gap-1.5 rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-tile)] text-[var(--chalk-dust)] text-xs font-semibold focus-within:border-[var(--mc-torch)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--mc-torch)]"
        >
          <Translate className="w-4 h-4 shrink-0 text-[var(--mc-portal)]" aria-hidden="true" />
          <span className="sr-only">Preview locale</span>
          <select
            id="studio-preview-locale"
            aria-label="Preview locale"
            value={locale}
            onChange={(event) => setLocale(event.target.value as Locale)}
            className="min-h-11 min-w-11 bg-transparent text-[var(--chalk-white)] mc-mono text-xs font-semibold cursor-pointer focus-visible:outline-none"
          >
            {LOCALE_OPTIONS.map((opt) => (
              <option
                key={opt.value}
                value={opt.value}
                className="bg-[var(--chalk-card)] text-[var(--chalk-white)]"
              >
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="rounded-[var(--radius-modal)] bg-[var(--chalk-board)] border border-[var(--chalk-line)] p-2 sm:p-3 overflow-x-auto">
        <div
          data-testid="studio-preview-frame"
          data-preview-viewport={viewport}
          className={`${viewport === 'mobile' ? 'max-w-[390px] mx-auto' : 'w-full'} rounded-[var(--radius-modal)] border-[1.5px] border-[var(--chalk-border)] bg-[var(--chalk-board)] shadow-[4px_4px_0_var(--chalk-shadow-hard)] overflow-hidden transition-[max-width] duration-150`}
        >
          <div className="px-3 py-1.5 bg-[var(--chalk-card)] border-b border-[var(--chalk-line)] flex items-center justify-between gap-2">
            <span className="mc-mono text-xs text-[var(--chalk-faint)] truncate">
              ths04.id.vn{surface === 'work' ? '/work' : '/'}
            </span>
            <span className="mc-mono text-xs text-[var(--chalk-dust)] shrink-0">
              {viewport === 'mobile' ? '390px' : '100%'}
            </span>
          </div>

          <div className="max-h-[72vh] overflow-y-auto overflow-x-hidden">
            <PublicBioLinkApp
              previewConfig={activeConfig}
              previewSurface={surface}
              previewLocale={locale}
              isPreview
            />
          </div>
        </div>
      </div>
    </section>
  );
}
