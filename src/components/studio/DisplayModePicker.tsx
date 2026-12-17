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
      className="relative w-full h-16 rounded-xl overflow-hidden border border-[rgba(216,198,152,0.7)] bg-gradient-to-b from-[#FFF8E0] to-[#F6FAFD] p-1.5 flex flex-col justify-center"
    >
      {mode === 'classic' && (
        <div className="w-full h-7 rounded-full border border-[rgba(216,198,152,0.85)] bg-white/90 px-1.5 flex items-center gap-1.5">
          <span className="w-4 h-4 rounded-full bg-[#F6E5AF] shrink-0" />
          <span className="h-1.5 flex-1 rounded-full bg-[#211B14]/70" />
        </div>
      )}

      {mode === 'featured' && (
        <div className="w-full h-full rounded-lg border border-[rgba(216,198,152,0.85)] bg-white/85 p-1 flex flex-col justify-between">
          <div className="w-full h-7 rounded bg-gradient-to-br from-[#F6E5AF] to-[#D6EEFC]" />
          <span className="mx-auto w-9 h-1.5 rounded-full bg-[#211B14]/70" />
        </div>
      )}

      {mode === 'cards' && (
        <div className="relative w-full h-full flex items-center justify-center">
          <span className="w-6 h-8 rounded bg-[#D6EEFC] border border-white shadow-xs -rotate-12 -translate-x-2.5" />
          <span className="w-6 h-8 rounded bg-[#F6E5AF] border border-white shadow-xs rotate-12 translate-x-2.5" />
          <span className="absolute w-7 h-9 rounded bg-gradient-to-b from-[#FFF8E0] to-[#D6EEFC] border border-[rgba(216,198,152,0.9)] shadow-sm" />
        </div>
      )}

      {mode === 'grid' && (
        <div className="w-full h-full grid grid-cols-2 gap-1">
          <div className="rounded bg-gradient-to-b from-[#F6E5AF] to-[#FFFDF4] border border-[rgba(216,198,152,0.6)]" />
          <div className="grid grid-rows-2 gap-1">
            <div className="rounded bg-[#D6EEFC]/80 border border-[rgba(182,214,232,0.7)]" />
            <div className="rounded bg-[#F6E5AF]/80 border border-[rgba(216,198,152,0.7)]" />
          </div>
        </div>
      )}

      {mode === 'carousel' && (
        <div className="w-full h-full flex flex-col justify-between">
          <div className="flex items-center gap-1 h-9">
            <span className="w-2.5 h-8 rounded-r bg-[#D6EEFC]/80" />
            <span className="flex-1 h-9 rounded bg-gradient-to-br from-[#F6E5AF] to-[#D6EEFC] border border-[rgba(216,198,152,0.75)]" />
            <span className="w-2.5 h-8 rounded-l bg-[#F6E5AF]/80" />
          </div>
          <div className="flex justify-center gap-1">
            <span className="w-2 h-1 rounded-full bg-[#211B14]/75" />
            <span className="w-1 h-1 rounded-full bg-[#211B14]/30" />
            <span className="w-1 h-1 rounded-full bg-[#211B14]/30" />
          </div>
        </div>
      )}

      {mode === 'profile' && (
        <div className="w-full h-full flex flex-col items-center justify-between">
          <div className="w-full grid grid-cols-3 gap-0.5 h-5">
            <span className="rounded-tl bg-[#F6E5AF]" />
            <span className="bg-[#D6EEFC]" />
            <span className="rounded-tr bg-[#F6E5AF]/75" />
          </div>
          <span className="-mt-3 w-4 h-4 rounded-full bg-[#FFFDF4] border border-[rgba(216,198,152,0.95)]" />
          <span className="w-8 h-2 rounded-full bg-[#211B14]/75" />
        </div>
      )}

      {mode === 'single' && (
        <div className="w-full h-full flex flex-col items-center justify-between">
          <div className="w-9 h-9 rounded-md bg-gradient-to-br from-[#F6E5AF] to-[#D6EEFC] border border-[rgba(216,198,152,0.85)]" />
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-1 rounded-full bg-[#211B14]/75" />
            <span className="w-1 h-1 rounded-full bg-[#211B14]/30" />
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
                  ? 'border-[#5B7E96] bg-[#FFF8E0] ring-2 ring-[#D6EEFC] shadow-sm'
                  : 'border-[rgba(216,198,152,0.85)] bg-[#FFFDF7] hover:bg-[#FFF8E0]/60'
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
