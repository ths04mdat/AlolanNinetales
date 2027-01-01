import type { CSSProperties } from 'react';
import { resolveLocalizedText, type Locale } from '../../../shared/i18n';
import { getChalkMotifSpec } from '../../../shared/motifs';
import type { StatusEffect } from '../../../shared/schema';
import { playChalkTap } from '../../lib/chalkAudio';
import { useI18n } from '../../lib/i18nContext';

export interface StatusEffectsBarProps {
  effects: readonly StatusEffect[];
  activeEffectId: string | null;
  locale?: Locale;
  label?: string;
  soundEnabled?: boolean;
  onToggleEffect: (effectId: string | null) => void;
}

const SAFE_CSS_VAR_RE = /^--[a-z0-9-]+$/i;

const EFFECT_GLASS_MAP: Record<string, string> = {
  '--mc-torch': 'mc-glass-amber',
  '--mc-emerald': 'mc-glass-mint',
  '--mc-diamond': 'mc-glass-soul',
  '--mc-grass': 'mc-glass-lime',
  '--mc-redstone': 'mc-glass-pink',
  '--mc-portal': 'mc-glass-lilac',
};

function resolveTokenVar(tokenVar: string): string {
  return SAFE_CSS_VAR_RE.test(tokenVar) ? tokenVar : '--mc-torch';
}

/**
 * Clickable colorful Stained Glass Pane status-effect chips paired with each effect's
 * hand-drawn chalk Minecraft motif inside a miniature oak-and-leather Item Frame.
 */
export function StatusEffectsBar({
  effects,
  activeEffectId,
  locale = 'en',
  label,
  soundEnabled = false,
  onToggleEffect,
}: StatusEffectsBarProps) {
  const dict = useI18n();

  if (effects.length === 0) {
    return null;
  }

  const singleRowClass = effects.length <= 4 ? 'sm:flex-nowrap' : '';

  return (
    <div
      role="group"
      aria-label={label ?? dict.statusEffects.label}
      className={`flex flex-wrap ${singleRowClass} items-center justify-center gap-1.5 sm:gap-2 w-full`.trim()}
    >
      {effects.map((effect) => {
        const isActive = activeEffectId === effect.id;
        const safeTokenVar = resolveTokenVar(effect.tokenVar);
        const glassClass = EFFECT_GLASS_MAP[safeTokenVar] ?? 'mc-glass-sky';
        const displayLabel = resolveLocalizedText(effect.label, effect.translations, locale);
        const motif = getChalkMotifSpec(effect.motifId);
        const chipStyle = {
          '--effect-color': `var(${safeTokenVar})`,
        } as CSSProperties;

        return (
          <button
            key={effect.id}
            type="button"
            aria-pressed={isActive}
            style={chipStyle}
            onClick={() => {
              playChalkTap(isActive ? 'potionOff' : 'potion', soundEnabled);
              onToggleEffect(isActive ? null : effect.id);
            }}
            className={`mc-stained-chip ${glassClass} inline-flex items-center gap-1.5 min-h-11 min-w-11 pl-1.5 pr-2.5 py-1 text-xs sm:text-[13px] font-semibold rounded-[var(--radius-card)] cursor-pointer select-none whitespace-nowrap transition-colors ${
              isActive
                ? 'border-[var(--effect-color)] text-[var(--effect-color)] shadow-[3px_3px_0_var(--chalk-shadow-hard)]'
                : 'text-[var(--chalk-white)] hover:border-[var(--effect-color)]'
            }`}
          >
            <span
              aria-hidden="true"
              data-size="xs"
              className="mc-item-frame-mini w-7 h-7"
            >
              <img
                src={motif.assetPath}
                alt=""
                loading="lazy"
                decoding="async"
                className="w-full h-full object-contain select-none"
              />
            </span>
            <span className="relative z-[1] truncate">{displayLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
