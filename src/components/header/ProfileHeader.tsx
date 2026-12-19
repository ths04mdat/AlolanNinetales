import { sanitizeExternalUrl } from '../../lib/configValidation';
import type { HeaderShape, HeaderStyle, ProfileIdentity, SocialLink } from '../../types/config';
import { SafeImage } from '../common/SafeImage';
import { PlatformIcon } from '../icons/BrandIcons';
import { ToqgerHeaderArchArt } from '../icons/ToqgerArtwork';

export interface ProfileHeaderProps {
  profile: ProfileIdentity;
  socials: SocialLink[];
  totalFollowers: number;
  onOpenFollowers: () => void;
}

const VALID_HEADER_STYLES = new Set<HeaderStyle>([
  'classic',
  'hero',
  'banner',
  'cutout',
  'shape',
]);

const SHAPE_CLASS_MAP: Record<HeaderShape, string> = {
  lobe: 'tq-shape-lobe',
  squircle: 'tq-shape-squircle',
  arch: 'tq-shape-arch',
  flower: 'tq-shape-flower',
  hexagon: 'tq-shape-hexagon',
  star: 'tq-shape-star',
};

const SHAPE_SIZE_MAP: Record<HeaderShape, string> = {
  lobe: 'w-44 h-28 sm:w-48 sm:h-32',
  squircle: 'w-28 h-28 sm:w-32 sm:h-32',
  arch: 'w-28 h-32 sm:w-32 sm:h-36',
  flower: 'w-32 h-32 sm:w-36 sm:h-36',
  hexagon: 'w-32 h-32 sm:w-36 sm:h-36',
  star: 'w-32 h-32 sm:w-36 sm:h-36',
};

function RainbowLineBannerFallback() {
  return (
    <div
      data-banner-fallback="true"
      aria-hidden="true"
      className="relative w-full h-full overflow-hidden bg-gradient-to-br from-[#FCECB9] via-[#FFF8E2] to-[#FADCE7]/80 flex items-end justify-center"
    >
      <div className="absolute -top-10 -left-10 w-48 h-48 rounded-full bg-[#FFFDF6]/70 blur-2xl" />
      <div className="absolute -bottom-12 right-0 w-56 h-56 rounded-full bg-[#FDE0C8]/55 blur-2xl" />
      <ToqgerHeaderArchArt className="relative z-10 w-[390px] sm:w-[480px] h-auto opacity-90 -mb-5" />
    </div>
  );
}

/**
 * Profile header supporting all 5 unlocked header layouts
 * (`classic`, `hero`, `banner`, `cutout`, `shape`) in the ToQGer Rainbow Line Pastel Express theme.
 */
export function ProfileHeader({
  profile,
  socials,
  totalFollowers,
  onOpenFollowers,
}: ProfileHeaderProps) {
  const headerStyle: HeaderStyle = VALID_HEADER_STYLES.has(profile.headerStyle)
    ? profile.headerStyle
    : 'classic';

  const headerShape: HeaderShape =
    profile.headerShape && profile.headerShape in SHAPE_CLASS_MAP
      ? profile.headerShape
      : 'lobe';

  const safeSocials = socials
    .map((social) => {
      const safeUrl = sanitizeExternalUrl(social.url);
      return safeUrl ? { ...social, safeUrl } : null;
    })
    .filter((entry): entry is SocialLink & { safeUrl: string } => entry !== null);

  const safeBannerUrl =
    typeof profile.bannerUrl === 'string' && profile.bannerUrl.trim()
      ? sanitizeExternalUrl(profile.bannerUrl)
      : null;

  const effectiveHeroUrl =
    typeof profile.heroUrl === 'string' &&
    profile.heroUrl.trim() &&
    sanitizeExternalUrl(profile.heroUrl)
      ? profile.heroUrl
      : profile.avatarUrl;

  const formattedFollowers = `${totalFollowers.toLocaleString('en-US')} ${
    totalFollowers === 1 ? 'follower' : 'followers'
  }`;

  const renderIdentityText = (withExtraTopMargin: boolean) => (
    <div className={withExtraTopMargin ? 'mt-4 text-center' : 'text-center'}>
      <h1 className="text-[24px] leading-[1.2] font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
        {profile.displayName}
      </h1>
      {profile.bio.trim().length > 0 && (
        <h2 className="mt-1.5 text-[16px] leading-[1.5] font-medium text-[var(--ink-secondary)] whitespace-pre-line">
          {profile.bio}
        </h2>
      )}
    </div>
  );

  return (
    <header data-header-style={headerStyle} className="relative w-full overflow-hidden">
      {headerStyle === 'classic' && (
        <div className="relative px-3.5 sm:px-7 pt-20 sm:pt-24 flex flex-col items-center">
          <ToqgerHeaderArchArt className="absolute top-0 left-1/2 -translate-x-1/2 w-[370px] sm:w-[468px] h-auto opacity-[0.88] z-0" />
          <div
            className="relative z-10 w-24 h-24 rounded-full overflow-hidden border-2 border-[#FFFDF6] bg-[#FFFDF6]"
            style={{ boxShadow: 'var(--avatar-halo)' }}
          >
            <SafeImage
              src={profile.avatarUrl}
              fallbackSrc={profile.fallbackAvatarUrl}
              alt={profile.displayName}
              fallbackLabel={profile.displayName}
              loading="eager"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="relative z-10 w-full">{renderIdentityText(true)}</div>
        </div>
      )}

      {headerStyle === 'hero' && (
        <div>
          <div className="relative w-full h-[252px] sm:h-[292px] overflow-hidden bg-[#FFF8E2]">
            <SafeImage
              src={effectiveHeroUrl}
              fallbackSrc={
                effectiveHeroUrl === profile.avatarUrl ? profile.fallbackAvatarUrl : undefined
              }
              alt={profile.displayName}
              fallbackLabel={profile.displayName}
              loading="eager"
              className="w-full h-full object-cover object-center tq-hero-feather"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent via-[#FFF8E2]/65 to-[#FFF8E2]"
            />
          </div>
          <div className="relative z-10 -mt-10 px-3.5 sm:px-7">
            <ToqgerHeaderArchArt className="absolute -top-8 left-1/2 -translate-x-1/2 w-[290px] sm:w-[340px] h-auto opacity-[0.42] z-0" />
            <div className="relative z-10 w-full">{renderIdentityText(false)}</div>
          </div>
        </div>
      )}

      {headerStyle === 'banner' && (
        <div>
          <div className="relative w-full h-[144px] sm:h-[176px] overflow-hidden">
            {safeBannerUrl ? (
              <SafeImage
                src={safeBannerUrl}
                alt={`${profile.displayName} cover banner`}
                fallbackLabel={profile.displayName}
                fallbackIcon={<RainbowLineBannerFallback />}
                loading="eager"
                className="w-full h-full object-cover"
              />
            ) : (
              <RainbowLineBannerFallback />
            )}
          </div>
          <div className="relative px-3.5 sm:px-7 flex flex-col items-center">
            <ToqgerHeaderArchArt className="absolute -top-3 left-1/2 -translate-x-1/2 w-[290px] sm:w-[340px] h-auto opacity-[0.38] z-0" />
            <div
              className="relative z-10 -mt-12 w-24 h-24 rounded-full overflow-hidden ring-4 ring-[#FFFDF6] bg-[#FFFDF6]"
              style={{ boxShadow: 'var(--avatar-halo)' }}
            >
              <SafeImage
                src={profile.avatarUrl}
                fallbackSrc={profile.fallbackAvatarUrl}
                alt={profile.displayName}
                fallbackLabel={profile.displayName}
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="relative z-10 w-full">{renderIdentityText(true)}</div>
          </div>
        </div>
      )}

      {headerStyle === 'cutout' && (
        <div className="relative px-3.5 sm:px-7 pt-16 sm:pt-20 flex flex-col items-center">
          <ToqgerHeaderArchArt className="absolute top-0 left-1/2 -translate-x-1/2 w-[370px] sm:w-[460px] h-auto opacity-[0.78] z-0" />
          <div className="relative z-10 w-40 h-40 sm:w-44 sm:h-44 flex items-end justify-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 rounded-full blur-xl opacity-85"
              style={{
                background:
                  'radial-gradient(circle, rgba(252,236,185,0.82) 0%, rgba(250,220,231,0.58) 58%, transparent 78%)',
              }}
            />
            <SafeImage
              src={profile.avatarUrl}
              fallbackSrc={profile.fallbackAvatarUrl}
              alt={profile.displayName}
              fallbackLabel={profile.displayName}
              loading="eager"
              className="relative z-10 w-36 h-36 sm:w-40 sm:h-40 rounded-t-2xl object-cover object-top tq-cutout-feather"
            />
          </div>
          <div className="relative z-10 w-full mt-2">{renderIdentityText(false)}</div>
        </div>
      )}

      {headerStyle === 'shape' && (
        <div className="relative px-3.5 sm:px-7 pt-16 sm:pt-20 flex flex-col items-center">
          <ToqgerHeaderArchArt className="absolute top-0 left-1/2 -translate-x-1/2 w-[370px] sm:w-[460px] h-auto opacity-[0.78] z-0" />
          <div className="relative z-10 flex items-center justify-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-3 rounded-full blur-xl opacity-75"
              style={{
                background:
                  'radial-gradient(circle, rgba(252,236,185,0.78) 0%, rgba(214,234,250,0.55) 60%, transparent 80%)',
              }}
            />
            <div
              data-header-shape={headerShape}
              className={`relative z-10 overflow-hidden bg-[#FFFDF6] ${SHAPE_SIZE_MAP[headerShape]} ${SHAPE_CLASS_MAP[headerShape]}`}
            >
              <SafeImage
                src={profile.avatarUrl}
                fallbackSrc={profile.fallbackAvatarUrl}
                alt={profile.displayName}
                fallbackLabel={profile.displayName}
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <div className="relative z-10 w-full">{renderIdentityText(true)}</div>
        </div>
      )}

      <div className="relative z-10 px-3.5 sm:px-7 pb-6 flex flex-col items-center">
        {safeSocials.length > 0 && (
          <nav
            aria-label="Social links"
            className="mt-4 flex flex-wrap items-center justify-center gap-1"
          >
            {safeSocials.map((social) => {
              const label = social.label?.trim() || social.platform;
              return (
                <a
                  key={social.id}
                  href={social.safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={label}
                  className="w-12 h-12 rounded-full flex items-center justify-center text-[var(--ink-primary)] transition-transform duration-200 hover:scale-[1.075] hover:bg-[var(--color-accent-butter)]/55"
                >
                  <PlatformIcon name={social.platform} className="w-6 h-6" />
                </a>
              );
            })}
          </nav>
        )}

        <button
          type="button"
          onClick={onOpenFollowers}
          className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-medium text-[var(--ink-secondary)] bg-[var(--station-pill-bg)] border border-[var(--station-pill-border)] hover:bg-[var(--item-hover-bg)] hover:border-[var(--item-hover-border)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
        >
          <span>{formattedFollowers}</span>
        </button>
      </div>
    </header>
  );
}
