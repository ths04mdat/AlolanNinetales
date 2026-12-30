import { useEffect, useState } from 'react';
import { playChalkTap } from '../../lib/chalkAudio';
import { useI18n } from '../../lib/i18nContext';

export interface PortalSwitchProps {
  surface: 'overworld' | 'work';
  overworldLabel?: string;
  workLabel?: string;
  onSwitch: (next: 'overworld' | 'work') => void;
  soundEnabled?: boolean;
}

/**
 * Pure centered Blue Pastel-Chalk Minecraft Bossbar:
 * Displays ONLY the active Boss name centered above the notched blue bar.
 * Clicking the Boss name acts as a secret Easter-Egg toggle between Overworld and Work.
 */
export function PortalSwitch({
  surface,
  overworldLabel,
  workLabel,
  onSwitch,
  soundEnabled = false,
}: PortalSwitchProps) {
  const dict = useI18n();
  const [scrollPercent, setScrollPercent] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;
    const syncScroll = () => {
      rafId = 0;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      setScrollPercent(Math.round(ratio * 100));
    };
    const onScroll = () => {
      if (rafId === 0) rafId = window.requestAnimationFrame(syncScroll);
    };
    syncScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [surface]);

  const overworldActive = surface === 'overworld';
  const nextSurface: 'overworld' | 'work' = overworldActive ? 'work' : 'overworld';
  const bossTitle = overworldActive
    ? (overworldLabel ?? dict.portal.overworldBoss)
    : (workLabel ?? dict.portal.workBoss);

  const handleToggle = () => {
    playChalkTap('portal', Boolean(soundEnabled));
    onSwitch(nextSurface);
  };

  const bossFillPercent = overworldActive
    ? Math.max(25, Math.round(100 - scrollPercent * 0.72))
    : Math.max(35, Math.round(66 + scrollPercent * 0.30));

  return (
    <nav
      aria-label={dict.portal.label}
      data-bossbar="blue-chalk"
      data-surface={surface}
      className="mc-bossbar-wrap w-full"
    >
      <div className="flex items-center justify-center min-w-0">
        <button
          type="button"
          aria-pressed={!overworldActive}
          data-boss-toggle={surface}
          onClick={handleToggle}
          className="mc-bossbar-title-btn inline-flex items-center justify-center min-h-11 px-4 py-0.5 max-w-full cursor-pointer"
        >
          <span className="mc-display text-xl sm:text-2xl font-bold leading-snug py-0.5 tracking-wide truncate">
            {bossTitle}
          </span>
        </button>
      </div>

      <div aria-hidden="true" className="flex items-center gap-1.5 px-0.5">
        <span className="mc-bossbar-wing mc-bossbar-wing-left" />
        <div className="mc-bossbar-track">
          <div className="mc-bossbar-fill" style={{ width: `${bossFillPercent}%` }} />
          <div className="mc-bossbar-notches" />
        </div>
        <span className="mc-bossbar-wing mc-bossbar-wing-right" />
      </div>
    </nav>
  );
}
