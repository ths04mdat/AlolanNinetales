import type { CSSProperties } from 'react';
import { resolveLocalizedText, type Locale } from '../../../shared/i18n';
import type { StatusEffect } from '../../../shared/schema';
import en from '../../i18n/en.json';

export interface StatusEffectsBarProps {
  effects: readonly StatusEffect[];
  activeEffectId: string | null;
  locale?: Locale;
  label?: string;
  onToggleEffect: (effectId: string | null) => void;
}

const SAFE_CSS_VAR_RE = /^--[a-z0-9-]+$/i;

function resolveTokenVar(tokenVar: string): string {
  return SAFE_CSS_VAR_RE.test(tokenVar) ? tokenVar : '--mc-torch';
}

/**
 * Clickable pastel chalk status-effect chips that filter the storefront feed.
 * Clicking the active chip clears the filter back to null.
 */
export function StatusEffectsBar({
  effects,
  activeEffectId,
  locale = 'en',
  label,
  onToggleEffect,
}: StatusEffectsBarProps) {
  if (effects.length === 0) {
    return null;
  }

  return (
    <div
      role="group"
      aria-label={label ?? en.statusEffects.label}
      className="flex flex-wrap items-center justify-center gap-2 w-full"
    >
      {effects.map((effect) => {
        const isActive = activeEffectId === effect.id;
        const safeTokenVar = resolveTokenVar(effect.tokenVar);
        const displayLabel = resolveLocalizedText(effect.label, effect.translations, locale);
        const chipStyle = {
          '--effect-color': `var(${safeTokenVar})`,
        } as CSSProperties;

        return (
          <button
            key={effect.id}
            type="button"
            aria-pressed={isActive}
            style={chipStyle}
            onClick={() => onToggleEffect(isActive ? null : effect.id)}
            className={`inline-flex items-center gap-2 min-h-11 min-w-11 px-3 py-2 text-sm font-medium rounded-[var(--radius-voxel)] border-[1.5px] cursor-pointer select-none transition-colors ${
              isActive
                ? 'bg-[var(--chalk-tile-active)] border-[var(--effect-color)] text-[var(--chalk-white)] shadow-[3px_3px_0_var(--chalk-shadow-hard)]'
                : 'bg-[var(--chalk-card)] border-[var(--chalk-line)] text-[var(--chalk-dust)] hover:border-[var(--effect-color)] hover:text-[var(--chalk-white)] shadow-[2px_2px_0_var(--chalk-shadow-hard)]'
            }`}
          >
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 shrink-0 rounded-[2px] bg-[var(--effect-color)] border border-[var(--chalk-board)]"
            />
            <span className="truncate">{displayLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
