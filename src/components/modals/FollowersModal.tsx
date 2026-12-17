import { resolveAssetUrl, sanitizeExternalUrl } from '../../lib/configValidation';
import type { FollowerAccount, ProfileIdentity } from '../../types/config';
import { ModalShell } from '../common/ModalShell';
import { SafeImage } from '../common/SafeImage';
import { ExternalLinkIcon, PlatformIcon } from '../icons/BrandIcons';

export interface FollowersModalProps {
  isOpen: boolean;
  profile: ProfileIdentity;
  followers: FollowerAccount[];
  totalFollowers: number;
  onClose: () => void;
}

/**
 * Displays the aggregated follower breakdown across connected accounts
 * with sanitized external Follow / Subscribe links.
 */
export function FollowersModal({
  isOpen,
  profile,
  followers,
  totalFollowers,
  onClose,
}: FollowersModalProps) {
  const totalLabel = `${totalFollowers.toLocaleString('en-US')} ${
    totalFollowers === 1 ? 'follower' : 'followers'
  }`;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Followers"
      maxWidthClass="max-w-[440px]"
    >
      <div className="p-5 space-y-5">
        <div className="flex flex-col items-center text-center pt-1">
          <div
            style={{ boxShadow: 'var(--avatar-halo)' }}
            className="w-16 h-16 rounded-full overflow-hidden shrink-0"
          >
            <SafeImage
              src={profile.avatarUrl}
              alt={profile.displayName}
              fallbackLabel={profile.displayName}
              loading="eager"
              className="w-full h-full object-cover"
            />
          </div>
          <h3 className="mt-3 text-[18px] font-semibold text-[var(--ink-primary)]">
            {profile.displayName}
          </h3>
          <p className="text-[13px] text-[var(--ink-secondary)]">@{profile.handle}</p>
          <span className="mt-2.5 inline-flex items-center px-3.5 py-1 rounded-full bg-[rgba(246,229,175,0.62)] border border-[rgba(216,198,152,0.85)] text-[13px] font-semibold text-[var(--ink-primary)]">
            {totalLabel}
          </span>
        </div>

        {followers.length === 0 ? (
          <p className="rounded-[20px] border border-[rgba(216,198,152,0.75)] bg-[#FFFDF7] px-4 py-6 text-center text-[14px] text-[var(--ink-secondary)]">
            No connected accounts configured yet.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {followers.map((account) => {
              const safeUrl = sanitizeExternalUrl(account.url);
              const resolvedHref = safeUrl ? resolveAssetUrl(safeUrl) : null;
              const ctaLabel =
                account.ctaLabel?.trim() ||
                (account.unit === 'subscribers' ? 'Subscribe' : 'Follow');
              const countText = `${account.count.toLocaleString('en-US')} ${account.unit}`;

              return (
                <li
                  key={account.id}
                  className="flex items-center justify-between gap-3 rounded-[22px] border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 px-3.5 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-[#FFF8E0] to-[#D6EEFC]/75 border border-[rgba(216,198,152,0.7)] text-[var(--ink-primary)] shrink-0">
                      <PlatformIcon name={account.platform} className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-[var(--ink-primary)] truncate">
                        {account.displayName}
                      </p>
                      <p className="text-[12px] text-[var(--ink-secondary)]">
                        {countText}
                      </p>
                    </div>
                  </div>

                  {resolvedHref ? (
                    <a
                      href={resolvedHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[rgba(246,229,175,0.65)] hover:bg-[rgba(214,238,252,0.8)] border border-[rgba(216,198,152,0.85)] text-[13px] font-semibold text-[var(--ink-primary)] transition-colors shrink-0"
                    >
                      <span>{ctaLabel}</span>
                      <ExternalLinkIcon className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-[rgba(216,198,152,0.3)] text-[13px] font-medium text-[var(--ink-secondary)] shrink-0">
                      {ctaLabel}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </ModalShell>
  );
}
