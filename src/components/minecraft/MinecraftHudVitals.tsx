import { useEffect, useState } from 'react';

export interface YearXpProgress {
  year: number;
  week: number;
  totalWeeks: number;
  percent: number;
}

export interface MinecraftHudVitalsProps {
  level?: number;
  xpPercent?: number;
  now?: Date;
  className?: string;
}

const FULL_UNITS = 10;
const ABSORPTION_HEARTS = 8; // Enchanted Golden Apple grants Absorption IV (8 golden hearts)
const HOUR_MS = 60 * 60 * 1000;

/**
 * Computes yearly XP bar level (= current year) and weekly stepped completion percentage.
 * Updates automatically every week of the year (e.g. Dec 30, 2026 => week 52/53 => 98.1%).
 */
export function computeYearXpProgress(now: Date = new Date()): YearXpProgress {
  const year = now.getFullYear();
  const startMs = new Date(year, 0, 1).getTime();
  const nextYearMs = new Date(year + 1, 0, 1).getTime();
  const todayMs = new Date(year, now.getMonth(), now.getDate()).getTime();
  const daysInYear = Math.max(365, Math.round((nextYearMs - startMs) / 86_400_000));
  const dayIndex = Math.min(daysInYear - 1, Math.max(0, Math.floor((todayMs - startMs) / 86_400_000)));
  const totalWeeks = Math.ceil(daysInYear / 7);
  const week = Math.min(totalWeeks, Math.floor(dayIndex / 7) + 1);
  const percent = Math.round((week / totalWeeks) * 1000) / 10;
  return { year, week, totalWeeks, percent };
}

/**
 * Hand-drawn pastel chalk Minecraft HUD vitals:
 * - Left: Full 10/10 Chainmail armor, 8 Enchanted Golden Apple absorption hearts, 10 full rose hearts
 * - Right: Full 10/10 Tropical Fish food icons
 * - Bottom: Tightly segmented 18-tick XP bar tracking weekly progress of the current year
 */
export function MinecraftHudVitals({
  level,
  xpPercent,
  now,
  className = '',
}: MinecraftHudVitalsProps) {
  const [liveProgress, setLiveProgress] = useState<YearXpProgress>(() => computeYearXpProgress(now));

  useEffect(() => {
    if (now) {
      setLiveProgress(computeYearXpProgress(now));
      return;
    }
    const id = window.setInterval(() => {
      setLiveProgress(computeYearXpProgress(new Date()));
    }, HOUR_MS);
    return () => window.clearInterval(id);
  }, [now]);

  const resolvedLevel = level ?? liveProgress.year;
  const resolvedPercent = Math.min(100, Math.max(1.5, xpPercent ?? liveProgress.percent));
  const xpTooltip = `${resolvedLevel} · W${liveProgress.week}/${liveProgress.totalWeeks} (${resolvedPercent}%)`;

  return (
    <div aria-hidden="true" className={`flex flex-col gap-1.5 px-1.5 select-none ${className}`.trim()}>
      <div className="flex items-end justify-between gap-2">
        <div className="flex flex-col gap-[2px]">
          <div data-hud-row="chainmail" className="flex items-center gap-[0.5px] sm:gap-[1.5px]">
            {Array.from({ length: FULL_UNITS }, (_, i) => (
              <span key={`chain-${i}`} className="mc-hud-icon mc-hud-chainmail" />
            ))}
          </div>
          <div data-hud-row="absorption" className="flex items-center gap-[0.5px] sm:gap-[1.5px]">
            {Array.from({ length: ABSORPTION_HEARTS }, (_, i) => (
              <span key={`gold-${i}`} className="mc-hud-icon mc-hud-gold-heart" />
            ))}
          </div>
          <div data-hud-row="hearts" className="flex items-center gap-[0.5px] sm:gap-[1.5px]">
            {Array.from({ length: FULL_UNITS }, (_, i) => (
              <span key={`heart-${i}`} className="mc-hud-icon mc-hud-rose-heart" />
            ))}
          </div>
        </div>

        <div data-hud-row="food" className="flex items-center gap-[0.5px] sm:gap-[1.5px]">
          {Array.from({ length: FULL_UNITS }, (_, i) => (
            <span key={`fish-${i}`} className="mc-hud-icon mc-hud-tropical-fish" />
          ))}
        </div>
      </div>

      <div className="relative flex items-center" title={xpTooltip}>
        <div
          data-hud-xp="yearly"
          data-xp-percent={String(resolvedPercent)}
          className="mc-xp-track w-full"
        >
          <div className="mc-xp-fill" style={{ width: `${resolvedPercent}%` }} />
          <div className="mc-xp-segments" />
        </div>
        <span
          data-hud-xp-level={String(resolvedLevel)}
          className="mc-xp-level mc-mono mc-tabular absolute left-1/2 -top-3.5 -translate-x-1/2 text-xs sm:text-[13px] font-bold leading-none"
        >
          {resolvedLevel}
        </span>
      </div>
    </div>
  );
}
