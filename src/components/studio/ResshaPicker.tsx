import { memo, useMemo, useState } from 'react';
import { Sparkles, SquareSlash } from 'lucide-react';
import {
  RESSHA_CATALOG,
  RESSHA_LINE_META,
  getResshaById,
} from '../../data/resshaCatalog';
import { resolveAssetUrl } from '../../lib/configValidation';
import type { ResshaCategory, ResshaId, ResshaSelection } from '../../types/config';

export interface ResshaPickerProps {
  value?: ResshaSelection;
  hasCustomThumbnail: boolean;
  defaultResshaId?: ResshaId;
  onSelect: (next?: ResshaSelection) => void;
  onClearCustomThumbnail?: () => void;
}

type CategoryFilter = 'all' | ResshaCategory;

const CATEGORY_TABS: readonly { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'steam', label: 'Steam' },
  { id: 'electric', label: 'Electric' },
  { id: 'support', label: 'Support' },
];

/**
 * Visual 10-train Super Sentai ToQGer Ressha picker allowing the Studio owner to assign
 * any steam, electric, or support train illustration to links with empty thumbnails,
 * opt out to monochrome icons (`'none'`), or revert to deterministic auto-matching (`undefined`).
 */
export const ResshaPicker = memo(function ResshaPicker({
  value,
  hasCustomThumbnail,
  defaultResshaId,
  onSelect,
  onClearCustomThumbnail,
}: ResshaPickerProps) {
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');

  const filteredTrains = useMemo(() => {
    if (activeCategory === 'all') return RESSHA_CATALOG;
    return RESSHA_CATALOG.filter((entry) => entry.category === activeCategory);
  }, [activeCategory]);

  const autoRessha = getResshaById(defaultResshaId);
  const isAutoSelected = value === undefined;
  const isNoneSelected = value === 'none';

  return (
    <div className="rounded-2xl border border-[var(--color-border-default)] bg-[var(--primitive-color-cream-50)]/95 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
          ToQGer Ressha Thumbnail
        </span>

        <div
          role="group"
          aria-label="Filter Ressha trains by category"
          className="flex flex-wrap items-center gap-1"
        >
          {CATEGORY_TABS.map((tab) => {
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveCategory(tab.id)}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--ink-primary)] border-[var(--ink-primary)] text-[var(--primitive-color-cream-50)]'
                    : 'bg-white border-[var(--color-border-default)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--primitive-color-cream-100)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {hasCustomThumbnail && (
        <div
          role="note"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--primitive-color-ressha-gold-mid)] bg-[var(--primitive-color-cream-100)] px-3 py-2 text-[12px] text-[var(--ink-primary)]"
        >
          <span>
            Custom photo thumbnail is currently active — your photo takes priority over Ressha art.
          </span>
          {onClearCustomThumbnail && (
            <button
              type="button"
              onClick={onClearCustomThumbnail}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--ink-primary)] text-[var(--primitive-color-cream-50)] hover:bg-[var(--primitive-color-ink-700)] transition-colors cursor-pointer shrink-0"
            >
              Use Ressha instead
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-label="Ressha: Auto (Default)"
          aria-pressed={isAutoSelected}
          onClick={() => onSelect(undefined)}
          className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer ${
            isAutoSelected
              ? 'border-[var(--color-focus-ring)] bg-[var(--primitive-color-cream-100)] ring-2 ring-[var(--color-accent-sky)] shadow-xs'
              : 'border-[var(--color-border-default)] bg-white/90 hover:bg-[var(--primitive-color-cream-100)]/65'
          }`}
        >
          <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--primitive-color-cream-200)]/75 border border-[var(--color-border-default)] text-[var(--ink-primary)] shrink-0 overflow-hidden">
            {autoRessha ? (
              <img
                src={resolveAssetUrl(autoRessha.thumbnailUrl)}
                alt=""
                aria-hidden="true"
                loading="lazy"
                className="w-7 h-7 object-contain"
              />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-semibold text-[var(--ink-primary)] truncate">
              Auto (Default)
            </span>
            <span className="block text-[10px] text-[var(--ink-secondary)] truncate">
              {autoRessha ? `Matches ${autoRessha.shortName}` : 'Smart train match'}
            </span>
          </span>
        </button>

        <button
          type="button"
          aria-label="Ressha: Icon only"
          aria-pressed={isNoneSelected}
          onClick={() => onSelect('none')}
          className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer ${
            isNoneSelected
              ? 'border-[var(--color-focus-ring)] bg-[var(--primitive-color-cream-100)] ring-2 ring-[var(--color-accent-sky)] shadow-xs'
              : 'border-[var(--color-border-default)] bg-white/90 hover:bg-[var(--primitive-color-cream-100)]/65'
          }`}
        >
          <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--primitive-color-cream-100)] border border-[var(--color-border-default)] text-[var(--ink-secondary)] shrink-0">
            <SquareSlash className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-semibold text-[var(--ink-primary)] truncate">
              Icon only
            </span>
            <span className="block text-[10px] text-[var(--ink-secondary)] truncate">
              Monochrome badge
            </span>
          </span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {filteredTrains.map((ressha) => {
          const isSelected = value === ressha.id;
          const lineStyle = RESSHA_LINE_META[ressha.lineColor];
          return (
            <button
              key={ressha.id}
              type="button"
              data-ressha-tile={ressha.id}
              aria-label={`Ressha: ${ressha.name}`}
              aria-pressed={isSelected}
              title={ressha.description}
              onClick={() => onSelect(ressha.id)}
              className={`group rounded-xl border p-2 flex flex-col items-center text-center gap-1 transition-all cursor-pointer ${
                isSelected
                  ? 'border-[var(--color-focus-ring)] bg-[var(--primitive-color-cream-100)] ring-2 ring-[var(--color-accent-sky)] shadow-xs'
                  : 'border-[var(--color-border-default)] bg-white/90 hover:bg-[var(--primitive-color-cream-100)]/60'
              }`}
            >
              <div className="relative w-11 h-11 rounded-xl flex items-center justify-center p-1 border"
                style={{
                  backgroundColor: lineStyle.softBg,
                  borderColor: lineStyle.border,
                }}
              >
                <img
                  src={resolveAssetUrl(ressha.thumbnailUrl)}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  className="w-10 h-10 object-contain select-none pointer-events-none"
                />
                <span
                  className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold leading-none border bg-[var(--primitive-color-cream-50)]"
                  style={{
                    color: lineStyle.ink,
                    borderColor: lineStyle.border,
                  }}
                >
                  {ressha.lineCode}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-[var(--ink-primary)] leading-tight line-clamp-1">
                {ressha.shortName}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
