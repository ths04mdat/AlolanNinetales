import { memo } from 'react';
import type { HeaderShape, HeaderStyle } from '../../types/config';

export interface HeaderStylePickerProps {
  value: HeaderStyle;
  shape?: HeaderShape;
  onChangeStyle: (style: HeaderStyle) => void;
  onChangeShape: (shape: HeaderShape) => void;
}

interface HeaderStyleOption {
  id: HeaderStyle;
  label: string;
  caption: string;
}

interface ShapePresetOption {
  id: HeaderShape;
  label: string;
  previewClass: string;
}

const HEADER_STYLE_OPTIONS: readonly HeaderStyleOption[] = [
  { id: 'classic', label: 'Classic', caption: 'Centered circle avatar' },
  { id: 'hero', label: 'Hero', caption: 'Full-width feather fade' },
  { id: 'banner', label: 'Banner', caption: 'Top cover + avatar ring' },
  { id: 'cutout', label: 'Cutout', caption: 'Soft pastel portrait fade' },
  { id: 'shape', label: 'Shape', caption: 'Sculpted organic frame' },
];

const SHAPE_PRESET_OPTIONS: readonly ShapePresetOption[] = [
  { id: 'lobe', label: 'Lobe', previewClass: 'tq-shape-lobe w-10 h-6' },
  { id: 'squircle', label: 'Squircle', previewClass: 'tq-shape-squircle w-7 h-7' },
  { id: 'arch', label: 'Arch', previewClass: 'tq-shape-arch w-7 h-8' },
  { id: 'flower', label: 'Flower', previewClass: 'tq-shape-flower w-8 h-8' },
  { id: 'hexagon', label: 'Hexagon', previewClass: 'tq-shape-hexagon w-8 h-8' },
  { id: 'star', label: 'Star', previewClass: 'tq-shape-star w-8 h-8' },
];

function HeaderMiniPreview({ style }: { style: HeaderStyle }) {
  return (
    <div
      aria-hidden="true"
      className="relative w-full h-20 rounded-2xl overflow-hidden border border-[var(--color-border-default)] bg-gradient-to-b from-[var(--primitive-color-cream-100)] via-[var(--primitive-color-cream-50)] to-[#FBF2DC] flex flex-col items-center justify-end pb-2.5"
    >
      {style === 'classic' && (
        <>
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[var(--color-accent-butter)] to-[var(--color-accent-apricot)] border-2 border-white shadow-sm mb-1.5 flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--ink-primary)]/65" />
          </div>
          <span className="w-10 h-1.5 rounded-full bg-[var(--ink-primary)]/75 mb-1" />
          <span className="w-7 h-1 rounded-full bg-[var(--ink-secondary)]/45" />
        </>
      )}

      {style === 'hero' && (
        <>
          <div className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-[var(--color-accent-apricot)] via-[var(--color-accent-butter)]/80 to-[var(--primitive-color-cream-50)]" />
          <div className="relative z-10 flex flex-col items-center">
            <span className="w-4 h-4 rounded-full bg-[var(--ink-primary)]/60 mb-1.5" />
            <span className="w-11 h-1.5 rounded-full bg-[var(--ink-primary)]/75 mb-1" />
            <span className="w-7 h-1 rounded-full bg-[var(--ink-secondary)]/45" />
          </div>
        </>
      )}

      {style === 'banner' && (
        <>
          <div className="absolute inset-x-0 top-0 h-8 bg-gradient-to-r from-[var(--color-accent-coral)] via-[var(--color-accent-butter)] to-[var(--color-accent-sky)] border-b border-[var(--color-border-default)]" />
          <div className="relative z-10 w-7 h-7 rounded-full bg-gradient-to-br from-[var(--color-accent-butter)] to-[var(--color-accent-sakura)] border-2 border-white shadow-sm mb-1" />
          <span className="w-10 h-1.5 rounded-full bg-[var(--ink-primary)]/75 mb-1" />
          <span className="w-6 h-1 rounded-full bg-[var(--ink-secondary)]/45" />
        </>
      )}

      {style === 'cutout' && (
        <>
          <div className="relative flex items-center justify-center mb-1">
            <span className="absolute w-10 h-10 rounded-full bg-[var(--color-accent-butter)]/85 blur-[4px]" />
            <span className="relative w-6 h-8 rounded-t-full bg-gradient-to-b from-[var(--ink-primary)]/75 to-transparent" />
          </div>
          <span className="w-10 h-1.5 rounded-full bg-[var(--ink-primary)]/75 mb-1" />
          <span className="w-6 h-1 rounded-full bg-[var(--ink-secondary)]/45" />
        </>
      )}

      {style === 'shape' && (
        <>
          <div className="w-11 h-7 tq-shape-lobe bg-gradient-to-br from-[var(--color-accent-butter)] to-[var(--color-accent-sky)] border border-white/70 mb-1.5 flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--ink-primary)]/65" />
          </div>
          <span className="w-10 h-1.5 rounded-full bg-[var(--ink-primary)]/75 mb-1" />
          <span className="w-6 h-1 rounded-full bg-[var(--ink-secondary)]/45" />
        </>
      )}
    </div>
  );
}

/**
 * Visual picker for all 5 unlocked header layouts (`Classic`, `Hero`, `Banner`, `Cutout`, `Shape`)
 * plus all 6 organic shape presets when `shape` is active.
 */
export const HeaderStylePicker = memo(function HeaderStylePicker({
  value,
  shape = 'lobe',
  onChangeStyle,
  onChangeShape,
}: HeaderStylePickerProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
          Header layout (all 5 unlocked)
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {HEADER_STYLE_OPTIONS.map((option) => {
          const isSelected = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-label={`Header style: ${option.label}`}
              aria-pressed={isSelected}
              onClick={() => onChangeStyle(option.id)}
              className={`group rounded-2xl p-2 text-center border transition-all cursor-pointer ${
                isSelected
                  ? 'border-[var(--color-focus-ring)] bg-[var(--primitive-color-cream-100)] ring-2 ring-[var(--color-accent-sky)] shadow-sm'
                  : 'border-[var(--color-border-default)] bg-[var(--primitive-color-cream-50)] hover:bg-[var(--primitive-color-cream-100)]/60'
              }`}
            >
              <HeaderMiniPreview style={option.id} />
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

      {value === 'shape' && (
        <div className="rounded-2xl border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 p-3 space-y-2.5">
          <p className="text-[12px] font-semibold text-[var(--ink-secondary)]">
            Organic shape preset
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {SHAPE_PRESET_OPTIONS.map((preset) => {
              const isSelected = shape === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-label={`Shape preset: ${preset.label}`}
                  aria-pressed={isSelected}
                  onClick={() => onChangeShape(preset.id)}
                  className={`flex flex-col items-center justify-center gap-1.5 rounded-xl py-2 px-1.5 border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[var(--color-focus-ring)] bg-[var(--primitive-color-cream-100)] ring-2 ring-[var(--color-accent-sky)]'
                      : 'border-[var(--color-border-default)] bg-white/80 hover:bg-[var(--primitive-color-cream-100)]/50'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`${preset.previewClass} block bg-gradient-to-br from-[var(--color-accent-butter)] to-[var(--color-accent-sky)] border border-[var(--color-border-default)]`}
                  />
                  <span className="text-[11px] font-medium text-[var(--ink-primary)]">
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
