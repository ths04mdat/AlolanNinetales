import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  Folder,
  GripVertical,
  Lock,
  MoreVertical,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  getStationLineColorForIndex,
  RESSHA_LINE_COLORS,
  RESSHA_LINE_META,
} from '../../data/resshaCatalog';
import {
  resolveAtmosphereSettings,
  validateProfileConfig,
} from '../../lib/configValidation';
import {
  CONNECTABLE_PLATFORMS,
  extractSocialFromUrl,
  fetchLiveSyncSnapshot,
  makeSyncAccountKey,
  normalizeSocialHandle,
  normalizeSocialPlatform,
  verifyAndFetchConnection,
} from '../../lib/socialSync';
import { hashStudioPassword } from '../../lib/studioCrypto';
import type {
  CollectionLayout,
  FollowerAccount,
  LinkItem,
  ProfileConfig,
  ResshaLineColor,
  Section,
  SocialLink,
} from '../../types/config';
import {
  CheckIcon,
  CloseIcon,
  SUPPORTED_PLATFORM_NAMES,
  ToqgerCrestIcon,
} from '../icons/BrandIcons';
import { AddContentCatalogModal } from './AddContentCatalogModal';
import { HeaderStylePicker } from './HeaderStylePicker';
import { StudioItemEditor } from './StudioItemEditor';
import { UrlValidationHint, isUrlInputInvalid } from './UrlValidationHint';

export interface StudioDrawerProps {
  isOpen: boolean;
  config: ProfileConfig;
  onChangeConfig: (nextConfig: ProfileConfig) => void;
  onExportJson: () => void;
  onCopyJson: () => void;
  onImportConfig: (nextConfig: ProfileConfig) => void;
  onDiscardDraft: () => void;
  onLockStudio: () => void;
  onClose: () => void;
  onToast: (message: string) => void;
}

type StudioTabId = 'links' | 'profile' | 'theme' | 'export';

const STUDIO_TABS: readonly { id: StudioTabId; label: string }[] = [
  { id: 'links', label: 'Links & Content' },
  { id: 'profile', label: 'Profile & Header' },
  { id: 'theme', label: 'Theme & Password · Sync' },
  { id: 'export', label: 'Export & Import' },
];

const INPUT_CLASS =
  'w-full rounded-xl border border-[var(--color-border-default)] bg-white px-3 py-2 text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/55 focus:outline-none focus:border-[var(--color-focus-ring)]';
const LABEL_CLASS = 'block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.hasAttribute('disabled') || el.tabIndex < 0) return false;
    if (el.hidden || el.closest('[hidden], [inert], [aria-hidden="true"]') !== null) return false;
    return true;
  });
}

let studioIdCounter = 0;

function makeStudioId(prefix: string): string {
  studioIdCounter += 1;
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `${prefix}-${globalThis.crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${studioIdCounter}`;
}

function moveArrayItem<T>(list: readonly T[], fromIdx: number, toIdx: number): T[] {
  if (toIdx < 0 || toIdx >= list.length || fromIdx === toIdx) {
    return [...list];
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
}

function cloneLinkItem(source: LinkItem, preserveTitle = false): LinkItem {
  const cloned = JSON.parse(JSON.stringify(source)) as LinkItem;
  cloned.id = makeStudioId('item');
  if (Array.isArray(cloned.mediaItems)) {
    cloned.mediaItems = cloned.mediaItems.map((media) =>
      media.id ? { ...media, id: makeStudioId('media') } : media,
    );
  }
  if (!preserveTitle) {
    cloned.title = source.title ? `${source.title} (Copy)` : 'Untitled (Copy)';
  }
  return cloned;
}

function cloneSection(source: Section): Section {
  return {
    id: makeStudioId('section'),
    title: source.title ? `${source.title} (Copy)` : 'Collection (Copy)',
    ...(source.layout ? { layout: source.layout } : {}),
    ...(source.lineCode ? { lineCode: source.lineCode } : {}),
    ...(source.lineColor ? { lineColor: source.lineColor } : {}),
    items: source.items.map((item) => cloneLinkItem(item, true)),
  };
}

/**
 * Moves a link item within a collection or across two collections while guaranteeing
 * unique IDs and ignoring unknown or self-drop no-op targets cleanly.
 */
export function moveItemBetweenSections(
  sections: readonly Section[],
  itemId: string,
  fromSectionId: string,
  targetSectionId: string,
  targetIndex?: number,
): Section[] {
  const sourceSection = sections.find((sec) => sec.id === fromSectionId);
  const targetSection = sections.find((sec) => sec.id === targetSectionId);
  if (!sourceSection || !targetSection) return sections as Section[];

  const sourceIdx = sourceSection.items.findIndex((item) => item.id === itemId);
  if (sourceIdx === -1) return sections as Section[];

  if (fromSectionId === targetSectionId) {
    if (targetIndex === undefined || targetIndex === sourceIdx) {
      return sections as Section[];
    }
    const clampedTarget = Math.max(0, Math.min(targetIndex, sourceSection.items.length - 1));
    if (clampedTarget === sourceIdx) {
      return sections as Section[];
    }
    return sections.map((sec) =>
      sec.id === fromSectionId
        ? { ...sec, items: moveArrayItem(sec.items, sourceIdx, clampedTarget) }
        : sec,
    );
  }

  const movedItem = sourceSection.items[sourceIdx];
  return sections.map((sec) => {
    if (sec.id === fromSectionId) {
      return { ...sec, items: sec.items.filter((item) => item.id !== itemId) };
    }
    if (sec.id === targetSectionId) {
      const cleaned = sec.items.filter((item) => item.id !== itemId);
      const insertAt =
        targetIndex === undefined
          ? cleaned.length
          : Math.max(0, Math.min(targetIndex, cleaned.length));
      const nextItems = [...cleaned];
      nextItems.splice(insertAt, 0, movedItem);
      return { ...sec, items: nextItems };
    }
    return sec;
  });
}

const DRAG_ITEM_MIME = 'application/x-toqger-link-item';

interface DragItemPayload {
  itemId: string;
  fromSectionId: string;
}

const COLLECTION_LAYOUT_OPTIONS: readonly {
  id: CollectionLayout;
  label: string;
}[] = [
  { id: 'list', label: 'List' },
  { id: 'grid', label: 'Grid' },
  { id: 'carousel', label: 'Carousel' },
  { id: 'showcase', label: 'Showcase' },
];

const CollectionLayoutMiniIcon = memo(function CollectionLayoutMiniIcon({
  layout,
  active,
}: {
  layout: CollectionLayout;
  active: boolean;
}) {
  const accentColor = active ? 'var(--color-focus-ring)' : 'rgba(36, 28, 20, 0.45)';
  const softColor = active ? 'var(--color-accent-sky)' : 'rgba(244, 225, 171, 0.9)';

  return (
    <svg
      viewBox="0 0 40 28"
      aria-hidden="true"
      className="w-11 h-8 rounded-lg border border-[var(--color-border-default)] bg-gradient-to-b from-[var(--primitive-color-cream-100)] to-[var(--primitive-color-cream-50)]"
    >
      {layout === 'list' && (
        <>
          <path d="M6 5h28a2 2 0 0 1 0 4H6a2 2 0 0 1 0-4Zm0 14h20a2 2 0 0 1 0 4H6a2 2 0 0 1 0-4Z" fill={accentColor} />
          <path d="M6 12h28a2 2 0 0 1 0 4H6a2 2 0 0 1 0-4Z" fill={softColor} />
        </>
      )}
      {layout === 'grid' && (
        <>
          <path d="M6 4h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm17 11h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H23a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2Z" fill={softColor} />
          <path d="M23 4h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H23a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM6 15h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2Z" fill={accentColor} />
        </>
      )}
      {layout === 'carousel' && (
        <>
          <path d="M6 4h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm31 0h3v20h-3a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" fill={softColor} />
          <path d="M22 4h9a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" fill={accentColor} />
        </>
      )}
      {layout === 'showcase' && (
        <>
          <path d="M6 4h28a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" fill={accentColor} />
          <path d="M6 17h11a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Zm17 0h11a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H23a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Z" fill={softColor} />
        </>
      )}
    </svg>
  );
});

const CollectionLayoutPicker = memo(function CollectionLayoutPicker({
  sectionIndex,
  currentLayout,
  onSelectLayout,
}: {
  sectionIndex: number;
  currentLayout: CollectionLayout;
  onSelectLayout: (sectionIndex: number, layout: CollectionLayout) => void;
}) {
  return (
    <div
      role="group"
      aria-label={`Collection ${sectionIndex + 1} layout`}
      className="grid grid-cols-4 gap-2"
    >
      {COLLECTION_LAYOUT_OPTIONS.map((opt) => {
        const active = currentLayout === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            aria-label={`Collection layout: ${opt.label}`}
            aria-pressed={active}
            onClick={() => onSelectLayout(sectionIndex, opt.id)}
            className={`rounded-2xl py-2 px-1.5 flex flex-col items-center justify-center gap-1 border transition-all cursor-pointer ${
              active
                ? 'border-[var(--color-focus-ring)] bg-[var(--primitive-color-cream-100)] ring-2 ring-[var(--color-accent-sky)] shadow-xs'
                : 'border-[var(--color-border-default)] bg-white/85 hover:bg-[var(--primitive-color-cream-100)]/55'
            }`}
          >
            <CollectionLayoutMiniIcon layout={opt.id} active={active} />
            <span className="text-[11px] font-semibold text-[var(--ink-primary)]">
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
});

interface CollectionSelectOption {
  id: string;
  label: string;
}

const StudioCollectionItemRow = memo(function StudioCollectionItemRow({
  item,
  sectionId,
  itemIndex,
  sectionIndex,
  totalItemsInSection,
  collectionOptions,
  isExpanded,
  isDragging,
  isDropTarget,
  onDragStartItem,
  onDragEndItem,
  onDragOverItem,
  onDropOnItem,
  onMoveToCollection,
  onToggleVisibility,
  onMoveItem,
  onDuplicateItem,
  onDeleteItem,
  onToggleExpand,
  onUpdateItem,
  onToast,
}: {
  item: LinkItem;
  sectionId: string;
  itemIndex: number;
  sectionIndex: number;
  totalItemsInSection: number;
  collectionOptions: readonly CollectionSelectOption[];
  isExpanded: boolean;
  isDragging: boolean;
  isDropTarget: boolean;
  onDragStartItem: (event: DragEvent<HTMLDivElement>, itemId: string, fromSectionId: string) => void;
  onDragEndItem: () => void;
  onDragOverItem: (event: DragEvent<HTMLDivElement>, sectionId: string, itemKey: string) => void;
  onDropOnItem: (event: DragEvent<HTMLDivElement>, sectionId: string, itemIndex: number) => void;
  onMoveToCollection: (itemId: string, fromSectionId: string, targetSectionId: string) => void;
  onToggleVisibility: (sectionIndex: number, itemIndex: number, nextEnabled: boolean) => void;
  onMoveItem: (sectionIndex: number, fromIndex: number, toIndex: number) => void;
  onDuplicateItem: (sectionIndex: number, itemIndex: number, item: LinkItem) => void;
  onDeleteItem: (sectionIndex: number, itemIndex: number, itemId: string) => void;
  onToggleExpand: (itemId: string) => void;
  onUpdateItem: (sectionIndex: number, itemIndex: number, updated: LinkItem) => void;
  onToast: (msg: string) => void;
}) {
  const label = item.title.trim() || `item ${itemIndex + 1}`;
  const isVisible = item.enabled !== false;
  const itemKey = `${sectionId}:${item.id}`;

  return (
    <div
      data-studio-item-id={item.id}
      draggable={!isExpanded}
      onDragStart={(event) => {
        if (!isExpanded) {
          onDragStartItem(event, item.id, sectionId);
        }
      }}
      onDragEnd={onDragEndItem}
      onDragOver={(event) => onDragOverItem(event, sectionId, itemKey)}
      onDrop={(event) => onDropOnItem(event, sectionId, itemIndex)}
      className={`rounded-2xl border p-3 transition-colors ${
        isDropTarget
          ? 'border-[var(--color-focus-ring)] bg-[var(--primitive-color-cream-100)] ring-2 ring-[var(--color-accent-sky)]'
          : isVisible
            ? 'border-[var(--color-border-default)] bg-white/90'
            : 'border-dashed border-[var(--color-border-default)] bg-[var(--primitive-color-cream-100)]/45 opacity-80'
      } ${isDragging ? 'opacity-55' : ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1 flex items-center gap-2">
          <span
            aria-hidden="true"
            className="text-[var(--ink-secondary)]/70 shrink-0 cursor-grab"
            title="Drag to reorder or move between collections"
          >
            <GripVertical className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-[var(--ink-primary)] truncate">
              {label}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
              <span className="px-2 py-0.5 rounded-full bg-[#FFF8E0] border border-[rgba(216,198,152,0.75)]">
                {item.contentType}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--color-accent-sky)]/60 border border-[var(--primitive-color-ressha-blue-mid)]/80">
                {item.displayMode}
              </span>
              {!isVisible && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  Hidden
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {collectionOptions.length > 1 && (
            <select
              aria-label={`Move ${label} to collection`}
              value={sectionId}
              onChange={(e) => {
                const targetId = e.target.value;
                if (targetId && targetId !== sectionId) {
                  onMoveToCollection(item.id, sectionId, targetId);
                }
              }}
              className="max-w-[136px] rounded-full border border-[var(--color-border-default)] bg-[var(--primitive-color-cream-50)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-primary)] focus:outline-none focus:border-[var(--color-focus-ring)] cursor-pointer"
            >
              {collectionOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            aria-label={`Toggle visibility for ${label}`}
            aria-pressed={isVisible}
            onClick={() => onToggleVisibility(sectionIndex, itemIndex, !isVisible)}
            className="w-7 h-7 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.8)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            title={isVisible ? 'Hide item' : 'Show item'}
          >
            {isVisible ? (
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            aria-label={`Move ${label} up`}
            disabled={itemIndex === 0}
            onClick={() => onMoveItem(sectionIndex, itemIndex, itemIndex - 1)}
            className="w-7 h-7 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.8)] text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={`Move ${label} down`}
            disabled={itemIndex === totalItemsInSection - 1}
            onClick={() => onMoveItem(sectionIndex, itemIndex, itemIndex + 1)}
            className="w-7 h-7 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.8)] text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={`Duplicate ${label}`}
            onClick={() => onDuplicateItem(sectionIndex, itemIndex, item)}
            className="w-7 h-7 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.8)] text-[var(--ink-primary)] hover:bg-[#FFF8E0] cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={`Delete ${label}`}
            onClick={() => onDeleteItem(sectionIndex, itemIndex, item.id)}
            className="w-7 h-7 rounded-full flex items-center justify-center border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={`Edit ${label}`}
            aria-expanded={isExpanded}
            onClick={() => onToggleExpand(item.id)}
            className={`px-3 py-1 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer ${
              isExpanded
                ? 'bg-[#211B14] border-[#211B14] text-[#FFFDF4]'
                : 'bg-[#FFF8E0] border-[rgba(216,198,152,0.9)] text-[var(--ink-primary)] hover:bg-[#F6E5AF]'
            }`}
          >
            {isExpanded ? 'Done' : 'Edit'}
          </button>
        </div>
      </div>

      {isExpanded && (
        <StudioItemEditor
          item={item}
          onToast={onToast}
          onChange={(updatedItem) => onUpdateItem(sectionIndex, itemIndex, updatedItem)}
        />
      )}
    </div>
  );
});

function LinksContentTab({
  config,
  onChangeConfig,
  onOpenCatalogForSection,
  onToast,
}: {
  config: ProfileConfig;
  onChangeConfig: (next: ProfileConfig) => void;
  onOpenCatalogForSection: (sectionId: string) => void;
  onToast: (msg: string) => void;
}) {
  const newSectionInputId = useId();
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [openMenuSectionId, setOpenMenuSectionId] = useState<string | null>(null);
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null);
  const [dragOverSectionId, setDragOverSectionId] = useState<string | null>(null);
  const [dragOverItemKey, setDragOverItemKey] = useState<string | null>(null);
  const activeDragRef = useRef<DragItemPayload | null>(null);
  const latestConfigRef = useRef(config);
  latestConfigRef.current = config;

  useEffect(() => {
    if (!openMenuSectionId || typeof document === 'undefined') return;
    const handleOutsideMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest(`[data-collection-menu-container="${openMenuSectionId}"]`)) {
        setOpenMenuSectionId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideMouseDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideMouseDown);
    };
  }, [openMenuSectionId]);

  const updateSections = useCallback(
    (nextSections: Section[]) => {
      onChangeConfig({ ...latestConfigRef.current, sections: nextSections });
    },
    [onChangeConfig],
  );

  const resetDragState = useCallback(() => {
    activeDragRef.current = null;
    setDraggingItemId(null);
    setDragOverSectionId(null);
    setDragOverItemKey(null);
  }, []);

  const isKnownDragPayload = useCallback((candidate: unknown): candidate is DragItemPayload => {
    if (!candidate || typeof candidate !== 'object') return false;
    const record = candidate as Record<string, unknown>;
    if (typeof record.itemId !== 'string' || typeof record.fromSectionId !== 'string') {
      return false;
    }
    const sourceSec = latestConfigRef.current.sections.find(
      (sec) => sec.id === record.fromSectionId,
    );
    return Boolean(sourceSec?.items.some((item) => item.id === record.itemId));
  }, []);

  const resolveDragPayload = useCallback(
    (dataTransfer: DataTransfer | null | undefined): DragItemPayload | null => {
      if (dataTransfer && typeof dataTransfer.getData === 'function') {
        const rawCustom = dataTransfer.getData(DRAG_ITEM_MIME);
        const rawJson = dataTransfer.getData('application/json');
        const rawText = dataTransfer.getData('text/plain');
        const raw = rawCustom || rawJson || rawText;

        if (raw) {
          try {
            const parsed = JSON.parse(raw) as unknown;
            return isKnownDragPayload(parsed) ? parsed : null;
          } catch {
            return null;
          }
        }
      }

      return isKnownDragPayload(activeDragRef.current) ? activeDragRef.current : null;
    },
    [isKnownDragPayload],
  );

  const handleDragStartItem = useCallback(
    (event: DragEvent<HTMLDivElement>, itemId: string, fromSectionId: string) => {
      const payload: DragItemPayload = { itemId, fromSectionId };
      activeDragRef.current = payload;
      setDraggingItemId(itemId);
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        const serialized = JSON.stringify(payload);
        try {
          event.dataTransfer.setData(DRAG_ITEM_MIME, serialized);
        } catch {
          /* ignore */
        }
        try {
          event.dataTransfer.setData('application/json', serialized);
        } catch {
          /* ignore */
        }
        try {
          event.dataTransfer.setData('text/plain', serialized);
        } catch {
          /* ignore */
        }
      }
    },
    [],
  );

  const handleDragOverItem = useCallback(
    (event: DragEvent<HTMLDivElement>, sectionId: string, itemKey: string) => {
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'move';
      }
      setDragOverSectionId((prev) => (prev === sectionId ? prev : sectionId));
      setDragOverItemKey((prev) => (prev === itemKey ? prev : itemKey));
    },
    [],
  );

  const handleDropOnItem = useCallback(
    (event: DragEvent<HTMLDivElement>, targetSectionId: string, targetIndex: number) => {
      event.preventDefault();
      event.stopPropagation();
      const payload = resolveDragPayload(event.dataTransfer);
      resetDragState();
      if (!payload) return;

      const currentSections = latestConfigRef.current.sections;
      const nextSections = moveItemBetweenSections(
        currentSections,
        payload.itemId,
        payload.fromSectionId,
        targetSectionId,
        targetIndex,
      );
      if (nextSections !== currentSections) {
        updateSections(nextSections);
      }
    },
    [resetDragState, resolveDragPayload, updateSections],
  );

  const handleMoveToCollection = useCallback(
    (itemId: string, fromSectionId: string, targetSectionId: string) => {
      const currentSections = latestConfigRef.current.sections;
      const nextSections = moveItemBetweenSections(
        currentSections,
        itemId,
        fromSectionId,
        targetSectionId,
      );
      if (nextSections !== currentSections) {
        updateSections(nextSections);
      }
    },
    [updateSections],
  );

  const handleToggleVisibility = useCallback(
    (secIdx: number, itemIdx: number, nextEnabled: boolean) => {
      const nextSections = latestConfigRef.current.sections.map((sec, sIdx) => {
        if (sIdx !== secIdx) return sec;
        return {
          ...sec,
          items: sec.items.map((entry, idx) =>
            idx === itemIdx ? { ...entry, enabled: nextEnabled } : entry,
          ),
        };
      });
      updateSections(nextSections);
    },
    [updateSections],
  );

  const handleMoveItem = useCallback(
    (secIdx: number, fromIndex: number, toIndex: number) => {
      const nextSections = latestConfigRef.current.sections.map((sec, sIdx) =>
        sIdx === secIdx ? { ...sec, items: moveArrayItem(sec.items, fromIndex, toIndex) } : sec,
      );
      updateSections(nextSections);
    },
    [updateSections],
  );

  const handleDuplicateItem = useCallback(
    (secIdx: number, itemIdx: number, item: LinkItem) => {
      const copy = cloneLinkItem(item);
      const nextSections = latestConfigRef.current.sections.map((sec, sIdx) => {
        if (sIdx !== secIdx) return sec;
        const nextItems = [...sec.items];
        nextItems.splice(itemIdx + 1, 0, copy);
        return { ...sec, items: nextItems };
      });
      updateSections(nextSections);
    },
    [updateSections],
  );

  const handleDeleteItem = useCallback(
    (secIdx: number, itemIdx: number, itemId: string) => {
      const nextSections = latestConfigRef.current.sections.map((sec, sIdx) =>
        sIdx === secIdx
          ? { ...sec, items: sec.items.filter((_, idx) => idx !== itemIdx) }
          : sec,
      );
      setExpandedItemId((prev) => (prev === itemId ? null : prev));
      updateSections(nextSections);
    },
    [updateSections],
  );

  const handleToggleExpand = useCallback((itemId: string) => {
    setExpandedItemId((prev) => (prev === itemId ? null : itemId));
  }, []);

  const handleUpdateItem = useCallback(
    (secIdx: number, itemIdx: number, updatedItem: LinkItem) => {
      const nextSections = latestConfigRef.current.sections.map((sec, sIdx) => {
        if (sIdx !== secIdx) return sec;
        return {
          ...sec,
          items: sec.items.map((entry, idx) => (idx === itemIdx ? updatedItem : entry)),
        };
      });
      updateSections(nextSections);
    },
    [updateSections],
  );

  const collectionOptionsCacheRef = useRef<{
    key: string;
    options: CollectionSelectOption[];
  }>({ key: '', options: [] });
  const collectionOptionsKey = config.sections
    .map((sec, idx) => `${sec.id}:${sec.title.trim() || `Collection ${idx + 1}`}`)
    .join('|');
  if (collectionOptionsCacheRef.current.key !== collectionOptionsKey) {
    collectionOptionsCacheRef.current = {
      key: collectionOptionsKey,
      options: config.sections.map((sec, idx) => ({
        id: sec.id,
        label: sec.title.trim() || `Collection ${idx + 1}`,
      })),
    };
  }
  const collectionOptions = collectionOptionsCacheRef.current.options;

  const handleSelectSectionLayout = useCallback(
    (sectionIndex: number, nextLayout: CollectionLayout) => {
      const next = latestConfigRef.current.sections.map((sec, idx) =>
        idx === sectionIndex ? { ...sec, layout: nextLayout } : sec,
      );
      updateSections(next);
    },
    [updateSections],
  );

  const handleAddSection = (event: FormEvent) => {
    event.preventDefault();
    const nextNum = config.sections.length + 1;
    const title = newSectionTitle.trim() || `Section ${nextNum}`;
    const newSec: Section = {
      id: makeStudioId('section'),
      lineCode: String(nextNum).padStart(2, '0'),
      title,
      layout: 'list',
      items: [],
    };
    updateSections([...config.sections, newSec]);
    setNewSectionTitle('');
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleAddSection}
        className="rounded-2xl border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 p-3.5 flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5"
      >
        <div className="flex-1">
          <label htmlFor={newSectionInputId} className={LABEL_CLASS}>
            New section title
          </label>
          <input
            id={newSectionInputId}
            type="text"
            value={newSectionTitle}
            onChange={(e) => setNewSectionTitle(e.target.value)}
            placeholder="e.g. ✨ Projects"
            className={INPUT_CLASS}
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add section</span>
        </button>
      </form>

      {config.sections.map((section, sIdx) => {
        const currentLayout: CollectionLayout = section.layout ?? 'list';
        const isCollapsed = Boolean(collapsedSections[section.id]);
        const isMenuOpen = openMenuSectionId === section.id;
        const isDragTarget = dragOverSectionId === section.id;

        const handleSectionDragOver = (event: DragEvent<HTMLElement>) => {
          event.preventDefault();
          if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
          }
          if (dragOverSectionId !== section.id) {
            setDragOverSectionId(section.id);
          }
        };

        const handleSectionDragLeave = (event: DragEvent<HTMLElement>) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setDragOverSectionId((prev) => (prev === section.id ? null : prev));
            setDragOverItemKey(null);
          }
        };

        const handleSectionDrop = (event: DragEvent<HTMLElement>) => {
          event.preventDefault();
          const payload = resolveDragPayload(event.dataTransfer);
          resetDragState();
          if (!payload) return;

          const nextSections = moveItemBetweenSections(
            config.sections,
            payload.itemId,
            payload.fromSectionId,
            section.id,
          );
          if (nextSections !== config.sections) {
            updateSections(nextSections);
          }
        };

        return (
          <section
            key={section.id}
            data-collection-card={section.id}
            onDragOver={handleSectionDragOver}
            onDragLeave={handleSectionDragLeave}
            onDrop={handleSectionDrop}
            className={`rounded-[24px] border p-4 space-y-3 transition-colors ${
              isDragTarget
                ? 'border-[var(--color-focus-ring)] bg-[var(--primitive-color-cream-100)]/85 ring-2 ring-[var(--color-accent-sky)]'
                : 'border-[var(--color-border-default)] bg-[var(--primitive-color-cream-50)]/95'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-collection-folder="true"
                aria-hidden="true"
                className="w-8 h-8 rounded-xl flex items-center justify-center bg-[var(--color-accent-butter)]/60 border border-[var(--color-border-default)] text-[var(--color-focus-ring)] shrink-0"
              >
                <Folder className="w-4 h-4" />
              </span>

              <input
                type="text"
                aria-label={`Section ${sIdx + 1} title`}
                placeholder="Add collection title"
                value={section.title}
                onChange={(e) => {
                  const next = config.sections.map((sec, idx) =>
                    idx === sIdx ? { ...sec, title: e.target.value } : sec,
                  );
                  updateSections(next);
                }}
                className={`${INPUT_CLASS} flex-1 min-w-[160px] font-semibold`}
              />

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label={`Add content to section ${sIdx + 1}`}
                  title="Add content to collection"
                  onClick={() => onOpenCatalogForSection(section.id)}
                  className="w-8 h-8 rounded-full flex items-center justify-center bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  aria-label={`Move section ${sIdx + 1} up`}
                  disabled={sIdx === 0}
                  onClick={() => updateSections(moveArrayItem(config.sections, sIdx, sIdx - 1))}
                  className="w-8 h-8 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.85)] bg-white text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  aria-label={`Move section ${sIdx + 1} down`}
                  disabled={sIdx === config.sections.length - 1}
                  onClick={() => updateSections(moveArrayItem(config.sections, sIdx, sIdx + 1))}
                  className="w-8 h-8 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.85)] bg-white text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  aria-label={`Delete section ${sIdx + 1}`}
                  onClick={() =>
                    updateSections(config.sections.filter((_, idx) => idx !== sIdx))
                  }
                  className="w-8 h-8 rounded-full flex items-center justify-center border border-red-200 bg-white text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} section ${sIdx + 1}`}
                  aria-expanded={!isCollapsed}
                  onClick={() =>
                    setCollapsedSections((prev) => ({
                      ...prev,
                      [section.id]: !isCollapsed,
                    }))
                  }
                  className="w-8 h-8 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.85)] bg-white text-[var(--ink-primary)] hover:bg-[#FFF8E0] transition-colors cursor-pointer"
                >
                  {isCollapsed ? (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>

                <div className="relative" data-collection-menu-container={section.id}>
                  <button
                    type="button"
                    aria-label={`Collection ${sIdx + 1} options`}
                    aria-expanded={isMenuOpen}
                    aria-haspopup="menu"
                    onClick={() =>
                      setOpenMenuSectionId((prev) => (prev === section.id ? null : section.id))
                    }
                    className="w-8 h-8 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.85)] bg-white text-[var(--ink-primary)] hover:bg-[#FFF8E0] transition-colors cursor-pointer"
                  >
                    <MoreVertical className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {isMenuOpen && (
                    <div className="absolute right-0 mt-1.5 w-48 rounded-2xl border border-[rgba(216,198,152,0.95)] bg-[#FFFDF7] shadow-[0_12px_32px_rgba(64,52,32,0.16)] p-1.5 z-20 space-y-0.5">
                      <button
                        type="button"
                        disabled={sIdx === 0}
                        onClick={() => {
                          updateSections(moveArrayItem(config.sections, sIdx, sIdx - 1));
                          setOpenMenuSectionId(null);
                        }}
                        className="w-full px-3 py-1.5 rounded-xl text-left text-[12px] font-medium text-[var(--ink-primary)] hover:bg-[#FFF8E0] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Move up</span>
                      </button>
                      <button
                        type="button"
                        disabled={sIdx === config.sections.length - 1}
                        onClick={() => {
                          updateSections(moveArrayItem(config.sections, sIdx, sIdx + 1));
                          setOpenMenuSectionId(null);
                        }}
                        className="w-full px-3 py-1.5 rounded-xl text-left text-[12px] font-medium text-[var(--ink-primary)] hover:bg-[#FFF8E0] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Move down</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const duplicated = cloneSection(section);
                          const nextSections = [...config.sections];
                          nextSections.splice(sIdx + 1, 0, duplicated);
                          updateSections(nextSections);
                          setOpenMenuSectionId(null);
                        }}
                        className="w-full px-3 py-1.5 rounded-xl text-left text-[12px] font-medium text-[var(--ink-primary)] hover:bg-[#FFF8E0] cursor-pointer flex items-center gap-2"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Duplicate collection</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateSections(config.sections.filter((_, idx) => idx !== sIdx));
                          setOpenMenuSectionId(null);
                        }}
                        className="w-full px-3 py-1.5 rounded-xl text-left text-[12px] font-medium text-red-700 hover:bg-red-50 cursor-pointer flex items-center gap-2"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete collection</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {isCollapsed ? (
              <p className="text-[11px] font-medium text-[var(--ink-secondary)] px-1">
                {section.items.length} {section.items.length === 1 ? 'link' : 'links'} ·{' '}
                {COLLECTION_LAYOUT_OPTIONS.find((opt) => opt.id === currentLayout)?.label ?? 'List'}{' '}
                layout
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--color-border-default)] bg-white/80 px-3 py-2">
                  {(() => {
                    const resolvedColor = getStationLineColorForIndex(sIdx, section.lineColor);
                    const badgeStyle = RESSHA_LINE_META[resolvedColor];
                    return (
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-[0.08em] border shrink-0"
                        style={
                          section.lineCode?.trim()
                            ? {
                                backgroundColor: badgeStyle.softBg,
                                borderColor: badgeStyle.border,
                                color: badgeStyle.ink,
                              }
                            : {
                                backgroundColor: 'var(--primitive-color-cream-100)',
                                borderColor: 'var(--color-border-default)',
                                color: 'var(--ink-secondary)',
                              }
                        }
                      >
                        <span>
                          {section.lineCode?.trim()
                            ? `LINE ${section.lineCode.trim()}`
                            : 'Badge hidden'}
                        </span>
                      </span>
                    );
                  })()}

                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor={`section-line-code-${section.id}`}
                      className="text-[11px] font-semibold text-[var(--ink-secondary)] whitespace-nowrap"
                    >
                      Line code
                    </label>
                    <input
                      id={`section-line-code-${section.id}`}
                      type="text"
                      aria-label={`Collection ${sIdx + 1} line code`}
                      maxLength={6}
                      value={section.lineCode ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        const next = config.sections.map((sec, idx) =>
                          idx === sIdx ? { ...sec, lineCode: val || undefined } : sec,
                        );
                        updateSections(next);
                      }}
                      placeholder={String(sIdx + 1).padStart(2, '0')}
                      className="w-16 rounded-lg border border-[var(--color-border-default)] bg-[var(--primitive-color-cream-50)] px-2 py-1 text-[12px] font-mono text-[var(--ink-primary)] focus:outline-none focus:border-[var(--color-focus-ring)]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 flex-1 min-w-[160px]">
                    <label
                      htmlFor={`section-line-color-${section.id}`}
                      className="text-[11px] font-semibold text-[var(--ink-secondary)] whitespace-nowrap"
                    >
                      Line color
                    </label>
                    <select
                      id={`section-line-color-${section.id}`}
                      aria-label={`Collection ${sIdx + 1} line color`}
                      value={section.lineColor ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const next = config.sections.map((sec, idx) =>
                          idx === sIdx
                            ? {
                                ...sec,
                                lineColor: raw ? (raw as ResshaLineColor) : undefined,
                              }
                            : sec,
                        );
                        updateSections(next);
                      }}
                      className="flex-1 rounded-lg border border-[var(--color-border-default)] bg-[var(--primitive-color-cream-50)] px-2 py-1 text-[12px] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--color-focus-ring)] cursor-pointer"
                    >
                      <option value="">Auto (7-color pastel cycle)</option>
                      {RESSHA_LINE_COLORS.map((color) => (
                        <option key={color} value={color}>
                          {RESSHA_LINE_META[color].label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <CollectionLayoutPicker
                  sectionIndex={sIdx}
                  currentLayout={currentLayout}
                  onSelectLayout={handleSelectSectionLayout}
                />

                {section.items.length > 0 && (
                  <div className="space-y-2.5">
                    {section.items.map((item, iIdx) => {
                      const itemKey = `${section.id}:${item.id}`;
                      return (
                        <StudioCollectionItemRow
                          key={item.id}
                          item={item}
                          sectionId={section.id}
                          itemIndex={iIdx}
                          sectionIndex={sIdx}
                          totalItemsInSection={section.items.length}
                          collectionOptions={collectionOptions}
                          isExpanded={expandedItemId === item.id}
                          isDragging={draggingItemId === item.id}
                          isDropTarget={dragOverItemKey === itemKey && draggingItemId !== item.id}
                          onDragStartItem={handleDragStartItem}
                          onDragEndItem={resetDragState}
                          onDragOverItem={handleDragOverItem}
                          onDropOnItem={handleDropOnItem}
                          onMoveToCollection={handleMoveToCollection}
                          onToggleVisibility={handleToggleVisibility}
                          onMoveItem={handleMoveItem}
                          onDuplicateItem={handleDuplicateItem}
                          onDeleteItem={handleDeleteItem}
                          onToggleExpand={handleToggleExpand}
                          onUpdateItem={handleUpdateItem}
                          onToast={onToast}
                        />
                      );
                    })}
                  </div>
                )}

                <div
                  data-collection-dropzone={section.id}
                  className={`rounded-2xl border border-dashed py-3 px-3 text-center text-[12px] transition-colors ${
                    isDragTarget
                      ? 'border-[var(--color-focus-ring)] bg-[var(--color-accent-sky)]/55 text-[var(--primitive-color-ressha-blue-deep)] font-medium'
                      : 'border-[var(--color-border-default)] bg-[var(--primitive-color-cream-100)]/40 text-[var(--ink-secondary)]'
                  }`}
                >
                  Add or drag links into this collection
                </div>

                <button
                  type="button"
                  aria-label={`Add to section ${sIdx + 1}`}
                  onClick={() => onOpenCatalogForSection(section.id)}
                  className="w-full py-2.5 px-4 rounded-full border border-[rgba(216,198,152,0.85)] bg-[#F6E5AF]/55 hover:bg-[#F6E5AF]/90 text-[13px] font-semibold text-[var(--ink-primary)] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}

function ProfileHeaderTab({
  config,
  onChangeConfig,
  onToast,
}: {
  config: ProfileConfig;
  onChangeConfig: (next: ProfileConfig) => void;
  onToast: (msg: string) => void;
}) {
  const displayNameId = useId();
  const handleId = useId();
  const bioId = useId();
  const avatarId = useId();
  const heroId = useId();
  const bannerId = useId();
  const pageTitleId = useId();
  const followerOverrideId = useId();
  const avatarErrorId = useId();
  const heroErrorId = useId();
  const bannerErrorId = useId();
  const profileConnectPlatformId = useId();
  const profileConnectHandleId = useId();
  const profileConnectAutoSyncId = useId();

  const isMountedRef = useRef(true);
  const latestConfigRef = useRef(config);
  latestConfigRef.current = config;
  const connectAbortRef = useRef<AbortController | null>(null);

  const [avatarConnectPlatform, setAvatarConnectPlatform] = useState<string>(
    () => config.profile.connectedAvatar?.platform || 'instagram',
  );
  const [avatarConnectHandle, setAvatarConnectHandle] = useState<string>(
    () => config.profile.connectedAvatar?.handle || '',
  );
  const [avatarAutoSync, setAvatarAutoSync] = useState<boolean>(
    () => config.profile.connectedAvatar?.autoSyncAvatar ?? true,
  );
  const [isConnectingAvatar, setIsConnectingAvatar] = useState(false);
  const [avatarConnectStatus, setAvatarConnectStatus] = useState<{
    kind: 'ok' | 'error';
    message: string;
  } | null>(null);

  const [followerHandleDrafts, setFollowerHandleDrafts] = useState<Record<string, string>>({});
  const [syncingFollowerIds, setSyncingFollowerIds] = useState<Record<string, boolean>>({});
  const followerAbortMapRef = useRef<Map<string, AbortController>>(new Map());

  useEffect(() => {
    isMountedRef.current = true;
    const abortMap = followerAbortMapRef.current;
    return () => {
      isMountedRef.current = false;
      connectAbortRef.current?.abort();
      for (const ctrl of abortMap.values()) {
        ctrl.abort();
      }
      abortMap.clear();
    };
  }, []);

  useEffect(() => {
    if (config.profile.connectedAvatar) {
      setAvatarConnectPlatform(config.profile.connectedAvatar.platform || 'instagram');
      setAvatarConnectHandle(config.profile.connectedAvatar.handle || '');
      setAvatarAutoSync(config.profile.connectedAvatar.autoSyncAvatar ?? true);
    }
  }, [
    config.profile.connectedAvatar?.platform,
    config.profile.connectedAvatar?.handle,
    config.profile.connectedAvatar?.autoSyncAvatar,
  ]);

  const updateProfile = (patch: Partial<ProfileConfig['profile']>) => {
    const latest = latestConfigRef.current;
    onChangeConfig({
      ...latest,
      profile: {
        ...latest.profile,
        ...patch,
      },
    });
  };

  const updateSocials = (nextSocials: SocialLink[]) => {
    const latest = latestConfigRef.current;
    onChangeConfig({ ...latest, socials: nextSocials });
  };

  const updateFollowers = (nextFollowers: FollowerAccount[]) => {
    const latest = latestConfigRef.current;
    onChangeConfig({ ...latest, followers: nextFollowers });
  };

  const handleConnectProfileAvatar = async () => {
    const normPlatform = normalizeSocialPlatform(avatarConnectPlatform);
    const cleanHandle = normalizeSocialHandle(avatarConnectHandle);
    if (!cleanHandle) {
      setAvatarConnectStatus({
        kind: 'error',
        message: 'Enter a valid social handle (e.g. ths04mdat).',
      });
      return;
    }

    connectAbortRef.current?.abort();
    const controller = new AbortController();
    connectAbortRef.current = controller;
    setIsConnectingAvatar(true);
    setAvatarConnectStatus(null);

    try {
      const res = await verifyAndFetchConnection(normPlatform, cleanHandle, controller.signal);
      if (!isMountedRef.current || controller.signal.aborted) return;

      if (!res.ok || !res.avatarUrl) {
        setAvatarConnectStatus({
          kind: 'error',
          message: res.note || 'Could not import avatar for that profile.',
        });
        return;
      }

      const currentProfile = latestConfigRef.current.profile;
      const nextFallback =
        currentProfile.fallbackAvatarUrl ??
        (currentProfile.avatarUrl && currentProfile.avatarUrl !== res.avatarUrl
          ? currentProfile.avatarUrl
          : undefined);

      updateProfile({
        avatarUrl: res.avatarUrl,
        ...(nextFallback ? { fallbackAvatarUrl: nextFallback } : {}),
        connectedAvatar: {
          platform: normPlatform,
          handle: cleanHandle,
          confirmed: true,
          autoSyncAvatar: avatarAutoSync,
          autoSyncFollowers: false,
          lastSyncedAt: new Date().toISOString(),
          verifiedLabel: 'Confirmed Connected',
        },
      });
      setAvatarConnectHandle(cleanHandle);
      setAvatarConnectStatus({
        kind: 'ok',
        message: `Confirmed Connected — imported profile avatar (${res.source}).`,
      });
      onToast(`Connected ${normPlatform}/@${cleanHandle} as profile avatar`);
    } finally {
      if (isMountedRef.current && connectAbortRef.current === controller) {
        setIsConnectingAvatar(false);
      }
    }
  };

  const handleSyncFollowerAccount = async (accountId: string) => {
    const latest = latestConfigRef.current;
    const target = latest.followers.find((f) => f.id === accountId);
    if (!target) return;

    const rawHandle =
      followerHandleDrafts[accountId] ??
      target.connectedAccount?.handle ??
      extractSocialFromUrl(target.url)?.handle ??
      '';
    const normPlatform = normalizeSocialPlatform(target.platform);
    const cleanHandle = normalizeSocialHandle(rawHandle);

    if (!cleanHandle) {
      onToast('Enter a connected handle for this follower account before syncing.');
      return;
    }

    followerAbortMapRef.current.get(accountId)?.abort();
    const controller = new AbortController();
    followerAbortMapRef.current.set(accountId, controller);
    setSyncingFollowerIds((prev) => ({ ...prev, [accountId]: true }));

    try {
      const [directRes, snapshot] = await Promise.all([
        verifyAndFetchConnection(normPlatform, cleanHandle, controller.signal),
        fetchLiveSyncSnapshot(latest, controller.signal),
      ]);
      if (!isMountedRef.current || controller.signal.aborted) return;

      const snapshotEntry = snapshot[makeSyncAccountKey(normPlatform, cleanHandle)];
      const nextCount =
        directRes.followersCount ?? snapshotEntry?.followersCount ?? target.count;
      const nextAvatar = snapshotEntry?.avatarUrl ?? directRes.avatarUrl ?? target.avatarUrl;
      const ok = Boolean(directRes.ok || snapshotEntry);

      if (!ok) {
        onToast(directRes.note || 'Unable to verify this account right now.');
        return;
      }

      const freshFollowers = latestConfigRef.current.followers.map((entry) => {
        if (entry.id !== accountId) return entry;
        const nextFallback =
          nextAvatar && entry.avatarUrl && nextAvatar !== entry.avatarUrl
            ? entry.fallbackAvatarUrl ?? entry.avatarUrl
            : entry.fallbackAvatarUrl;
        const prevAutoFollowers = entry.connectedAccount?.autoSyncFollowers ?? true;
        const prevAutoAvatar = entry.connectedAccount?.autoSyncAvatar ?? true;

        return {
          ...entry,
          count: nextCount,
          ...(nextAvatar ? { avatarUrl: nextAvatar } : {}),
          ...(nextFallback ? { fallbackAvatarUrl: nextFallback } : {}),
          connectedAccount: {
            platform: normPlatform,
            handle: cleanHandle,
            confirmed: true,
            autoSyncFollowers: prevAutoFollowers,
            autoSyncAvatar: prevAutoAvatar,
            lastSyncedAt: new Date().toISOString(),
            verifiedLabel: 'Confirmed Connected',
          },
        };
      });

      updateFollowers(freshFollowers);
      setFollowerHandleDrafts((prev) => ({ ...prev, [accountId]: cleanHandle }));
      onToast(`Synced ${normPlatform}/@${cleanHandle} (${nextCount.toLocaleString('en-US')})`);
    } finally {
      if (followerAbortMapRef.current.get(accountId) === controller) {
        followerAbortMapRef.current.delete(accountId);
      }
      if (isMountedRef.current) {
        setSyncingFollowerIds((prev) => ({ ...prev, [accountId]: false }));
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-[24px] border border-[rgba(216,198,152,0.9)] bg-[#FFFDF7]/95 p-4">
        <HeaderStylePicker
          value={config.profile.headerStyle}
          shape={config.profile.headerShape}
          onChangeStyle={(headerStyle) => updateProfile({ headerStyle })}
          onChangeShape={(headerShape) => updateProfile({ headerShape })}
        />
      </div>

      <div className="rounded-[24px] border border-[rgba(216,198,152,0.9)] bg-[#FFFDF7]/95 p-4 space-y-3">
        <h3 className="text-[13px] font-semibold text-[var(--ink-primary)]">
          Identity & Assets
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor={displayNameId} className={LABEL_CLASS}>Display name</label>
            <input
              id={displayNameId}
              type="text"
              value={config.profile.displayName}
              onChange={(e) => updateProfile({ displayName: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor={handleId} className={LABEL_CLASS}>Handle</label>
            <input
              id={handleId}
              type="text"
              value={config.profile.handle}
              onChange={(e) => updateProfile({ handle: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label htmlFor={bioId} className={LABEL_CLASS}>Bio</label>
          <textarea
            id={bioId}
            rows={2}
            value={config.profile.bio}
            onChange={(e) => updateProfile({ bio: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor={avatarId} className={LABEL_CLASS}>Avatar URL</label>
            <input
              id={avatarId}
              type="text"
              value={config.profile.avatarUrl}
              aria-invalid={isUrlInputInvalid(config.profile.avatarUrl, true) || undefined}
              aria-describedby={isUrlInputInvalid(config.profile.avatarUrl, true) ? avatarErrorId : undefined}
              onChange={(e) => updateProfile({ avatarUrl: e.target.value })}
              className={INPUT_CLASS}
            />
            <UrlValidationHint id={avatarErrorId} value={config.profile.avatarUrl} required />
          </div>
          <div>
            <label htmlFor={pageTitleId} className={LABEL_CLASS}>Browser page title</label>
            <input
              id={pageTitleId}
              type="text"
              value={config.profile.pageTitle}
              onChange={(e) => updateProfile({ pageTitle: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor={heroId} className={LABEL_CLASS}>Hero portrait URL (Hero style)</label>
            <input
              id={heroId}
              type="text"
              value={config.profile.heroUrl ?? ''}
              aria-invalid={isUrlInputInvalid(config.profile.heroUrl) || undefined}
              aria-describedby={isUrlInputInvalid(config.profile.heroUrl) ? heroErrorId : undefined}
              onChange={(e) => updateProfile({ heroUrl: e.target.value || undefined })}
              placeholder="Defaults to Avatar URL"
              className={INPUT_CLASS}
            />
            <UrlValidationHint id={heroErrorId} value={config.profile.heroUrl} />
          </div>
          <div>
            <label htmlFor={bannerId} className={LABEL_CLASS}>Banner cover URL (Banner style)</label>
            <input
              id={bannerId}
              type="text"
              value={config.profile.bannerUrl ?? ''}
              aria-invalid={isUrlInputInvalid(config.profile.bannerUrl) || undefined}
              aria-describedby={isUrlInputInvalid(config.profile.bannerUrl) ? bannerErrorId : undefined}
              onChange={(e) => updateProfile({ bannerUrl: e.target.value || undefined })}
              placeholder="Optional · Rainbow Line arch fallback if empty"
              className={INPUT_CLASS}
            />
            <UrlValidationHint id={bannerErrorId} value={config.profile.bannerUrl} />
          </div>
        </div>

          <div>
            <label htmlFor={followerOverrideId} className={LABEL_CLASS}>
              Total follower count override (leave empty to auto-sum accounts)
            </label>
            <input
              id={followerOverrideId}
              type="number"
              min={0}
              value={config.profile.followerCountOverride ?? ''}
              onChange={(e) => {
                const raw = e.target.value.trim();
                if (!raw) {
                  updateProfile({ followerCountOverride: undefined });
                  return;
                }
                const parsed = Number(raw);
                if (Number.isFinite(parsed) && parsed >= 0) {
                  updateProfile({ followerCountOverride: Math.round(parsed) });
                }
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div className="rounded-2xl border border-[rgba(216,198,152,0.85)] bg-[#FFF8E0]/45 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] font-semibold text-[var(--ink-primary)]">
                Import Profile Avatar (Confirmed Connected)
              </p>
              {config.profile.connectedAvatar?.confirmed && (
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--color-accent-sky)]/85 border border-[var(--primitive-color-ressha-blue-mid)] text-[var(--primitive-color-ressha-blue-deep)]">
                    <CheckIcon className="w-3 h-3" aria-hidden="true" />
                    <span>Confirmed Connected</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarConnectStatus(null);
                      updateProfile({ connectedAvatar: undefined });
                    }}
                    className="px-2 py-0.5 rounded-full text-[11px] font-medium border border-[rgba(216,198,152,0.85)] bg-white text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                  >
                    Disconnect
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr_auto] gap-2 items-end">
              <div>
                <label htmlFor={profileConnectPlatformId} className={LABEL_CLASS}>
                  Profile avatar connected platform
                </label>
                <select
                  id={profileConnectPlatformId}
                  value={avatarConnectPlatform}
                  onChange={(e) => setAvatarConnectPlatform(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {CONNECTABLE_PLATFORMS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={profileConnectHandleId} className={LABEL_CLASS}>
                  Profile avatar connected handle
                </label>
                <input
                  id={profileConnectHandleId}
                  type="text"
                  value={avatarConnectHandle}
                  onChange={(e) => setAvatarConnectHandle(e.target.value)}
                  placeholder="@handle or username"
                  className={INPUT_CLASS}
                />
              </div>
              <button
                type="button"
                disabled={isConnectingAvatar}
                onClick={() => void handleConnectProfileAvatar()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isConnectingAvatar ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{isConnectingAvatar ? 'Importing…' : 'Connect & Import Avatar'}</span>
              </button>
            </div>

            <label
              htmlFor={profileConnectAutoSyncId}
              className="inline-flex items-center gap-2 text-[12px] text-[var(--ink-secondary)] cursor-pointer select-none"
            >
              <input
                id={profileConnectAutoSyncId}
                type="checkbox"
                checked={avatarAutoSync}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setAvatarAutoSync(checked);
                  if (config.profile.connectedAvatar) {
                    updateProfile({
                      connectedAvatar: {
                        ...config.profile.connectedAvatar,
                        autoSyncAvatar: checked,
                      },
                    });
                  }
                }}
                className="rounded border-[rgba(216,198,152,0.9)]"
              />
              <span>Auto-sync profile avatar on refresh</span>
            </label>

            {avatarConnectStatus && (
              <p
                role="status"
                className={`rounded-xl px-3 py-1.5 text-[12px] ${
                  avatarConnectStatus.kind === 'ok'
                    ? 'border border-[var(--primitive-color-ressha-blue-mid)] bg-[var(--color-accent-sky)]/55 text-[var(--primitive-color-ressha-blue-deep)]'
                    : 'border border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                {avatarConnectStatus.message}
              </p>
            )}
          </div>
        </div>

      <div className="rounded-[24px] border border-[rgba(216,198,152,0.9)] bg-[#FFFDF7]/95 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[13px] font-semibold text-[var(--ink-primary)]">
            Social Icon Row ({config.socials.length} · unlimited)
          </h3>
          <button
            type="button"
            onClick={() =>
              updateSocials([
                ...config.socials,
                {
                  id: makeStudioId('social'),
                  platform: 'instagram',
                  url: 'https://instagram.com/',
                  label: 'Instagram',
                },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[12px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add social link</span>
          </button>
        </div>

        <div className="space-y-2">
          {config.socials.map((social, idx) => (
            <div
              key={social.id}
              className="rounded-xl border border-[rgba(216,198,152,0.8)] bg-white p-2.5 grid grid-cols-1 sm:grid-cols-[130px_130px_1fr_auto] gap-2 items-start"
            >
              <select
                aria-label={`Social ${idx + 1} platform`}
                value={social.platform}
                onChange={(e) => {
                  const next = config.socials.map((entry, sIdx) =>
                    sIdx === idx ? { ...entry, platform: e.target.value } : entry,
                  );
                  updateSocials(next);
                }}
                className={INPUT_CLASS}
              >
                {SUPPORTED_PLATFORM_NAMES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <input
                type="text"
                aria-label={`Social ${idx + 1} label`}
                value={social.label ?? ''}
                onChange={(e) => {
                  const next = config.socials.map((entry, sIdx) =>
                    sIdx === idx ? { ...entry, label: e.target.value } : entry,
                  );
                  updateSocials(next);
                }}
                placeholder="Label"
                className={INPUT_CLASS}
              />
              <div className="min-w-0">
                <input
                  type="text"
                  aria-label={`Social ${idx + 1} URL`}
                  aria-invalid={isUrlInputInvalid(social.url, true) || undefined}
                  value={social.url}
                  onChange={(e) => {
                    const next = config.socials.map((entry, sIdx) =>
                      sIdx === idx ? { ...entry, url: e.target.value } : entry,
                    );
                    updateSocials(next);
                  }}
                  placeholder="https://..."
                  className={INPUT_CLASS}
                />
                <UrlValidationHint value={social.url} required allowContactSchemes />
              </div>
              <div className="flex items-center gap-1 justify-end">
                <button
                  type="button"
                  aria-label={`Move social ${idx + 1} up`}
                  disabled={idx === 0}
                  onClick={() => updateSocials(moveArrayItem(config.socials, idx, idx - 1))}
                  className="w-7 h-7 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.8)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Move social ${idx + 1} down`}
                  disabled={idx === config.socials.length - 1}
                  onClick={() => updateSocials(moveArrayItem(config.socials, idx, idx + 1))}
                  className="w-7 h-7 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.8)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete social ${idx + 1}`}
                  onClick={() => updateSocials(config.socials.filter((_, sIdx) => sIdx !== idx))}
                  className="w-7 h-7 rounded-full flex items-center justify-center border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-[24px] border border-[rgba(216,198,152,0.9)] bg-[#FFFDF7]/95 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[13px] font-semibold text-[var(--ink-primary)]">
            Follower Breakdown Accounts ({config.followers.length} · unlimited)
          </h3>
          <button
            type="button"
            onClick={() =>
              updateFollowers([
                ...config.followers,
                {
                  id: makeStudioId('follower'),
                  platform: 'instagram',
                  displayName: 'New Account',
                  count: 0,
                  unit: 'followers',
                  ctaLabel: 'Follow',
                  url: 'https://instagram.com/',
                },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[12px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add follower account</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {config.followers.map((account, idx) => (
            <div
              key={account.id}
              className="rounded-xl border border-[rgba(216,198,152,0.8)] bg-white p-2.5 space-y-2"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select
                  aria-label={`Follower ${idx + 1} platform`}
                  value={account.platform}
                  onChange={(e) => {
                    const next = config.followers.map((entry, fIdx) =>
                      fIdx === idx ? { ...entry, platform: e.target.value } : entry,
                    );
                    updateFollowers(next);
                  }}
                  className={INPUT_CLASS}
                >
                  {SUPPORTED_PLATFORM_NAMES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <input
                  type="text"
                  aria-label={`Follower ${idx + 1} display name`}
                  value={account.displayName}
                  onChange={(e) => {
                    const next = config.followers.map((entry, fIdx) =>
                      fIdx === idx ? { ...entry, displayName: e.target.value } : entry,
                    );
                    updateFollowers(next);
                  }}
                  placeholder="Bio or account name"
                  className={`${INPUT_CLASS} sm:col-span-2`}
                />
                <input
                  type="number"
                  min={0}
                  aria-label={`Follower ${idx + 1} count`}
                  value={account.count}
                  onChange={(e) => {
                    const val = Math.max(0, Math.round(Number(e.target.value) || 0));
                    const next = config.followers.map((entry, fIdx) =>
                      fIdx === idx ? { ...entry, count: val } : entry,
                    );
                    updateFollowers(next);
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[130px_130px_1fr_auto] gap-2 items-start">
                <select
                  aria-label={`Follower ${idx + 1} unit`}
                  value={account.unit}
                  onChange={(e) => {
                    const unit = e.target.value as FollowerAccount['unit'];
                    const next = config.followers.map((entry, fIdx) =>
                      fIdx === idx ? { ...entry, unit } : entry,
                    );
                    updateFollowers(next);
                  }}
                  className={INPUT_CLASS}
                >
                  <option value="followers">followers</option>
                  <option value="subscribers">subscribers</option>
                </select>
                <input
                  type="text"
                  aria-label={`Follower ${idx + 1} CTA label`}
                  value={account.ctaLabel ?? ''}
                  onChange={(e) => {
                    const next = config.followers.map((entry, fIdx) =>
                      fIdx === idx ? { ...entry, ctaLabel: e.target.value } : entry,
                    );
                    updateFollowers(next);
                  }}
                  placeholder="Follow"
                  className={INPUT_CLASS}
                />
                <div className="min-w-0">
                  <input
                    type="text"
                    aria-label={`Follower ${idx + 1} URL`}
                    aria-invalid={isUrlInputInvalid(account.url, true) || undefined}
                    value={account.url}
                    onChange={(e) => {
                      const next = config.followers.map((entry, fIdx) =>
                        fIdx === idx ? { ...entry, url: e.target.value } : entry,
                      );
                      updateFollowers(next);
                    }}
                    placeholder="https://..."
                    className={INPUT_CLASS}
                  />
                  <UrlValidationHint value={account.url} required />
                </div>
                  <button
                    type="button"
                    aria-label={`Delete follower ${idx + 1}`}
                    onClick={() =>
                      updateFollowers(config.followers.filter((_, fIdx) => fIdx !== idx))
                    }
                    className="w-8 h-8 rounded-full flex items-center justify-center border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer justify-self-end"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {(() => {
                  const inferredHandle =
                    followerHandleDrafts[account.id] ??
                    account.connectedAccount?.handle ??
                    extractSocialFromUrl(account.url)?.handle ??
                    '';
                  const isConfirmed = account.connectedAccount?.confirmed === true;
                  const isAutoSync =
                    account.connectedAccount?.autoSyncFollowers ??
                    account.connectedAccount?.autoSyncAvatar ??
                    true;
                  const isSyncing = Boolean(syncingFollowerIds[account.id]);

                  return (
                    <div className="pt-2 border-t border-[rgba(216,198,152,0.5)] flex flex-wrap items-center gap-2">
                      {isConfirmed && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--color-accent-sky)]/85 border border-[var(--primitive-color-ressha-blue-mid)] text-[var(--primitive-color-ressha-blue-deep)] shrink-0">
                          <CheckIcon className="w-3 h-3" aria-hidden="true" />
                          <span>Confirmed Connected</span>
                        </span>
                      )}

                      <input
                        type="text"
                        aria-label={`Follower ${idx + 1} connected handle`}
                        value={inferredHandle}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFollowerHandleDrafts((prev) => ({ ...prev, [account.id]: val }));
                          if (account.connectedAccount) {
                            const next = config.followers.map((entry, fIdx) =>
                              fIdx === idx && entry.connectedAccount
                                ? {
                                    ...entry,
                                    connectedAccount: {
                                      ...entry.connectedAccount,
                                      handle: val,
                                    },
                                  }
                                : entry,
                            );
                            updateFollowers(next);
                          }
                        }}
                        placeholder="Connected handle"
                        className="min-w-[140px] flex-1 rounded-xl border border-[var(--color-border-default)] bg-[var(--primitive-color-cream-50)] px-2.5 py-1 text-[12px] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--color-focus-ring)]"
                      />

                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-secondary)] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          aria-label={`Follower ${idx + 1} auto-sync on refresh`}
                          checked={isAutoSync}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            const cleanHandle =
                              normalizeSocialHandle(inferredHandle) ?? inferredHandle;
                            const next = config.followers.map((entry, fIdx) => {
                              if (fIdx !== idx) return entry;
                              return {
                                ...entry,
                                connectedAccount: entry.connectedAccount
                                  ? {
                                      ...entry.connectedAccount,
                                      autoSyncFollowers: checked,
                                      autoSyncAvatar: checked,
                                    }
                                  : {
                                      platform: normalizeSocialPlatform(entry.platform),
                                      handle: cleanHandle,
                                      confirmed: false,
                                      autoSyncFollowers: checked,
                                      autoSyncAvatar: checked,
                                    },
                              };
                            });
                            updateFollowers(next);
                          }}
                          className="rounded border-[rgba(216,198,152,0.9)]"
                        />
                        <span>Auto-sync on refresh</span>
                      </label>

                      <button
                        type="button"
                        disabled={isSyncing}
                        aria-label={
                          isConfirmed
                            ? `Sync Now — Follower ${idx + 1}`
                            : `Connect & Sync follower ${idx + 1}`
                        }
                        onClick={() => void handleSyncFollowerAccount(account.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>{isSyncing ? 'Syncing…' : isConfirmed ? 'Sync Now' : 'Connect & Sync'}</span>
                      </button>
                    </div>
                  );
                })()}
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

function ThemePasswordTab({
  config,
  onChangeConfig,
  onToast,
}: {
  config: ProfileConfig;
  onChangeConfig: (next: ProfileConfig) => void;
  onToast: (msg: string) => void;
}) {
  const newPassId = useId();
  const confirmPassId = useId();
  const intensityId = useId();
  const customSyncEndpointId = useId();
  const customSyncEndpointErrorId = useId();
  const staticSyncPathId = useId();
  const staticSyncPathErrorId = useId();
  const isMountedRef = useRef(true);
  const latestConfigRef = useRef(config);
  latestConfigRef.current = config;

  const syncSettings = config.syncSettings ?? {
    autoSyncOnLoad: true,
    staticSyncPath: './assets/live-sync.json',
  };
  const customEndpointInvalid = isUrlInputInvalid(syncSettings.customSyncEndpoint, false, true);
  const staticPathInvalid = isUrlInputInvalid(syncSettings.staticSyncPath, false, true);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isHashing, setIsHashing] = useState(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handlePasswordSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isHashing) return;

    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    setPasswordError(null);
    setIsHashing(true);

    try {
      const nextAuth = await hashStudioPassword(newPassword);
      if (!isMountedRef.current) return;

      onChangeConfig({
        ...latestConfigRef.current,
        studioAuth: nextAuth,
      });
      setNewPassword('');
      setConfirmPassword('');
      onToast('Studio password updated! Export profile.config.json to save permanently.');
    } catch {
      if (!isMountedRef.current) return;
      setPasswordError('Unable to hash password in this browser.');
    } finally {
      if (isMountedRef.current) {
        setIsHashing(false);
      }
    }
  };

  const atmosphere = resolveAtmosphereSettings(config.theme);

  const updateAtmosphere = (
    nextEnabled: boolean,
    nextIntensity: 'subtle' | 'gentle' | 'off',
  ) => {
    const { snowEnabled: _legacyEnabled, snowIntensity: _legacyIntensity, ...restTheme } =
      config.theme;
    onChangeConfig({
      ...config,
      theme: {
        ...restTheme,
        atmosphereEnabled: nextEnabled,
        atmosphereIntensity: nextIntensity,
      },
    });
  };

  return (
    <div className="space-y-5">
      <div className="rounded-[24px] border border-[var(--color-border-default)] bg-[var(--primitive-color-cream-50)]/95 p-4 space-y-3.5">
        <h3 className="text-[13px] font-semibold text-[var(--ink-primary)]">
          Rainbow Line Atmosphere
        </h3>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-[var(--ink-primary)]">
              Default Imagination Steam
            </p>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Show drifting vanilla steam puffs &amp; soft Rainbow Line sparkles for visitors by
              default
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="Default Imagination Steam"
            aria-checked={atmosphere.enabled}
            onClick={() => updateAtmosphere(!atmosphere.enabled, atmosphere.intensity)}
            className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer ${
              atmosphere.enabled
                ? 'bg-[var(--color-accent-sky)]/85 border-[var(--primitive-color-ressha-blue-mid)] text-[var(--primitive-color-ressha-blue-deep)]'
                : 'bg-[var(--color-accent-butter)]/50 border-[var(--color-border-default)] text-[var(--ink-secondary)]'
            }`}
          >
            {atmosphere.enabled ? 'On' : 'Off'}
          </button>
        </div>

        <div>
          <label htmlFor={intensityId} className={LABEL_CLASS}>
            Steam &amp; Sparkle intensity
          </label>
          <select
            id={intensityId}
            value={atmosphere.intensity}
            onChange={(e) =>
              updateAtmosphere(
                atmosphere.enabled,
                e.target.value as 'subtle' | 'gentle' | 'off',
              )
            }
            className={INPUT_CLASS}
          >
            <option value="subtle">Subtle (recommended)</option>
            <option value="gentle">Gentle</option>
            <option value="off">Off</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div>
            <p className="text-[13px] font-medium text-[var(--ink-primary)]">
              Desktop QR widget
            </p>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Show bottom-right "View on mobile" QR card on desktop viewports
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="Show desktop QR widget"
            aria-checked={config.theme.showQrWidget !== false}
            onClick={() =>
              onChangeConfig({
                ...config,
                theme: {
                  ...config.theme,
                  showQrWidget: config.theme.showQrWidget === false,
                },
              })
            }
            className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer ${
              config.theme.showQrWidget !== false
                ? 'bg-[var(--color-accent-sky)]/85 border-[var(--primitive-color-ressha-blue-mid)] text-[var(--primitive-color-ressha-blue-deep)]'
                : 'bg-[var(--color-accent-butter)]/50 border-[var(--color-border-default)] text-[var(--ink-secondary)]'
            }`}
          >
            {config.theme.showQrWidget !== false ? 'Shown' : 'Hidden'}
          </button>
        </div>
      </div>

      <div className="rounded-[24px] border border-[rgba(216,198,152,0.9)] bg-[#FFFDF7]/95 p-4 space-y-3.5">
        <div>
          <h3 className="text-[13px] font-semibold text-[var(--ink-primary)]">
            Live Profile Sync
          </h3>
          <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
            Automatically refreshes confirmed-connected avatars and follower counts on page load
            via GitHub/Reddit CORS APIs, static GitHub Actions snapshots, or a custom JSON feed.
          </p>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-[var(--ink-primary)]">
              Auto-sync on page refresh
            </p>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Silently falls back to vendored local assets when offline or rate-limited
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="Auto-sync on page refresh"
            aria-checked={syncSettings.autoSyncOnLoad}
            onClick={() =>
              onChangeConfig({
                ...config,
                syncSettings: {
                  ...syncSettings,
                  autoSyncOnLoad: !syncSettings.autoSyncOnLoad,
                },
              })
            }
            className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer shrink-0 ${
              syncSettings.autoSyncOnLoad
                ? 'bg-[var(--color-accent-sky)]/85 border-[var(--primitive-color-ressha-blue-mid)] text-[var(--primitive-color-ressha-blue-deep)]'
                : 'bg-[var(--color-accent-butter)]/50 border-[var(--color-border-default)] text-[var(--ink-secondary)]'
            }`}
          >
            {syncSettings.autoSyncOnLoad ? 'On' : 'Off'}
          </button>
        </div>

        <div>
          <label htmlFor={customSyncEndpointId} className={LABEL_CLASS}>
            Custom Live Sync Endpoint URL (optional)
          </label>
          <input
            id={customSyncEndpointId}
            type="text"
            value={syncSettings.customSyncEndpoint ?? ''}
            aria-invalid={customEndpointInvalid || undefined}
            aria-describedby={customEndpointInvalid ? customSyncEndpointErrorId : undefined}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                syncSettings: {
                  ...syncSettings,
                  customSyncEndpoint: e.target.value || undefined,
                },
              })
            }
            placeholder="https://your-worker.example.com/live-sync.json"
            className={INPUT_CLASS}
          />
          <UrlValidationHint
            id={customSyncEndpointErrorId}
            value={syncSettings.customSyncEndpoint}
            httpOrRelativeOnly
          />
        </div>

        <div>
          <label htmlFor={staticSyncPathId} className={LABEL_CLASS}>
            Static snapshot JSON path (GitHub Actions output)
          </label>
          <input
            id={staticSyncPathId}
            type="text"
            value={syncSettings.staticSyncPath ?? ''}
            aria-invalid={staticPathInvalid || undefined}
            aria-describedby={staticPathInvalid ? staticSyncPathErrorId : undefined}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                syncSettings: {
                  ...syncSettings,
                  staticSyncPath: e.target.value || undefined,
                },
              })
            }
            placeholder="./assets/live-sync.json"
            className={INPUT_CLASS}
          />
          <UrlValidationHint
            id={staticSyncPathErrorId}
            value={syncSettings.staticSyncPath}
            httpOrRelativeOnly
          />
        </div>
      </div>

      <form
        onSubmit={(e) => void handlePasswordSubmit(e)}
        className="rounded-[24px] border border-[rgba(216,198,152,0.9)] bg-[#FFFDF7]/95 p-4 space-y-3"
      >
        <div>
          <h3 className="text-[13px] font-semibold text-[var(--ink-primary)]">
            Change Studio Password
          </h3>
          <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
            Derives a fresh salted PBKDF2-SHA256 verifier in-browser. No plaintext password is ever
            stored.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor={newPassId} className={LABEL_CLASS}>New password</label>
            <input
              id={newPassId}
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 6 characters"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor={confirmPassId} className={LABEL_CLASS}>Confirm password</label>
            <input
              id={confirmPassId}
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        {passwordError && (
          <p
            role="alert"
            className="text-[12px] font-medium text-[#9B2C2C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2"
          >
            {passwordError}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isHashing}
            className="px-4 py-2 rounded-full bg-[#211B14] hover:bg-[#3A3025] disabled:opacity-50 text-[#FFFDF4] text-[13px] font-semibold transition-colors cursor-pointer"
          >
            {isHashing ? 'Hashing…' : 'Update Studio password'}
          </button>
        </div>
      </form>
    </div>
  );
}

function ExportImportTab({
  config,
  onExportJson,
  onCopyJson,
  onImportConfig,
  onDiscardDraft,
  onLockStudio,
  onToast,
}: {
  config: ProfileConfig;
  onExportJson: () => void;
  onCopyJson: () => void;
  onImportConfig: (next: ProfileConfig) => void;
  onDiscardDraft: () => void;
  onLockStudio: () => void;
  onToast: (msg: string) => void;
}) {
  const fileInputId = useId();
  const pasteAreaId = useId();
  const [importText, setImportText] = useState('');
  const [importErrors, setImportErrors] = useState<string[]>([]);

  const configValidation = useMemo(() => validateProfileConfig(config), [config]);
  const configErrors = configValidation.ok ? [] : configValidation.errors;

  const handleExportClick = () => {
    if (configErrors.length > 0) {
      onToast(`Cannot export invalid config: ${configErrors[0]}`);
      return;
    }
    onExportJson();
  };

  const handleCopyClick = () => {
    if (configErrors.length > 0) {
      onToast(`Cannot copy invalid config: ${configErrors[0]}`);
      return;
    }
    onCopyJson();
  };

  const processRawJson = (rawText: string) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Syntax error';
      setImportErrors([`Invalid JSON syntax: ${msg}`]);
      return;
    }

    const validation = validateProfileConfig(parsed);
    if (!validation.ok) {
      setImportErrors(validation.errors);
      return;
    }

    setImportErrors([]);
    setImportText('');
    onImportConfig(validation.value);
    onToast('Imported profile.config.json into Studio draft!');
  };

  const handleFileUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      processRawJson(text);
    };
    reader.onerror = () => {
      setImportErrors(['Invalid JSON file: unable to read selected file.']);
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-[24px] border border-[rgba(216,198,152,0.9)] bg-[#FFFDF7]/95 p-4 space-y-3">
        <div>
          <h3 className="text-[13px] font-semibold text-[var(--ink-primary)]">
            Publish to GitHub Pages
          </h3>
          <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
            Download <code>profile.config.json</code> and commit it to{' '}
            <code>src/data/profile.config.json</code> to update the live static site.
          </p>
        </div>

        {configErrors.length > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12px] text-[#9B2C2C] space-y-1"
          >
            <p className="font-semibold">
              Fix {configErrors.length} validation{' '}
              {configErrors.length === 1 ? 'issue' : 'issues'} before exporting:
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              {configErrors.slice(0, 6).map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportClick}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download profile.config.json</span>
          </button>
          <button
            type="button"
            onClick={handleCopyClick}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-medium border border-[rgba(216,198,152,0.9)] bg-white hover:bg-[#FFF8E0] text-[var(--ink-primary)] transition-colors cursor-pointer"
          >
            <Copy className="w-4 h-4" aria-hidden="true" />
            <span>Copy JSON</span>
          </button>
        </div>
      </div>

      <div className="rounded-[24px] border border-[rgba(216,198,152,0.9)] bg-[#FFFDF7]/95 p-4 space-y-3">
        <h3 className="text-[13px] font-semibold text-[var(--ink-primary)]">
          Import Config JSON
        </h3>

        <div>
          <label htmlFor={fileInputId} className={LABEL_CLASS}>
            <span className="inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Upload JSON file</span>
            </span>
          </label>
          <input
            id={fileInputId}
            type="file"
            accept=".json,application/json"
            onChange={handleFileUpload}
            className="block w-full text-[12px] text-[var(--ink-secondary)] file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border file:border-[rgba(216,198,152,0.9)] file:bg-[#FFF8E0] file:text-[12px] file:font-semibold file:text-[var(--ink-primary)] cursor-pointer"
          />
        </div>

        <div>
          <label htmlFor={pasteAreaId} className={LABEL_CLASS}>
            Paste profile.config.json
          </label>
          <textarea
            id={pasteAreaId}
            rows={5}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='{"version": 1, "profile": { ... }}'
            className={`${INPUT_CLASS} font-mono text-[12px]`}
          />
        </div>

        {importErrors.length > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12px] text-[#9B2C2C] space-y-1"
          >
            <p className="font-semibold">Config import rejected:</p>
            <ul className="list-disc pl-4 space-y-0.5">
              {importErrors.slice(0, 6).map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => processRawJson(importText)}
            className="px-4 py-2 rounded-full text-[13px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] transition-colors cursor-pointer"
          >
            Import JSON
          </button>
        </div>
      </div>

      <div className="rounded-[24px] border border-[rgba(216,198,152,0.9)] bg-[#FFFDF7]/95 p-4 flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onDiscardDraft}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-medium border border-red-200 bg-white hover:bg-red-50 text-red-700 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>Discard Local Draft</span>
        </button>

        <button
          type="button"
          onClick={onLockStudio}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold border border-[var(--primitive-color-ressha-blue-mid)] bg-[var(--color-accent-sky)]/55 hover:bg-[var(--color-accent-sky)]/85 text-[var(--primitive-color-ressha-blue-deep)] transition-colors cursor-pointer"
        >
          <Lock className="w-4 h-4" aria-hidden="true" />
          <span>Lock Studio</span>
        </button>
      </div>
    </div>
  );
}

/**
 * Hidden password-gated Rainbow Line Studio drawer for live editing of all 5 header styles,
 * all 7 display modes, visual 10-train Ressha thumbnails, station lines, unlimited content blocks,
 * theme/PBKDF2 password rotation, and JSON export/import.
 */
export function StudioDrawer({
  isOpen,
  config,
  onChangeConfig,
  onExportJson,
  onCopyJson,
  onImportConfig,
  onDiscardDraft,
  onLockStudio,
  onClose,
  onToast,
}: StudioDrawerProps) {
  const titleId = useId();
  const [activeTab, setActiveTab] = useState<StudioTabId>('links');
  const [catalogSectionId, setCatalogSectionId] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const mouseDownOnBackdropRef = useRef(true);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) {
      setCatalogSectionId(null);
    }
  }, [isOpen]);

  // Move focus inside the drawer on open and restore it on close.
  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused =
      typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;

    if (panelRef.current && !panelRef.current.contains(document.activeElement)) {
      panelRef.current.focus({ preventScroll: true });
    }

    return () => {
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  // Lock body scroll while StudioDrawer owns the viewport; hand off cleanly when nested ModalShell opens.
  useEffect(() => {
    if (!isOpen || catalogSectionId !== null || typeof document === 'undefined') return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, catalogSectionId]);

  useEffect(() => {
    if (!isOpen || catalogSectionId !== null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab') {
        const panel = panelRef.current;
        if (!panel) return;

        const focusables = getFocusableElements(panel);
        if (focusables.length === 0) {
          event.preventDefault();
          panel.focus({ preventScroll: true });
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        const isInside = active !== null && panel.contains(active);
        const activeIndex = active ? focusables.indexOf(active) : -1;

        if (event.shiftKey) {
          if (!isInside || activeIndex === -1 || active === first) {
            event.preventDefault();
            last.focus({ preventScroll: true });
          }
          return;
        }

        if (!isInside || activeIndex === -1 || active === last) {
          event.preventDefault();
          first.focus({ preventScroll: true });
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, catalogSectionId]);

  if (!isOpen) return null;

  const targetSection = catalogSectionId
    ? config.sections.find((sec) => sec.id === catalogSectionId)
    : undefined;

  const handleSelectCatalogTemplate = (newItem: LinkItem) => {
    if (!catalogSectionId) return;
    const nextSections = config.sections.map((sec) =>
      sec.id === catalogSectionId ? { ...sec, items: [...sec.items, newItem] } : sec,
    );
    onChangeConfig({ ...config, sections: nextSections });
    setCatalogSectionId(null);
  };

  return (
    <>
      <div
        data-studio-backdrop="true"
        onMouseDown={(e) => {
          mouseDownOnBackdropRef.current = e.target === e.currentTarget;
        }}
        onClick={(e) => {
          const shouldClose = e.target === e.currentTarget && mouseDownOnBackdropRef.current;
          mouseDownOnBackdropRef.current = true;
          if (shouldClose) {
            onClose();
          }
        }}
        className="fixed inset-0 z-40 flex justify-end bg-[#211B14]/35 backdrop-blur-xs"
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          style={{ background: 'var(--card-surface)' }}
          className="relative w-full max-w-[780px] h-full flex flex-col border-l border-[rgba(220,206,170,0.9)] shadow-[-20px_0_60px_rgba(64,52,32,0.2)] text-[var(--ink-primary)] focus:outline-none"
        >
          <header className="px-5 py-4 border-b border-[rgba(216,198,152,0.5)] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--crest-btn-bg)] border border-[var(--crest-btn-border)] shrink-0">
                <ToqgerCrestIcon className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h2 id={titleId} className="text-[16px] font-semibold truncate">
                  Rainbow Line Studio
                </h2>
                <p className="text-[11px] text-[var(--ink-secondary)] truncate">
                  Live local draft · Export JSON to deploy on GitHub Pages
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Studio"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[rgba(246,229,175,0.45)] transition-colors cursor-pointer shrink-0"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          </header>

          <div
            role="tablist"
            aria-label="Studio workspace sections"
            className="px-5 py-2.5 border-b border-[rgba(216,198,152,0.45)] flex items-center gap-1.5 overflow-x-auto shrink-0"
          >
            {STUDIO_TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#211B14] text-[#FFFDF4]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[rgba(246,229,175,0.45)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-5">
            {activeTab === 'links' && (
              <LinksContentTab
                config={config}
                onChangeConfig={onChangeConfig}
                onOpenCatalogForSection={(sectionId) => setCatalogSectionId(sectionId)}
                onToast={onToast}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileHeaderTab
                config={config}
                onChangeConfig={onChangeConfig}
                onToast={onToast}
              />
            )}

            {activeTab === 'theme' && (
              <ThemePasswordTab
                config={config}
                onChangeConfig={onChangeConfig}
                onToast={onToast}
              />
            )}

            {activeTab === 'export' && (
              <ExportImportTab
                config={config}
                onExportJson={onExportJson}
                onCopyJson={onCopyJson}
                onImportConfig={onImportConfig}
                onDiscardDraft={onDiscardDraft}
                onLockStudio={onLockStudio}
                onToast={onToast}
              />
            )}
          </div>
        </div>
      </div>

      <AddContentCatalogModal
        isOpen={catalogSectionId !== null}
        sectionTitle={targetSection?.title}
        onSelectTemplate={handleSelectCatalogTemplate}
        onClose={() => setCatalogSectionId(null)}
      />
    </>
  );
}
