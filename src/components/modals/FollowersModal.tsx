import { resolveAssetUrl, sanitizeExternalUrl, sanitizeImageUrl } from '../../lib/configValidation';
import type { FollowerAccount, ProfileIdentity } from '../../types/config';
import { ModalShell } from '../common/ModalShell';
import { SafeImage } from '../common/SafeImage';
import { CheckIcon, ExternalLinkIcon, PlatformIcon } from '../icons/BrandIcons';

export interface FollowersModalProps {
  isOpen: boolean;
  profile: ProfileIdentity;
  followers: FollowerAccount[];
  totalFollowers: number;
  onClose: () => void;
}

/**
 * Displays the aggregated follower breakdown across connected accounts
 * with Confirmed-Connected badges, synced avatar thumbnails, and sanitized Follow/Subscribe links.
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
              fallbackSrc={profile.fallbackAvatarUrl}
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
              const isConfirmed = account.connectedAccount?.confirmed === true;
              const hasSyncedAvatar = Boolean(
                typeof account.avatarUrl === 'string' &&
                  account.avatarUrl.trim() &&
                  sanitizeImageUrl(account.avatarUrl),
              );

              return (
                <li
                  key={account.id}
                  className="flex items-center justify-between gap-3 rounded-[22px] border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 px-3.5 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {hasSyncedAvatar ? (
                      <div className="relative w-10 h-10 shrink-0">
                        <div className="w-10 h-10 rounded-full overflow-hidden border border-[rgba(216,198,152,0.75)] bg-[#FFFDF4]">
                          <SafeImage
                            src={account.avatarUrl}
                            fallbackSrc={account.fallbackAvatarUrl}
                            alt={`${account.displayName} avatar`}
                            fallbackLabel={account.displayName}
                            fallbackIcon={
                              <PlatformIcon name={account.platform} className="w-5 h-5" />
                            }
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#FFFDF4] border border-[rgba(216,198,152,0.85)] flex items-center justify-center text-[var(--ink-primary)] shadow-xs"
                        >
                          <PlatformIcon name={account.platform} className="w-2.5 h-2.5" />
                        </span>
                      </div>
                    ) : (
                      <span className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-[#FFF8E2] to-[#FCECB9]/85 border border-[var(--color-border-default)] text-[var(--ink-primary)] shrink-0">
                        <PlatformIcon name={account.platform} className="w-5 h-5" />
                      </span>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="text-[14px] font-medium text-[var(--ink-primary)] truncate">
                          {account.displayName}
                        </p>
                        {isConfirmed && (
                          <span
                            title={account.connectedAccount?.verifiedLabel || 'Confirmed Connected'}
                            aria-label="Confirmed Connected"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--color-accent-mint)] border border-[var(--primitive-color-ressha-green-mid)] text-[#26523B] shrink-0"
                          >
                            <CheckIcon className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>Confirmed</span>
                          </span>
                        )}
                      </div>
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
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--color-accent-butter)]/75 hover:bg-[var(--color-accent-sakura)]/70 border border-[var(--color-border-default)] text-[13px] font-semibold text-[var(--ink-primary)] transition-colors shrink-0"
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
