import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { verifyStudioPassword } from '../../lib/studioCrypto';
import type { ProfileIdentity, StudioAuth } from '../../types/config';
import { ModalShell } from '../common/ModalShell';
import { AlolanNinetalesPortrait } from '../icons/AlolanNinetalesArt';
import {
  AlolanCrestIcon,
  LockIcon,
  SnowflakeIcon,
  UnlockIcon,
} from '../icons/BrandIcons';

export interface AlolanAboutModalProps {
  isOpen: boolean;
  profile: ProfileIdentity;
  studioAuth: StudioAuth;
  snowEnabled: boolean;
  isUnlocked: boolean;
  onToggleSnow: () => void;
  onUnlockSuccess: () => void;
  onOpenStudio: () => void;
  onClose: () => void;
}

const MAX_COOLDOWN_SECONDS = 16;

/**
 * Top-left Alolan Ninetales modal: renders a serene Buttercream Aurora public card
 * with a Snowfall toggle and a discreet padlock trigger that reveals PBKDF2-SHA256 Studio unlock.
 */
export function AlolanAboutModal({
  isOpen,
  profile,
  studioAuth,
  snowEnabled,
  isUnlocked,
  onToggleSnow,
  onUnlockSuccess,
  onOpenStudio,
  onClose,
}: AlolanAboutModalProps) {
  const passwordInputId = useId();
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const isMountedRef = useRef(true);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [password, setPassword] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setShowPasswordForm(false);
      setPassword('');
      setErrorMessage(null);
      setIsVerifying(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && showPasswordForm && !isUnlocked) {
      passwordInputRef.current?.focus();
    }
  }, [isOpen, showPasswordForm, isUnlocked]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;

    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [cooldownSeconds]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isVerifying || cooldownSeconds > 0) return;

    if (!password) {
      setErrorMessage('Please enter your Studio password.');
      return;
    }

    setIsVerifying(true);
    setErrorMessage(null);

    try {
      const candidate = password;
      const valid = await verifyStudioPassword(candidate, studioAuth);
      if (!isMountedRef.current) return;

      if (valid) {
        setPassword('');
        setFailedAttempts(0);
        setCooldownSeconds(0);
        setShowPasswordForm(false);
        setIsVerifying(false);
        onUnlockSuccess();
        return;
      }

      const nextFailures = failedAttempts + 1;
      setFailedAttempts(nextFailures);
      setPassword('');

      setErrorMessage('Incorrect password. Please try again.');

      if (nextFailures >= 3) {
        const waitSeconds = Math.min(
          MAX_COOLDOWN_SECONDS,
          2 ** (nextFailures - 3),
        );
        setCooldownSeconds(waitSeconds);
      }
    } catch {
      if (!isMountedRef.current) return;
      setPassword('');
      setErrorMessage('Unable to verify password in this browser.');
    } finally {
      if (isMountedRef.current) {
        setIsVerifying(false);
      }
    }
  };

  const showAlert = errorMessage !== null || cooldownSeconds > 0;
  const alertText =
    cooldownSeconds > 0
      ? `Incorrect password. Try again in ${cooldownSeconds}s.`
      : errorMessage;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Alolan Ninetales · #038"
      maxWidthClass="max-w-[420px]"
    >
      <div className="p-5 space-y-5">
        <div className="rounded-[24px] border border-[rgba(216,198,152,0.85)] bg-gradient-to-br from-[#FFF8E0] via-[#FFFDF4] to-[#E5F4FC]/70 p-4 sm:p-5 text-center space-y-3.5">
          <AlolanNinetalesPortrait />
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--crest-bg)] border border-[rgba(182,214,232,0.8)]">
              <AlolanCrestIcon className="w-3.5 h-3.5 text-[#4A6B82]" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4A6B82]">
                Pokédex #038
              </span>
            </div>
            <h3 className="mt-2 text-[17px] font-semibold text-[var(--ink-primary)]">
              Buttercream Aurora Edition
            </h3>
          </div>
          <p className="text-[13px] leading-relaxed text-[var(--ink-secondary)]">
            Personal bio-link space for{' '}
            <span className="font-medium text-[var(--ink-primary)]">
              {profile.displayName}
            </span>{' '}
            (@{profile.handle}) — crafted in soft cream butter and aurora frost.
          </p>
        </div>

        <div className="rounded-[20px] border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--crest-bg)] text-[#4A6B82] shrink-0">
              <SnowflakeIcon className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-medium text-[var(--ink-primary)]">
                Snowfall Effect
              </p>
              <p className="text-[12px] text-[var(--ink-secondary)]">
                Gentle ambient frost motes
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={snowEnabled}
            aria-label="Snowfall Effect"
            onClick={onToggleSnow}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer shrink-0 ${
              snowEnabled
                ? 'bg-[rgba(214,238,252,0.85)] border-[rgba(140,188,216,0.9)] text-[#244256]'
                : 'bg-[rgba(246,229,175,0.45)] border-[rgba(216,198,152,0.85)] text-[var(--ink-secondary)]'
            }`}
          >
            <span>{snowEnabled ? 'On' : 'Off'}</span>
          </button>
        </div>

        {isUnlocked ? (
          <button
            type="button"
            onClick={onOpenStudio}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#211B14] hover:bg-[#342B20] text-[#FFFDF4] text-[14px] font-semibold transition-colors cursor-pointer"
          >
            <UnlockIcon className="w-4 h-4" aria-hidden="true" />
            <span>Open Studio</span>
          </button>
        ) : showPasswordForm ? (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="rounded-[20px] border border-[rgba(216,198,152,0.9)] bg-[#FFFDF7] p-4 space-y-3"
          >
            <label
              htmlFor={passwordInputId}
              className="block text-[12px] font-semibold text-[var(--ink-secondary)]"
            >
              Studio password
            </label>
            <input
              ref={passwordInputRef}
              id={passwordInputId}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-xl border border-[rgba(216,198,152,0.9)] bg-white px-3.5 py-2.5 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/60 focus:outline-none focus:border-[#5B7E96]"
            />

            {showAlert && alertText && (
              <p
                role="alert"
                className="text-[12px] font-medium text-[#9B2C2C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2"
              >
                {alertText}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setShowPasswordForm(false);
                  setPassword('');
                  setErrorMessage(null);
                }}
                className="px-3.5 py-2 rounded-full text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[rgba(246,229,175,0.4)] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isVerifying || cooldownSeconds > 0}
                className="px-4 py-2 rounded-full bg-[#211B14] hover:bg-[#342B20] disabled:opacity-50 disabled:cursor-not-allowed text-[#FFFDF4] text-[13px] font-semibold transition-colors cursor-pointer"
              >
                {isVerifying ? 'Verifying…' : 'Unlock'}
              </button>
            </div>
          </form>
        ) : null}

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-[var(--ink-secondary)]/75">
            Self-owned static bio-link
          </span>
          {!isUnlocked && !showPasswordForm && (
            <button
              type="button"
              aria-label="Unlock Studio"
              title="Unlock Studio"
              onClick={() => setShowPasswordForm(true)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--ink-secondary)]/70 hover:text-[var(--ink-primary)] hover:bg-[rgba(246,229,175,0.5)] transition-colors cursor-pointer"
            >
              <LockIcon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
