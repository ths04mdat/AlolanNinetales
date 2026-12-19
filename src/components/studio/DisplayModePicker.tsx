import { memo } from 'react';
import type { DisplayMode } from '../../types/config';

export interface DisplayModePickerProps {
  value: DisplayMode;
  onChange: (mode: DisplayMode) => void;
}

interface DisplayModeOption {
  id: DisplayMode;
  label: string;
  caption: string;
}

const DISPLAY_MODE_OPTIONS: readonly DisplayModeOption[] = [
  { id: 'classic', label: 'Classic', caption: 'Compact pill' },
  { id: 'featured', label: 'Featured', caption: '16:9 media card' },
  { id: 'cards', label: 'Cards', caption: 'Fanned stack' },
  { id: 'grid', label: 'Grid', caption: 'Bento collage' },
  { id: 'carousel', label: 'Carousel', caption: 'Swipeable slides' },
  { id: 'profile', label: 'Profile', caption: 'Social spotlight' },
  { id: 'single', label: 'Single', caption: 'Square spotlight' },
];

function DisplayModeMiniPreview({ mode }: { mode: DisplayMode }) {
  return (
    <div
      aria-hidden="true"
      className="relative w-full h-16 rounded-xl overflow-hidden border border-[var(--color-border-default)] bg-gradient-to-b from-[var(--primitive-color-cream-100)] to-[var(--primitive-color-cream-50)] p-1.5 flex flex-col justify-center"
    >
      {mode === 'classic' && (
        <div className="w-full h-7 rounded-full border border-[var(--color-border-default)] bg-white/90 px-1.5 flex items-center gap-1.5">
          <span className="w-4 h-4 rounded-full bg-[var(--color-accent-butter)] shrink-0" />
          <span className="h-1.5 flex-1 rounded-full bg-[var(--ink-primary)]/70" />
        </div>
      )}

      {mode === 'featured' && (
        <div className="w-full h-full rounded-lg border border-[var(--color-border-default)] bg-white/85 p-1 flex flex-col justify-between">
          <div className="w-full h-7 rounded bg-gradient-to-br from-[var(--color-accent-butter)] to-[var(--color-accent-sky)]" />
          <span className="mx-auto w-9 h-1.5 rounded-full bg-[var(--ink-primary)]/70" />
        </div>
      )}

      {mode === 'cards' && (
        <div className="relative w-full h-full flex items-center justify-center">
          <span className="w-6 h-8 rounded bg-[var(--color-accent-coral)] border border-white shadow-xs -rotate-12 -translate-x-2.5" />
          <span className="w-6 h-8 rounded bg-[var(--color-accent-butter)] border border-white shadow-xs rotate-12 translate-x-2.5" />
          <span className="absolute w-7 h-9 rounded bg-gradient-to-b from-[var(--primitive-color-cream-100)] to-[var(--color-accent-sky)] border border-[var(--color-border-default)] shadow-sm" />
        </div>
      )}

      {mode === 'grid' && (
        <div className="w-full h-full grid grid-cols-2 gap-1">
          <div className="rounded bg-gradient-to-b from-[var(--color-accent-butter)] to-[var(--primitive-color-cream-50)] border border-[var(--color-border-default)]" />
          <div className="grid grid-rows-2 gap-1">
            <div className="rounded bg-[var(--color-accent-sky)]/85 border border-[var(--primitive-color-ressha-blue-mid)]/60" />
            <div className="rounded bg-[var(--color-accent-mint)]/85 border border-[var(--primitive-color-ressha-green-mid)]/60" />
          </div>
        </div>
      )}

      {mode === 'carousel' && (
        <div className="w-full h-full flex flex-col justify-between">
          <div className="flex items-center gap-1 h-9">
            <span className="w-2.5 h-8 rounded-r bg-[var(--color-accent-sky)]/85" />
            <span className="flex-1 h-9 rounded bg-gradient-to-br from-[var(--color-accent-butter)] to-[var(--color-accent-apricot)] border border-[var(--color-border-default)]" />
            <span className="w-2.5 h-8 rounded-l bg-[var(--color-accent-sakura)]/85" />
          </div>
          <div className="flex justify-center gap-1">
            <span className="w-2 h-1 rounded-full bg-[var(--ink-primary)]/75" />
            <span className="w-1 h-1 rounded-full bg-[var(--ink-primary)]/30" />
            <span className="w-1 h-1 rounded-full bg-[var(--ink-primary)]/30" />
          </div>
        </div>
      )}

      {mode === 'profile' && (
        <div className="w-full h-full flex flex-col items-center justify-between">
          <div className="w-full grid grid-cols-3 gap-0.5 h-5">
            <span className="rounded-tl bg-[var(--color-accent-coral)]" />
            <span className="bg-[var(--color-accent-butter)]" />
            <span className="rounded-tr bg-[var(--color-accent-sky)]" />
          </div>
          <span className="-mt-3 w-4 h-4 rounded-full bg-[var(--primitive-color-cream-50)] border border-[var(--color-border-default)]" />
          <span className="w-8 h-2 rounded-full bg-[var(--ink-primary)]/75" />
        </div>
      )}

      {mode === 'single' && (
        <div className="w-full h-full flex flex-col items-center justify-between">
          <div className="w-9 h-9 rounded-md bg-gradient-to-br from-[var(--color-accent-butter)] to-[var(--color-accent-sky)] border border-[var(--color-border-default)]" />
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-1 rounded-full bg-[var(--ink-primary)]/75" />
            <span className="w-1 h-1 rounded-full bg-[var(--ink-primary)]/30" />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Visual picker for all 7 unlocked display modes (`Classic`, `Featured`, `Cards`, `Grid`, `Carousel`, `Profile`, `Single`).
 */
export const DisplayModePicker = memo(function DisplayModePicker({
  value,
  onChange,
}: DisplayModePickerProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
          Display mode (all 7 unlocked)
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {DISPLAY_MODE_OPTIONS.map((option) => {
          const isSelected = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-label={`Display mode: ${option.label}`}
              aria-pressed={isSelected}
              onClick={() => onChange(option.id)}
              className={`rounded-2xl p-2 text-center border transition-all cursor-pointer ${
                isSelected
                  ? 'border-[var(--color-focus-ring)] bg-[var(--primitive-color-cream-100)] ring-2 ring-[var(--color-accent-sky)] shadow-sm'
                  : 'border-[var(--color-border-default)] bg-[var(--primitive-color-cream-50)] hover:bg-[var(--primitive-color-cream-100)]/60'
              }`}
            >
              <DisplayModeMiniPreview mode={option.id} />
              <p className="mt-1.5 text-[12px] font-semibold text-[var(--ink-primary)]">
                {option.label}
              </p>
              <p className="text-[10px] leading-tight text-[var(--ink-secondary)]">
                {option.caption}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
});
