import { Suspense, lazy } from 'react';
import { ArrowUpRight, MapPin } from '../common/ChalkUiIcons';
import { resolveLocalizedText, type Locale } from '../../../shared/i18n';
import { sanitizeExternalUrl } from '../../../shared/sanitize';
import type {
  HeaderShape,
  ProfileConfig,
  WorkOverrides,
} from '../../../shared/schema';
import { SafeImage } from '../common/SafeImage';

const ChalkDioramaHeader = lazy(() =>
  import('../minecraft/ChalkDioramaHeader').then((m) => ({ default: m.ChalkDioramaHeader })),
);

export interface ProfileHeaderProps {
  profile: ProfileConfig;
  workOverrides: WorkOverrides;
  surface: 'overworld' | 'work';
  locale?: Locale;
  className?: string;
}

const SHAPE_CLASS_MAP: Record<HeaderShape, string> = {
  'voxel-oct': 'mc-shape-voxel-oct',
  'portal-arch': 'mc-shape-portal-arch',
  shield: 'mc-shape-shield',
  diamond: 'mc-shape-diamond',
  squircle: 'mc-shape-squircle',
  lobe: 'mc-shape-lobe',
};

export function ProfileHeader({
  profile,
  workOverrides,
  surface,
  locale = 'en',
  className = '',
}: ProfileHeaderProps) {
  const isWork = surface === 'work';
  const displayName = isWork
    ? workOverrides.displayName?.trim() || profile.displayName
    : profile.displayName;
  const rawHandle = isWork
    ? workOverrides.handle?.trim() || profile.handle
    : profile.handle;
  const handle = rawHandle.replace(/^@/, '');
  const roleLine = isWork ? workOverrides.roleLine?.trim() : undefined;
  const bio = isWork && workOverrides.bio
    ? resolveLocalizedText(workOverrides.bio, workOverrides.bioTranslations, locale)
    : resolveLocalizedText(profile.bio, profile.bioTranslations, locale);
  const ctaLabel = isWork ? workOverrides.ctaLabel?.trim() : undefined;
  const safeCtaUrl =
    isWork && workOverrides.ctaUrl ? sanitizeExternalUrl(workOverrides.ctaUrl) : null;
  const minecraftIntensity = isWork ? workOverrides.minecraftIntensity : 'full';
  const showBannerDiorama =
    profile.headerStyle === 'banner' && (isWork ? workOverrides.showDiorama : profile.dioramaEnabled);
  const headerStyle = profile.headerStyle;
  const shapeClass = SHAPE_CLASS_MAP[profile.headerShape] ?? SHAPE_CLASS_MAP['voxel-oct'];
  const panelGlassClass = isWork ? 'mc-glass-mint' : 'mc-glass-yellow';

  const renderIdentity = (align: 'center' | 'responsive') => (
    <div
      className={`flex flex-col gap-2 ${
        align === 'center'
          ? 'items-center text-center'
          : 'items-center text-center sm:items-start sm:text-left'
      }`}
    >
      <h1 className="m-0 mc-display text-4xl sm:text-[44px] leading-[1.05] tracking-wide text-[var(--chalk-white)]">
        {displayName}
      </h1>

      <div
        className={`flex flex-wrap items-center gap-2 text-xs sm:text-sm ${
          align === 'center' ? 'justify-center' : 'justify-center sm:justify-start'
        }`}
      >
        <span className="mc-mono font-semibold px-2.5 py-0.5 rounded-[var(--radius-voxel)] bg-[var(--glass-stained-amber)] border border-[var(--mc-torch)] text-[var(--mc-torch)]">
          @{handle}
        </span>
        {profile.location && (
          <span className="mc-mono inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--chalk-line)] text-xs text-[var(--chalk-dust)]">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-[var(--mc-diamond)]" aria-hidden="true" />
            <span>{isWork ? profile.location : `Pale Garden · ${profile.location}`}</span>
          </span>
        )}
      </div>

      {roleLine && (
        <span className="mc-mono text-xs px-2.5 py-0.5 rounded-[var(--radius-voxel)] bg-[var(--glass-stained-mint)] border border-[var(--mc-emerald)] text-[var(--mc-emerald)]">
          {roleLine}
        </span>
      )}

      {bio && (
        <p className="m-0 mt-0.5 max-w-[54ch] text-sm sm:text-[15px] leading-relaxed text-[var(--chalk-dust)]">
          {bio}
        </p>
      )}

      {ctaLabel && safeCtaUrl && (
        <a
          href={safeCtaUrl}
          target="_blank"
          rel="noopener noreferrer me"
          className="mc-stained-chip mc-glass-amber mt-2 min-h-11 px-4 inline-flex items-center gap-1.5 text-sm font-semibold rounded-[var(--radius-card)] text-[var(--mc-torch)] hover:border-[var(--mc-torch)] hover:bg-[var(--glass-stained-hover)] transition-colors"
        >
          <span className="relative z-[1]">{ctaLabel}</span>
          <ArrowUpRight className="relative z-[1] w-4 h-4 shrink-0" aria-hidden="true" />
        </a>
      )}
    </div>
  );

  /**
   * Hand-drawn Pale Oak Chalk Minecraft Item Frame around Avatar, preserving
   * the 6 selectable headerShape silhouettes inside an unclipped drop-shadow wrapper.
   */
  const renderAvatarFrame = (sizeClass: string) => (
    <div className={`mc-item-frame shrink-0 ${sizeClass}`.trim()}>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 -left-1 w-2 h-2 rounded-[1px] bg-[var(--mc-creaking-pastel)] border border-[var(--mc-wood-ink)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 -right-1 w-2 h-2 rounded-[1px] bg-[var(--mc-soul-pastel)] border border-[var(--mc-wood-ink)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1 -left-1 w-2 h-2 rounded-[1px] bg-[var(--mc-soul-pastel)] border border-[var(--mc-wood-ink)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1 -right-1 w-2 h-2 rounded-[1px] bg-[var(--mc-creaking-pastel)] border border-[var(--mc-wood-ink)]"
      />
      <div className="mc-item-frame-inner">
        <div className="w-full h-full [filter:drop-shadow(4px_4px_0_var(--chalk-shadow-hard))]">
          <div className={`w-full h-full p-[1.5px] bg-[var(--chalk-border)] ${shapeClass}`}>
            <SafeImage
              src={profile.avatarUrl}
              alt={displayName}
              fallbackLabel={displayName}
              loading="eager"
              className={`w-full h-full object-cover ${shapeClass}`}
            />
          </div>
        </div>
      </div>
    </div>
  );

  if (headerStyle === 'banner') {
    return (
      <section
        data-header-style="banner"
        className={`mc-voxel-panel ${panelGlassClass} p-5 flex flex-col items-center w-full ${className}`.trim()}
      >
        <div className="w-full relative">
          {showBannerDiorama ? (
            <Suspense fallback={<div className="w-full h-36 sm:h-44 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)]" />}>
              <ChalkDioramaHeader surface={surface} intensity={minecraftIntensity} />
            </Suspense>
          ) : (
            <div className="w-full h-24 rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-tile)]" />
          )}
          <div className="flex justify-center -mt-12 relative z-10">
            {renderAvatarFrame('w-28 h-28 sm:w-32 sm:h-32')}
          </div>
        </div>
        <div className="mt-3 w-full">{renderIdentity('center')}</div>
      </section>
    );
  }

  if (headerStyle === 'hero') {
    return (
      <section
        data-header-style="hero"
        className={`mc-voxel-panel ${panelGlassClass} w-full p-6 sm:p-7 flex flex-col items-center gap-4 ${className}`.trim()}
      >
        {renderAvatarFrame('w-32 h-32 sm:w-36 sm:h-36')}
        {renderIdentity('center')}
      </section>
    );
  }

  if (headerStyle === 'cutout') {
    return (
      <section
        data-header-style="cutout"
        className={`mc-voxel-panel ${panelGlassClass} w-full p-5 sm:p-6 flex flex-col gap-4 ${className}`.trim()}
      >
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          {renderAvatarFrame('w-28 h-28 sm:w-32 sm:h-32')}
          <div className="flex-1 min-w-0 w-full">{renderIdentity('responsive')}</div>
        </div>
      </section>
    );
  }

  if (headerStyle === 'shape') {
    return (
      <section
        data-header-style="shape"
        className={`mc-voxel-panel ${panelGlassClass} w-full p-5 sm:p-6 flex flex-col items-center gap-4 ${className}`.trim()}
      >
        <div className="relative p-2">
          {renderAvatarFrame('w-32 h-32 sm:w-36 sm:h-36')}
        </div>
        {renderIdentity('center')}
      </section>
    );
  }

  // Default: 'classic' — Stained Glass Hero Card with Pale Oak Item Frame
  return (
    <section
      data-header-style="classic"
      className={`mc-voxel-panel ${panelGlassClass} w-full px-5 py-5 sm:px-7 sm:py-6 flex flex-col items-center gap-3.5 ${className}`.trim()}
    >
      {renderAvatarFrame('w-28 h-28 sm:w-32 sm:h-32')}
      {renderIdentity('center')}
    </section>
  );
}
