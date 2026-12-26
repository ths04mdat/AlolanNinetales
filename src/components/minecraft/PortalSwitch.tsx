import { Compass, Wrench } from '../common/ChalkUiIcons';
import en from '../../i18n/en.json';
import { playChalkTap } from '../../lib/chalkAudio';

export interface PortalSwitchProps {
  surface: 'overworld' | 'work';
  overworldLabel?: string;
  workLabel?: string;
  onSwitch: (next: 'overworld' | 'work') => void;
  soundEnabled?: boolean;
}

/**
 * Compact Nether Portal pill toggling between Overworld (personal) and Crafting Bench (work).
 */
export function PortalSwitch({
  surface,
  overworldLabel,
  workLabel,
  onSwitch,
  soundEnabled = false,
}: PortalSwitchProps) {
  const handleSelect = (next: 'overworld' | 'work') => {
    if (next === surface) {
      return;
    }
    playChalkTap('portal', Boolean(soundEnabled));
    onSwitch(next);
  };

  const overworldActive = surface === 'overworld';
  const workActive = surface === 'work';

  return (
    <nav
      aria-label={en.portal.label}
      className="inline-flex items-center gap-1 p-1 rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] bg-[var(--chalk-card)] shadow-[3px_3px_0_var(--chalk-shadow-hard)]"
    >
      <button
        type="button"
        aria-current={overworldActive ? 'page' : undefined}
        onClick={() => handleSelect('overworld')}
        className={`inline-flex items-center justify-center gap-1.5 min-h-11 min-w-11 px-3 rounded-[var(--radius-voxel)] text-xs sm:text-sm font-medium border cursor-pointer transition-colors ${
          overworldActive
            ? 'bg-[var(--chalk-tile-active)] border-[var(--mc-portal)] text-[var(--mc-portal)]'
            : 'bg-transparent border-transparent text-[var(--chalk-dust)] hover:text-[var(--chalk-white)] hover:bg-[var(--chalk-tile)]'
        }`}
      >
        <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{overworldLabel ?? en.portal.overworld}</span>
      </button>

      <button
        type="button"
        aria-current={workActive ? 'page' : undefined}
        onClick={() => handleSelect('work')}
        className={`inline-flex items-center justify-center gap-1.5 min-h-11 min-w-11 px-3 rounded-[var(--radius-voxel)] text-xs sm:text-sm font-medium border cursor-pointer transition-colors ${
          workActive
            ? 'bg-[var(--chalk-tile-active)] border-[var(--mc-portal)] text-[var(--mc-portal)]'
            : 'bg-transparent border-transparent text-[var(--chalk-dust)] hover:text-[var(--chalk-white)] hover:bg-[var(--chalk-tile)]'
        }`}
      >
        <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{workLabel ?? en.portal.work}</span>
      </button>
    </nav>
  );
}
