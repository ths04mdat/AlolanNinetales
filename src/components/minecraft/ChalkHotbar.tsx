import { useEffect, useMemo, useRef, useState } from 'react';
import type { SocialLink } from '../../../shared/schema';
import { sanitizeExternalUrl } from '../../../shared/sanitize';
import en from '../../i18n/en.json';
import { playChalkTap } from '../../lib/chalkAudio';
import { ChalkPlatformIcon } from '../common/ChalkIcons';

export interface ChalkHotbarProps {
  socials: readonly SocialLink[];
  soundEnabled: boolean;
  onSlotSelect?: (index: number, social: SocialLink) => void;
  onTrackClick?: (social: SocialLink) => void;
  onHotkeyUsed?: () => void;
}

const INPUT_SELECTOR = 'input, textarea, select, [contenteditable="true"]';
const INTERACTIVE_SELECTOR = 'button, a, summary, [role="button"], [role="link"]';

function isTypingContext(target: EventTarget | null): boolean {
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  for (const candidate of [target, active]) {
    if (candidate instanceof HTMLElement) {
      if (candidate.isContentEditable || candidate.closest(INPUT_SELECTOR)) {
        return true;
      }
    }
  }
  return false;
}

function isInteractiveFocused(target: EventTarget | null): boolean {
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  for (const candidate of [target, active]) {
    if (candidate instanceof HTMLElement && candidate.closest(INTERACTIVE_SELECTOR)) {
      return true;
    }
  }
  return false;
}

/**
 * Nine-slot Minecraft-inspired chalk hotbar rendered as semantic external anchors
 * with desktop 1-9 keyboard selection and Enter activation.
 */
export function ChalkHotbar({
  socials,
  soundEnabled,
  onSlotSelect,
  onTrackClick,
  onHotkeyUsed,
}: ChalkHotbarProps) {
  const [armedIndex, setArmedIndex] = useState<number | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const slotRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  const visibleSlots = useMemo(() => {
    const valid: Array<{ social: SocialLink; safeUrl: string }> = [];
    for (const social of socials) {
      const safeUrl = sanitizeExternalUrl(social.url);
      if (safeUrl) {
        valid.push({ social, safeUrl });
      }
      if (valid.length === 9) {
        break;
      }
    }
    return valid;
  }, [socials]);

  const activeArmedIndex =
    armedIndex !== null && armedIndex < visibleSlots.length ? armedIndex : null;
  const activePreviewIndex =
    previewIndex !== null && previewIndex < visibleSlots.length ? previewIndex : null;
  const displayIndex = activePreviewIndex ?? activeArmedIndex;

  useEffect(() => {
    if (visibleSlots.length === 0) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (document.querySelector('[role="dialog"]') !== null || isTypingContext(event.target)) {
        return;
      }

      if (event.key === 'Escape') {
        if (activeArmedIndex !== null) {
          setArmedIndex(null);
          setPreviewIndex(null);
        }
        return;
      }

      if (event.key >= '1' && event.key <= '9') {
        const idx = Number(event.key) - 1;
        const entry = visibleSlots[idx];
        if (!entry) {
          return;
        }
        event.preventDefault();
        setArmedIndex(idx);
        setPreviewIndex(idx);
        playChalkTap('slot', soundEnabled);
        onSlotSelect?.(idx, entry.social);
        onHotkeyUsed?.();
        return;
      }

      if (event.key === 'Enter' && activeArmedIndex !== null) {
        if (isInteractiveFocused(event.target)) {
          return;
        }
        const anchor = slotRefs.current[activeArmedIndex];
        if (anchor) {
          event.preventDefault();
          anchor.click();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeArmedIndex, onHotkeyUsed, onSlotSelect, soundEnabled, visibleSlots]);

  if (visibleSlots.length === 0) {
    return null;
  }

  const activeEntry = displayIndex !== null ? visibleSlots[displayIndex] : null;
  const activeAnnouncement = activeEntry
    ? en.hotbar.selectedAnnouncement
        .replace('{slot}', String((displayIndex ?? 0) + 1))
        .replace('{label}', activeEntry.social.label)
    : en.hotbar.keyboardHint;

  return (
    <nav aria-label={en.hotbar.label} className="flex flex-col items-center gap-2 w-full">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {visibleSlots.map(({ social, safeUrl }, idx) => {
          const isSelected = displayIndex === idx;
          const slotNumber = idx + 1;
          const ariaLabel = en.hotbar.openLink.replace('{label}', social.label);

          return (
            <a
              key={social.id}
              ref={(el) => {
                slotRefs.current[idx] = el;
              }}
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer me"
              data-selected={isSelected ? 'true' : 'false'}
              aria-label={ariaLabel}
              title={social.label}
              onFocus={() => setPreviewIndex(idx)}
              onBlur={() => setPreviewIndex(null)}
              onMouseEnter={() => setPreviewIndex(idx)}
              onMouseLeave={() => {
                setPreviewIndex(null);
                setArmedIndex(null);
              }}
              onClick={() => {
                setPreviewIndex(idx);
                playChalkTap('slot', soundEnabled);
                onTrackClick?.(social);
              }}
              className="mc-hotbar-slot relative inline-flex items-center justify-center w-12 h-12 text-[var(--chalk-white)] hover:text-[var(--mc-torch)] focus-visible:text-[var(--mc-torch)]"
            >
              <ChalkPlatformIcon name={social.platform} className="w-5 h-5" />
              <span
                aria-hidden="true"
                className={`mc-mono absolute top-0.5 left-1 text-[10px] leading-none font-medium ${
                  isSelected ? 'text-[var(--mc-torch)]' : 'text-[var(--chalk-faint)]'
                }`}
              >
                {slotNumber}
              </span>
            </a>
          );
        })}
      </div>

      <p
        aria-live="polite"
        className={`m-0 min-h-5 text-xs tracking-wide px-2.5 py-0.5 rounded-[var(--radius-voxel)] border transition-colors ${
          activeEntry
            ? 'bg-[var(--chalk-card-elev)] border-[var(--mc-torch)] text-[var(--chalk-white)]'
            : 'border-transparent text-[var(--chalk-faint)] hidden sm:block'
        }`}
      >
        {activeAnnouncement}
      </p>
    </nav>
  );
}
