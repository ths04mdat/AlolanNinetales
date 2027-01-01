import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import type { SocialLink } from '../../../shared/schema';
import { sanitizeExternalUrl } from '../../../shared/sanitize';
import { playChalkTap } from '../../lib/chalkAudio';
import { useI18n } from '../../lib/i18nContext';
import { HOTBAR_SPECS, SOCIAL_FILL_ORDER, type SlotVisualSpec } from './hotbarLoadout';
import { MinecraftHudVitals } from './MinecraftHudVitals';

export interface HotbarQuickActions {
  onCopyLink?: () => void;
  onToggleMusic?: () => void;
  onToggleJukebox?: () => void;
  onOpenOfficialOst?: () => void;
  musicPlaying?: boolean;
  jukeboxOpen?: boolean;
  showMusicHint?: boolean;
  musicLabel?: string;
}

export interface ChalkHotbarProps {
  socials: readonly SocialLink[];
  soundEnabled: boolean;
  onSlotSelect?: (index: number, social: SocialLink) => void;
  onTrackClick?: (social: SocialLink) => void;
  onHotkeyUsed?: () => void;
  quickActions?: HotbarQuickActions;
  xpLevel?: number;
  xpPercent?: number;
  floating?: boolean;
  isPreview?: boolean;
  showVitals?: boolean;
}

type HotbarSlotItem =
  | { kind: 'social'; id: string; label: string; safeUrl: string; social: SocialLink; spec: SlotVisualSpec }
  | { kind: 'copy' | 'showcase'; id: string; label: string; spec: SlotVisualSpec }
  | { kind: 'music'; id: string; label: string; playing: boolean; spec: SlotVisualSpec }
  | { kind: 'empty'; id: string; spec: SlotVisualSpec };

const INPUT_SEL = 'input, textarea, select, [contenteditable="true"]';
const INTERACTIVE_SEL = 'button, a, summary, [role="button"], [role="link"]';

function hasClosest(target: EventTarget | null, selector: string, checkEditable = false): boolean {
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  return [target, active].some(
    (el) => el instanceof HTMLElement && ((checkEditable && el.isContentEditable) || Boolean(el.closest(selector))),
  );
}

/**
 * 10-slot Minecraft Pale Garden HUD Hotbar (Left-Hand [F] Totem + 9 main slots 1–9)
 * with item-masked enchantment shimmer, cursor-following Minecraft weapon tooltips, and 1–9 + F hotkeys.
 */
export function ChalkHotbar({
  socials,
  soundEnabled,
  onSlotSelect,
  onTrackClick,
  onHotkeyUsed,
  quickActions,
  xpLevel,
  xpPercent,
  floating = false,
  isPreview = false,
  showVitals = true,
}: ChalkHotbarProps) {
  const dict = useI18n();
  const [armedIndex, setArmedIndex] = useState<number | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const slotRefs = useRef<Array<HTMLElement | null>>([]);

  const slots = useMemo<HotbarSlotItem[]>(() => {
    const validSocials: Array<{ social: SocialLink; safeUrl: string }> = [];
    for (const social of socials) {
      const safeUrl = sanitizeExternalUrl(social.url);
      if (safeUrl) validSocials.push({ social, safeUrl });
      if (validSocials.length === HOTBAR_SPECS.length) break;
    }

    const hasCopy = Boolean(quickActions?.onCopyLink);
    const hasMusic = Boolean(quickActions?.onToggleMusic);
    if (validSocials.length === 0 && !hasCopy && !hasMusic) return [];

    const result: HotbarSlotItem[] = HOTBAR_SPECS.map((spec, idx) => ({ kind: 'empty', id: `empty-${idx}`, spec }));
    const open = SOCIAL_FILL_ORDER.filter((idx) => !(hasCopy && idx === 9) && !(hasMusic && idx === 0));
    validSocials.slice(0, open.length).forEach(({ social, safeUrl }, i) => {
      const idx = open[i];
      result[idx] = { kind: 'social', id: social.id, label: social.label, safeUrl, social, spec: HOTBAR_SPECS[idx] };
    });

    if (hasCopy) result[9] = { kind: 'copy', id: 'action-copy-link', label: dict.hotbar.copyLink, spec: HOTBAR_SPECS[9] };
    if (hasMusic) {
      result[0] = {
        kind: 'music',
        id: 'action-music-toggle',
        label: quickActions?.musicPlaying ? dict.hotbar.musicPause : quickActions?.musicLabel || dict.hotbar.musicPlay,
        playing: Boolean(quickActions?.musicPlaying),
        spec: HOTBAR_SPECS[0],
      };
    }
    if (result[5].kind === 'empty' && showVitals) {
      result[5] = { kind: 'showcase', id: 'item-netherite-spear', label: HOTBAR_SPECS[5].itemName, spec: HOTBAR_SPECS[5] };
    }
    return result;
  }, [
    dict.hotbar.copyLink,
    dict.hotbar.musicPause,
    dict.hotbar.musicPlay,
    quickActions?.musicLabel,
    quickActions?.musicPlaying,
    quickActions?.onCopyLink,
    quickActions?.onToggleMusic,
    showVitals,
    socials,
  ]);

  const activeArmed = armedIndex !== null && slots[armedIndex]?.kind !== 'empty' ? armedIndex : null;
  const activePreview = previewIndex !== null && slots[previewIndex]?.kind !== 'empty' ? previewIndex : null;
  const displayIndex = activePreview ?? activeArmed;

  useEffect(() => {
    if (isPreview || slots.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]') !== null || hasClosest(e.target, INPUT_SEL, true)) return;

      if (e.key === 'Escape') {
        if (activeArmed !== null) {
          setArmedIndex(null);
          setPreviewIndex(null);
          setPointerPos(null);
        }
        return;
      }

      const idx = e.key >= '1' && e.key <= '9' ? Number(e.key) : e.key === 'f' || e.key === 'F' ? 0 : null;
      if (idx !== null) {
        const entry = slots[idx];
        if (!entry || entry.kind === 'empty') return;
        e.preventDefault();
        setPointerPos(null);
        setArmedIndex(idx);
        setPreviewIndex(idx);
        playChalkTap('slot', soundEnabled);
        if (entry.kind === 'social') onSlotSelect?.(idx - 1, entry.social);
        onHotkeyUsed?.();
        return;
      }

      if (e.key === 'Enter' && activeArmed !== null && !hasClosest(e.target, INTERACTIVE_SEL)) {
        const el = slotRefs.current[activeArmed];
        if (el) {
          e.preventDefault();
          el.click();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeArmed, isPreview, onHotkeyUsed, onSlotSelect, slots, soundEnabled]);

  useEffect(() => {
    if (isPreview) return;
    const clear = () => {
      setPreviewIndex(null);
      setPointerPos(null);
    };
    window.addEventListener('scroll', clear, { passive: true });
    return () => window.removeEventListener('scroll', clear);
  }, [isPreview]);

  if (slots.length === 0) return null;

  const activeEntry = displayIndex !== null ? slots[displayIndex] : null;
  const activeSpec = activeEntry && activeEntry.kind !== 'empty' ? activeEntry.spec : null;
  const titleTone =
    activeSpec?.itemId === 'totem'
      ? 'text-[var(--mc-gold-heart-pastel)]'
      : activeSpec?.enchanted
        ? 'text-[var(--mc-soul-pastel)]'
        : 'text-[var(--ink-on-dusk)]';

  let tooltipStyle: CSSProperties | undefined;
  let tooltipPosClass = 'absolute bottom-14 left-1/2 -translate-x-1/2 z-30';
  if (!isPreview && displayIndex !== null && typeof window !== 'undefined') {
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const tipWidth = 228;
    tooltipPosClass = 'fixed z-[60]';
    if (pointerPos) {
      tooltipStyle = {
        left: `${Math.min(vw - tipWidth - 10, Math.max(10, pointerPos.x + 14))}px`,
        bottom: `${Math.min(vh - 20, Math.max(12, vh - pointerPos.y + 14))}px`,
      };
    } else {
      const rect = slotRefs.current[displayIndex]?.getBoundingClientRect();
      tooltipStyle =
        rect && rect.width > 0
          ? {
              left: `${Math.min(vw - tipWidth - 10, Math.max(10, rect.left + rect.width / 2 - tipWidth / 2))}px`,
              bottom: `${Math.max(12, vh - rect.top + 8)}px`,
            }
          : { left: '50%', bottom: '72px', transform: 'translateX(-50%)' };
    }
  }

  const wrapperClass = floating
    ? isPreview
      ? 'sticky bottom-2 mx-auto z-20 w-[min(556px,calc(100%-0.75rem))] flex flex-col gap-1'
      : 'fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[min(568px,calc(100vw-20px))] pb-[env(safe-area-inset-bottom)] flex flex-col gap-1'
    : 'relative z-20 flex flex-col items-center gap-1 w-full max-w-[568px] mx-auto px-2 pb-4 pt-1';

  const onPointerMoveSlot = (idx: number) => (e: MouseEvent) => {
    setPreviewIndex((prev) => {
      if (prev !== idx && soundEnabled) playChalkTap('hover', true);
      return idx;
    });
    if (e.clientX || e.clientY) setPointerPos({ x: e.clientX, y: e.clientY });
  };

  const renderSlot = (slot: HotbarSlotItem, idx: number) => {
    const selected = displayIndex === idx;
    const sizeCls = slot.spec.isOffhand ? 'min-w-11 min-h-11 w-11 h-11 sm:w-[50px] sm:h-[50px]' : 'aspect-square min-h-11 w-full';

    if (slot.kind === 'empty') {
      return (
        <span key={slot.id} data-empty="true" data-slot-key={slot.spec.slotKey} aria-hidden="true" className={`mc-hotbar-slot relative inline-flex items-center justify-center ${sizeCls} opacity-60 select-none`}>
          <span className="mc-mono absolute top-0.5 left-1 text-[9px] leading-none text-[var(--ink-on-dusk)] opacity-55">{slot.spec.slotKey}</span>
        </span>
      );
    }

    const iconCls = `mc-hotbar-item mc-hotbar-item-${slot.spec.itemId}${slot.spec.enchanted ? ' mc-hotbar-item-enchanted' : ''}${slot.kind === 'music' && slot.playing ? ' mc-note-pulse' : ''}`;
    const shared = {
      ref: (el: HTMLElement | null) => { slotRefs.current[idx] = el; },
      'data-selected': selected ? 'true' : 'false',
      'data-slot-key': slot.spec.slotKey,
      'data-item': slot.spec.itemId,
      'data-enchanted': slot.spec.enchanted ? 'true' : 'false',
      onFocus: () => { setPointerPos(null); setPreviewIndex(idx); },
      onBlur: () => setPreviewIndex(null),
      onMouseEnter: onPointerMoveSlot(idx),
      onMouseMove: onPointerMoveSlot(idx),
      onMouseLeave: () => { setPreviewIndex(null); setArmedIndex(null); setPointerPos(null); },
    };

    const inner = (
      <>
        <span aria-hidden="true" className={iconCls}>
          {slot.spec.enchanted && <span className="mc-hotbar-glint" />}
        </span>
        {slot.kind === 'music' && slot.playing && (
          <span aria-hidden="true" className="mc-note-pulse absolute top-0.5 right-1 z-[2] text-[10px] leading-none text-[var(--mc-soul-pastel)] font-bold">♪</span>
        )}
        {slot.kind === 'music' && !slot.playing && quickActions?.showMusicHint && (
          <span aria-hidden="true" className="mc-music-hint-dot absolute top-1 right-1 z-[2]" />
        )}
        <span aria-hidden="true" className={`mc-mono absolute top-0.5 left-1 z-[2] text-[9px] leading-none font-medium ${selected ? 'text-[var(--mc-creaking-pastel)]' : 'text-[var(--ink-on-dusk)] opacity-70'}`}>
          {slot.spec.slotKey}
        </span>
      </>
    );

    if (slot.kind === 'social') {
      return (
        <a
          key={slot.id}
          {...shared}
          href={slot.safeUrl}
          target="_blank"
          rel="noopener noreferrer me"
          aria-label={dict.hotbar.openLink.replace('{label}', slot.label)}
          onClick={() => { setPreviewIndex(idx); playChalkTap('slot', soundEnabled); onTrackClick?.(slot.social); }}
          className={`mc-hotbar-slot relative inline-flex items-center justify-center ${sizeCls} text-[var(--ink-on-dusk)]`}
        >
          {inner}
        </a>
      );
    }

    return (
      <button
        key={slot.id}
        {...shared}
        type="button"
        aria-label={slot.label}
        aria-pressed={slot.kind === 'music' ? slot.playing : undefined}
        data-showcase={slot.kind === 'showcase' ? 'true' : undefined}
        onClick={() => {
          setPreviewIndex(idx);
          if (slot.kind === 'music') {
            quickActions?.onToggleMusic?.();
          } else if (slot.kind === 'copy') {
            quickActions?.onCopyLink?.();
          } else {
            playChalkTap('slot', soundEnabled);
          }
        }}
        className={`mc-hotbar-slot relative inline-flex items-center justify-center ${sizeCls} text-[var(--ink-on-dusk)] cursor-pointer`}
      >
        {inner}
      </button>
    );
  };

  const tooltipNode =
    activeEntry && activeEntry.kind !== 'empty' && activeSpec ? (
      <div
        role="tooltip"
        aria-live="polite"
        data-item-tooltip={activeSpec.itemId}
        style={tooltipStyle}
        className={`mc-item-tooltip mc-mono pointer-events-none ${tooltipPosClass} px-3 py-2 text-left text-[11px] sm:text-xs leading-snug w-max max-w-[min(248px,calc(100vw-20px))]`}
      >
        <p className={`m-0 italic font-semibold text-xs sm:text-[13px] ${titleTone}`}>{activeEntry.label}</p>
        {activeEntry.label !== activeSpec.itemName && <p className="m-0 text-[10px] text-[var(--ink-on-dusk)] opacity-65">{activeSpec.itemName}</p>}
        {activeSpec.enchants && (
          <div className="mt-0.5 flex flex-col text-[10px] sm:text-[11px] text-[var(--mc-enchant-pastel)] opacity-90">
            {activeSpec.enchants.map((ench) => <span key={ench}>{ench}</span>)}
          </div>
        )}
        {activeSpec.handHeading && <p className="m-0 mt-1.5 text-[10px] sm:text-[11px] text-[var(--ink-on-dusk)] opacity-70">{activeSpec.handHeading}</p>}
        <div className="flex flex-col text-[10px] sm:text-[11px] text-[var(--mc-xp-pastel)] mc-tabular pl-1.5">
          {activeSpec.stats.map((stat) => <span key={stat}>{stat}</span>)}
        </div>
      </div>
    ) : null;

  return (
    <nav aria-label={dict.hotbar.label} className={wrapperClass}>
      {tooltipNode ? (
        !isPreview && typeof document !== 'undefined' ? createPortal(tooltipNode, document.body) : tooltipNode
      ) : (
        <p aria-live="polite" className="sr-only">{dict.hotbar.keyboardHint}</p>
      )}

      <div className="flex items-end gap-1 sm:gap-2.5 w-full">
        {slots[0] && (
          <div className="shrink-0 flex flex-col items-center gap-1">
            {quickActions?.onToggleJukebox && showVitals && (
              <button
                type="button"
                data-jukebox-trigger="true"
                aria-expanded={Boolean(quickActions.jukeboxOpen)}
                aria-label={dict.jukebox.openMixer}
                title={dict.jukebox.openMixer}
                onClick={quickActions.onToggleJukebox}
                className={`mc-hud-frame mc-hud-offhand-frame min-w-11 min-h-11 w-11 h-11 sm:w-[56px] sm:h-11 inline-flex items-center justify-center p-1.5 cursor-pointer transition-transform hover:-translate-y-0.5 ${
                  quickActions.jukeboxOpen ? 'border-[var(--mc-creaking-pastel)]' : ''
                }`.trim()}
              >
                <img
                  src="/assets/chalk/motifs/jukebox-disc.webp"
                  alt=""
                  aria-hidden="true"
                  className={`w-7 h-7 object-contain select-none ${quickActions.musicPlaying ? 'mc-disc-spinning' : ''}`.trim()}
                />
              </button>
            )}
            <div data-offhand="left" className="mc-hud-frame mc-hud-offhand-frame shrink-0 p-[3px] sm:p-[5px]">
              {renderSlot(slots[0], 0)}
            </div>
          </div>
        )}
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          {showVitals && <MinecraftHudVitals level={xpLevel} xpPercent={xpPercent} />}
          <div className="mc-hud-frame grid grid-cols-9 gap-[1.5px] sm:gap-[3px] p-[3px] sm:p-[5px]">
            {slots.slice(1, 10).map((slot, i) => renderSlot(slot, i + 1))}
          </div>
        </div>
      </div>
    </nav>
  );
}
