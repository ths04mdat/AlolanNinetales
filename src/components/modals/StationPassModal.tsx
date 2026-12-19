import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { verifyStudioPassword } from '../../lib/studioCrypto';
import type { ProfileIdentity, StudioAuth } from '../../types/config';
import { ModalShell } from '../common/ModalShell';
import { ToqgerTerminalPortrait } from '../icons/ToqgerArtwork';
import {
  CloudIcon,
  LockIcon,
  ToqgerCrestIcon,
  UnlockIcon,
} from '../icons/BrandIcons';

export interface StationPassModalProps {
  isOpen: boolean;
  profile: ProfileIdentity;
  studioAuth: StudioAuth;
  atmosphereEnabled: boolean;
  isUnlocked: boolean;
  onToggleAtmosphere: () => void;
  onUnlockSuccess: () => void;
  onOpenStudio: () => void;
  onClose: () => void;
}

const MAX_COOLDOWN_SECONDS = 16;

/**
 * Top-left ToQGer Rainbow Line Station Pass modal: presents the Buttercream Rainbow Line
 * boarding card, an Imagination Steam ambient toggle, and a discreet padlock trigger that
 * reveals PBKDF2-SHA256 verification for the hidden Rainbow Line Studio.
 */
export function StationPassModal({
  isOpen,
  profile,
  studioAuth,
  atmosphereEnabled,
  isUnlocked,
  onToggleAtmosphere,
  onUnlockSuccess,
  onOpenStudio,
  onClose,
}: StationPassModalProps) {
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
        const waitSeconds = Math.min(MAX_COOLDOWN_SECONDS, 2 ** (nextFailures - 3));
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
      title="Rainbow Line · Express #38"
      maxWidthClass="max-w-[420px]"
    >
      <div className="p-5 space-y-5">
        <div className="rounded-[24px] border border-[var(--color-border-default)] bg-gradient-to-br from-[#FFF8E2] via-[#FFFDF6] to-[#FAEDC8]/80 p-4 sm:p-5 text-center space-y-3.5">
          <ToqgerTerminalPortrait />
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--crest-btn-bg)] border border-[var(--crest-btn-border)]">
              <ToqgerCrestIcon className="w-4 h-4" />
              <span className="tq-station-badge text-[10px] font-semibold uppercase text-[#7E621A]">
                Super Sentai #38 · ToQGer
              </span>
            </div>
            <h3 className="mt-2 text-[17px] font-semibold text-[var(--ink-primary)]">
              Buttercream Rainbow Line
            </h3>
          </div>
          <p className="text-[13px] leading-relaxed text-[var(--ink-secondary)]">
            Personal railway bio-link station for{' '}
            <span className="font-medium text-[var(--ink-primary)]">{profile.displayName}</span>{' '}
            (@{profile.handle}) — crafted in warm pastel buttercream and Imagination rails.
          </p>
        </div>

        <div className="rounded-[20px] border border-[var(--color-border-default)] bg-[#FFFDF6]/90 px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--crest-btn-bg)] border border-[var(--crest-btn-border)] text-[#8C691C] shrink-0">
              <CloudIcon className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-medium text-[var(--ink-primary)]">
                Imagination Steam
              </p>
              <p className="text-[12px] text-[var(--ink-secondary)]">
                Gentle vanilla steam &amp; rainbow sparkles
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={atmosphereEnabled}
            aria-label="Imagination Steam"
            onClick={onToggleAtmosphere}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer shrink-0 ${
              atmosphereEnabled
                ? 'bg-[var(--color-accent-mint)] border-[var(--primitive-color-ressha-green-mid)] text-[#26523B]'
                : 'bg-[var(--color-accent-butter)]/55 border-[var(--color-border-default)] text-[var(--ink-secondary)]'
            }`}
          >
            <span>{atmosphereEnabled ? 'On' : 'Off'}</span>
          </button>
        </div>

        {isUnlocked ? (
          <button
            type="button"
            onClick={onOpenStudio}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#241C14] hover:bg-[#3A2E22] text-[#FFFDF6] text-[14px] font-semibold transition-colors cursor-pointer"
          >
            <UnlockIcon className="w-4 h-4" aria-hidden="true" />
            <span>Open Studio</span>
          </button>
        ) : showPasswordForm ? (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="rounded-[20px] border border-[var(--color-border-default)] bg-[#FFFDF6] p-4 space-y-3"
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
              className="w-full rounded-xl border border-[var(--color-border-default)] bg-white px-3.5 py-2.5 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/60 focus:outline-none focus:border-[var(--color-focus-ring)]"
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
                className="px-3.5 py-2 rounded-full text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--color-accent-butter)]/45 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isVerifying || cooldownSeconds > 0}
                className="px-4 py-2 rounded-full bg-[#241C14] hover:bg-[#3A2E22] disabled:opacity-50 disabled:cursor-not-allowed text-[#FFFDF6] text-[13px] font-semibold transition-colors cursor-pointer"
              >
                {isVerifying ? 'Verifying…' : 'Unlock'}
              </button>
            </div>
          </form>
        ) : null}

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-[var(--ink-secondary)]/80">
            Self-owned Rainbow Line bio-link
          </span>
          {!isUnlocked && !showPasswordForm && (
            <button
              type="button"
              aria-label="Unlock Studio"
              title="Unlock Studio"
              onClick={() => setShowPasswordForm(true)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--ink-secondary)]/70 hover:text-[var(--ink-primary)] hover:bg-[var(--color-accent-butter)]/55 transition-colors cursor-pointer"
            >
              <LockIcon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
