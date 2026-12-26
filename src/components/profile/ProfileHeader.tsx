import { ArrowUpRight, MapPin } from '../common/ChalkUiIcons';
import { resolveLocalizedText, type Locale } from '../../../shared/i18n';
import { sanitizeExternalUrl } from '../../../shared/sanitize';
import type {
  HeaderShape,
  ProfileConfig,
  WorkOverrides,
} from '../../../shared/schema';
import { SafeImage } from '../common/SafeImage';
import { ChalkDioramaHeader } from '../minecraft/ChalkDioramaHeader';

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
  const showDiorama = isWork ? workOverrides.showDiorama : profile.dioramaEnabled;
  const headerStyle = profile.headerStyle;
  const shapeClass = SHAPE_CLASS_MAP[profile.headerShape] ?? SHAPE_CLASS_MAP['voxel-oct'];

  const renderIdentity = (align: 'center' | 'responsive') => (
    <div
      className={`flex flex-col gap-1.5 ${
        align === 'center'
          ? 'items-center text-center'
          : 'items-center text-center sm:items-start sm:text-left'
      }`}
    >
      <h1 className="m-0 mc-display text-4xl sm:text-[42px] leading-[1.08] tracking-wide text-[var(--chalk-white)]">
        {displayName}
      </h1>

      <div
        className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm ${
          align === 'center' ? 'justify-center' : 'justify-center sm:justify-start'
        }`}
      >
        <span className="mc-mono text-[var(--mc-torch)]">@{handle}</span>
        {profile.location && (
          <span className="inline-flex items-center gap-1 text-xs text-[var(--chalk-faint)]">
            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{profile.location}</span>
          </span>
        )}
      </div>

      {roleLine && (
        <span className="mc-mono text-xs px-2.5 py-0.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--chalk-line)] text-[var(--mc-emerald)]">
          {roleLine}
        </span>
      )}

      {bio && (
        <p className="m-0 mt-1 max-w-[54ch] text-sm sm:text-[15px] leading-relaxed text-[var(--chalk-dust)]">
          {bio}
        </p>
      )}

      {ctaLabel && safeCtaUrl && (
        <a
          href={safeCtaUrl}
          target="_blank"
          rel="noopener noreferrer me"
          className="mt-2 min-h-11 px-4 inline-flex items-center gap-1.5 text-sm font-semibold rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border border-[var(--mc-torch)] shadow-[3px_3px_0_var(--chalk-shadow-hard)]"
        >
          <span>{ctaLabel}</span>
          <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </a>
      )}
    </div>
  );

  const renderAvatarFrame = (sizeClass: string) => (
    <div
      className={`relative shrink-0 [filter:drop-shadow(4px_4px_0_var(--chalk-shadow-hard))] ${sizeClass}`.trim()}
    >
      <div className={`w-full h-full p-[2px] bg-[var(--chalk-border)] ${shapeClass}`}>
        <div className={`w-full h-full p-0.5 bg-[var(--chalk-card-elev)] ${shapeClass}`}>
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
  );

  if (headerStyle === 'banner') {
    return (
      <section
        data-header-style="banner"
        className={`flex flex-col items-center w-full ${className}`.trim()}
      >
        <div className="w-full relative">
          {showDiorama ? (
            <ChalkDioramaHeader surface={surface} intensity={minecraftIntensity} />
          ) : (
            <div className="w-full h-24 rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-card-elev)] shadow-[4px_4px_0_var(--chalk-shadow-hard)]" />
          )}
          <div className="flex justify-center -mt-12 relative z-10">
            {renderAvatarFrame('w-24 h-24 sm:w-28 sm:h-28')}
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
        className={`mc-voxel-panel w-full p-5 sm:p-6 flex flex-col items-center gap-4 ${className}`.trim()}
      >
        {showDiorama && (
          <ChalkDioramaHeader
            surface={surface}
            intensity={minecraftIntensity}
            className="w-full"
          />
        )}
        {renderAvatarFrame('w-28 h-28 sm:w-32 sm:h-32')}
        {renderIdentity('center')}
      </section>
    );
  }

  if (headerStyle === 'cutout') {
    return (
      <section
        data-header-style="cutout"
        className={`mc-voxel-panel w-full p-5 sm:p-6 flex flex-col gap-4 ${className}`.trim()}
      >
        {showDiorama && (
          <ChalkDioramaHeader surface={surface} intensity={minecraftIntensity} />
        )}
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          {renderAvatarFrame('w-24 h-24 sm:w-28 sm:h-28')}
          <div className="flex-1 min-w-0 w-full">{renderIdentity('responsive')}</div>
        </div>
      </section>
    );
  }

  if (headerStyle === 'shape') {
    return (
      <section
        data-header-style="shape"
        className={`flex flex-col items-center gap-4 w-full ${className}`.trim()}
      >
        {showDiorama && (
          <ChalkDioramaHeader surface={surface} intensity={minecraftIntensity} />
        )}
        <div className="relative p-3">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-[var(--mc-torch)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-[var(--mc-portal)]"
          />
          {renderAvatarFrame('w-28 h-28 sm:w-32 sm:h-32')}
        </div>
        {renderIdentity('center')}
      </section>
    );
  }

  // Default: 'classic'
  return (
    <section
      data-header-style="classic"
      className={`flex flex-col items-center gap-3.5 w-full ${className}`.trim()}
    >
      {showDiorama && (
        <ChalkDioramaHeader surface={surface} intensity={minecraftIntensity} />
      )}
      {renderAvatarFrame('w-24 h-24 sm:w-28 sm:h-28')}
      {renderIdentity('center')}
    </section>
  );
}
