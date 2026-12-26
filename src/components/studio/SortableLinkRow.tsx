import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  DotsSixVertical,
  Eye,
  EyeSlash,
  PencilSimple,
  Trash,
} from '@phosphor-icons/react';
import { getScheduleState, type ScheduleState } from '../../../shared/schedule';
import type { LinkItem, Section } from '../../../shared/schema';

export interface SortableLinkRowProps {
  item: LinkItem;
  sectionId: string;
  sections: readonly Section[];
  index: number;
  total: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onMoveToSection: (targetSectionId: string) => void;
  onToggleEnabled: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

const ACTION_BTN =
  'min-h-11 min-w-11 inline-flex items-center justify-center rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[1.5px] border-[var(--chalk-line)] hover:text-[var(--chalk-white)] hover:border-[var(--mc-torch)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

function renderScheduleBadge(state: ScheduleState) {
  if (state === 'scheduled') {
    return (
      <span className="mc-mono text-xs px-2 py-0.5 rounded-[var(--radius-voxel)] border border-[var(--mc-diamond)] text-[var(--mc-diamond)]">
        Scheduled
      </span>
    );
  }
  if (state === 'expired') {
    return (
      <span className="mc-mono text-xs px-2 py-0.5 rounded-[var(--radius-voxel)] border border-[var(--mc-torch)] text-[var(--mc-torch)]">
        Expired
      </span>
    );
  }
  if (state === 'invalid') {
    return (
      <span className="mc-mono text-xs px-2 py-0.5 rounded-[var(--radius-voxel)] border border-[var(--mc-redstone)] text-[var(--mc-redstone)] font-semibold">
        Invalid window
      </span>
    );
  }
  if (state === 'hidden') {
    return (
      <span className="mc-mono text-xs px-2 py-0.5 rounded-[var(--radius-voxel)] border border-[var(--chalk-border)] text-[var(--chalk-dust)]">
        Hidden
      </span>
    );
  }
  return null;
}

export function SortableLinkRow({
  item,
  sectionId,
  sections,
  index,
  total,
  onMoveUp,
  onMoveDown,
  onMoveToSection,
  onToggleEnabled,
  onEdit,
  onDuplicate,
  onDelete,
}: SortableLinkRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const scheduleState = getScheduleState(item);
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-testid={`studio-item-${item.id}`}
      className={`p-2.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] border-[1.5px] flex flex-col gap-2 ${isDragging ? 'border-[var(--mc-torch)] shadow-[4px_4px_0_var(--chalk-shadow-hard)] opacity-95' : 'border-[var(--chalk-line)]'}`}
    >
      <div className="flex items-start gap-2 min-w-0">
        <button
          type="button"
          aria-label={`Drag to reorder ${item.title}`}
          {...attributes}
          {...listeners}
          className="min-h-11 min-w-11 shrink-0 inline-flex items-center justify-center rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border-[1.5px] border-[var(--chalk-line)] text-[var(--chalk-faint)] hover:text-[var(--chalk-white)] cursor-grab active:cursor-grabbing"
        >
          <DotsSixVertical className="w-5 h-5" aria-hidden={true} />
        </button>

        <div className="min-w-0 flex-1 flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-sm font-semibold text-[var(--chalk-white)] truncate">
              {item.title}
            </span>
            <span className="mc-mono text-xs px-2 py-0.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border border-[var(--chalk-line)] text-[var(--chalk-dust)]">
              {item.displayMode}
            </span>
            <span className="mc-mono text-xs px-2 py-0.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border border-[var(--chalk-line)] text-[var(--mc-portal)]">
              {item.audience}
            </span>
            {renderScheduleBadge(scheduleState)}
          </div>
          {(item.subtitle || item.url) && (
            <p className="m-0 text-xs text-[var(--chalk-faint)] truncate">
              {item.subtitle || item.url}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-label={`Move ${item.title} up`}
          disabled={index === 0}
          onClick={onMoveUp}
          className={ACTION_BTN}
        >
          <ArrowUp className="w-4 h-4" aria-hidden={true} />
        </button>
        <button
          type="button"
          aria-label={`Move ${item.title} down`}
          disabled={index === total - 1}
          onClick={onMoveDown}
          className={ACTION_BTN}
        >
          <ArrowDown className="w-4 h-4" aria-hidden={true} />
        </button>

        {sections.length > 1 && (
          <select
            aria-label={`Move ${item.title} to section`}
            value={sectionId}
            onChange={(e) => {
              const target = e.target.value;
              if (target && target !== sectionId) onMoveToSection(target);
            }}
            className="min-h-11 px-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-xs max-w-[160px]"
          >
            {sections.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.title}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          aria-pressed={item.enabled}
          aria-label={item.enabled ? `Hide ${item.title}` : `Show ${item.title}`}
          onClick={onToggleEnabled}
          className={ACTION_BTN}
        >
          {item.enabled ? (
            <Eye className="w-4 h-4 text-[var(--mc-emerald)]" aria-hidden={true} />
          ) : (
            <EyeSlash className="w-4 h-4 text-[var(--chalk-faint)]" aria-hidden={true} />
          )}
        </button>
        <button
          type="button"
          aria-label={`Edit ${item.title}`}
          onClick={onEdit}
          className={ACTION_BTN}
        >
          <PencilSimple className="w-4 h-4 text-[var(--mc-torch)]" aria-hidden={true} />
        </button>
        <button
          type="button"
          aria-label={`Duplicate ${item.title}`}
          onClick={onDuplicate}
          className={ACTION_BTN}
        >
          <Copy className="w-4 h-4" aria-hidden={true} />
        </button>
        <button
          type="button"
          aria-label={`Delete ${item.title}`}
          onClick={onDelete}
          className={ACTION_BTN}
        >
          <Trash className="w-4 h-4 text-[var(--mc-redstone)]" aria-hidden={true} />
        </button>
      </div>
    </div>
  );
}
