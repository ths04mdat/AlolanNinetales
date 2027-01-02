import { useMemo, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { ArrowDown, ArrowUp, Eye, EyeSlash, Plus, Trash } from '@phosphor-icons/react';
import { BIOME_IDS, BIOME_META, type BiomeId } from '../../../shared/motifs';
import type { AudienceScope, CollectionLayout, LinkItem, Section, SiteConfig } from '../../../shared/schema';
import type { StudioAuthError, SyncedAvatarRow, VaultDocumentMeta } from '../../lib/studioApiClient';
import { AddContentCatalog } from './AddContentCatalog';
import { ItemEditorPanel } from './ItemEditorPanel';
import { SortableLinkRow } from './SortableLinkRow';

export interface LinksTabProps {
  config: SiteConfig;
  vaultDocs: readonly VaultDocumentMeta[];
  onChangeConfig: (nextOrUpdater: SiteConfig | ((prev: SiteConfig) => SiteConfig)) => void;
  onSyncedAvatar?: (row: SyncedAvatarRow) => void;
  onAuthError?: (error: StudioAuthError) => void;
}

const LAYOUT_OPTIONS: ReadonlyArray<{ id: CollectionLayout; label: string }> = [
  { id: 'list', label: 'List' },
  { id: 'grid', label: 'Grid' },
  { id: 'carousel', label: 'Carousel' },
  { id: 'showcase', label: 'Showcase' },
];
const FIELD_CLASS =
  'min-h-11 w-full px-3 py-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-sm';
const BTN_PRIMARY =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[1.5px] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)] text-xs font-semibold cursor-pointer disabled:opacity-40';
const BTN_SECONDARY =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const makeUniqueId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export function LinksTab({ config, vaultDocs, onChangeConfig, onSyncedAvatar, onAuthError }: LinksTabProps) {
  const [catalogSectionId, setCatalogSectionId] = useState<string | null>(null);
  const [selectedRef, setSelectedRef] = useState<{ sectionId: string; itemId: string } | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const selectedItem = useMemo(() => {
    if (!selectedRef) return null;
    for (const sec of config.sections) {
      const found = sec.items.find((i) => i.id === selectedRef.itemId);
      if (found) return found;
    }
    return null;
  }, [config.sections, selectedRef]);

  const catalogSection = useMemo(
    () => config.sections.find((s) => s.id === catalogSectionId) ?? null,
    [config.sections, catalogSectionId],
  );

  const updateSection = (sectionId: string, updater: (section: Section) => Section) => {
    onChangeConfig((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) => (sec.id === sectionId ? updater(sec) : sec)),
    }));
  };

  const handleAddSection = () => {
    const newSection: Section = {
      id: makeUniqueId('section'),
      biome: 'overworld',
      title: 'New Section',
      layout: 'list',
      audience: 'both',
      enabled: true,
      items: [],
    };
    onChangeConfig((prev) => ({ ...prev, sections: [...prev.sections, newSection] }));
  };

  const handleMoveSection = (index: number, delta: -1 | 1) => {
    onChangeConfig((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.sections.length) return prev;
      return { ...prev, sections: arrayMove(prev.sections, index, target) };
    });
  };

  const handleDeleteSection = (sectionId: string) => {
    if (selectedRef?.sectionId === sectionId) setSelectedRef(null);
    onChangeConfig((prev) => ({ ...prev, sections: prev.sections.filter((sec) => sec.id !== sectionId) }));
  };

  const handleItemDragEnd = (sectionId: string, event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    updateSection(sectionId, (sec) => {
      const oldIndex = sec.items.findIndex((i) => i.id === active.id);
      const newIndex = sec.items.findIndex((i) => i.id === over.id);
      return oldIndex < 0 || newIndex < 0 ? sec : { ...sec, items: arrayMove(sec.items, oldIndex, newIndex) };
    });
  };

  const handleMoveItem = (sectionId: string, index: number, delta: -1 | 1) => {
    updateSection(sectionId, (sec) => {
      const target = index + delta;
      return target < 0 || target >= sec.items.length ? sec : { ...sec, items: arrayMove(sec.items, index, target) };
    });
  };

  const handleMoveItemToSection = (fromSectionId: string, itemId: string, toSectionId: string) => {
    onChangeConfig((prev) => {
      const moving = prev.sections.find((s) => s.id === fromSectionId)?.items.find((i) => i.id === itemId);
      if (!moving || fromSectionId === toSectionId) return prev;
      return {
        ...prev,
        sections: prev.sections.map((sec) =>
          sec.id === fromSectionId
            ? { ...sec, items: sec.items.filter((i) => i.id !== itemId) }
            : sec.id === toSectionId
              ? { ...sec, items: [...sec.items, moving] }
              : sec,
        ),
      };
    });
    if (selectedRef?.itemId === itemId) setSelectedRef({ sectionId: toSectionId, itemId });
  };

  const handleDuplicateItem = (sectionId: string, item: LinkItem, index: number) => {
    const clone: LinkItem = { ...item, id: makeUniqueId('item'), title: `${item.title} (Copy)`, statusEffectIds: [...item.statusEffectIds] };
    updateSection(sectionId, (sec) => {
      const next = [...sec.items];
      next.splice(index + 1, 0, clone);
      return { ...sec, items: next };
    });
  };

  const handleDeleteItem = (sectionId: string, itemId: string) => {
    if (selectedRef?.itemId === itemId) setSelectedRef(null);
    updateSection(sectionId, (sec) => ({ ...sec, items: sec.items.filter((i) => i.id !== itemId) }));
  };

  const handleInsertTemplate = (item: LinkItem) => {
    const targetId = catalogSectionId ?? config.sections[0]?.id;
    if (targetId) updateSection(targetId, (sec) => ({ ...sec, items: [...sec.items, item] }));
  };

  const handleSelectedChange = (updater: (prev: LinkItem) => LinkItem) => {
    if (!selectedRef) return;
    const targetItemId = selectedRef.itemId;
    onChangeConfig((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.items.some((i) => i.id === targetItemId)
          ? { ...sec, items: sec.items.map((item) => (item.id === targetItemId ? updater(item) : item)) }
          : sec,
      ),
    }));
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 pb-4 border-b border-[var(--chalk-line)]">
        <h3 className="m-0 mc-display text-xl text-[var(--chalk-white)]">Profile Identity</h3>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="studio-profile-display-name" className="text-xs font-semibold text-[var(--chalk-white)]">Display Name</label>
          <input id="studio-profile-display-name" type="text" value={config.profile.displayName} onChange={(e) => onChangeConfig((prev) => ({ ...prev, profile: { ...prev.profile, displayName: e.target.value } }))} className={FIELD_CLASS} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="studio-profile-page-title" className="text-xs font-semibold text-[var(--chalk-white)]">Page Title</label>
          <input id="studio-profile-page-title" type="text" value={config.profile.pageTitle} onChange={(e) => onChangeConfig((prev) => ({ ...prev, profile: { ...prev.profile, pageTitle: e.target.value } }))} className={FIELD_CLASS} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="studio-profile-bio" className="text-xs font-semibold text-[var(--chalk-white)]">Bio (EN)</label>
          <textarea id="studio-profile-bio" rows={2} value={config.profile.bio} onChange={(e) => onChangeConfig((prev) => ({ ...prev, profile: { ...prev.profile, bio: e.target.value } }))} className={FIELD_CLASS} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 mc-display text-xl text-[var(--chalk-white)]">Sections &amp; Items</h3>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={config.sections.length === 0} onClick={() => setCatalogSectionId(config.sections[0]?.id ?? null)} className={BTN_PRIMARY}>
            <Plus className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>Add Content</span>
          </button>
          <button type="button" onClick={handleAddSection} className={BTN_SECONDARY}>
            <Plus className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>Add Section</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {config.sections.map((section, sIndex) => (
          <section key={section.id} data-testid={`studio-section-${section.id}`} className="p-3.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)] flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input type="text" aria-label="Section title" value={section.title} onChange={(e) => updateSection(section.id, (sec) => ({ ...sec, title: e.target.value }))} className="min-h-11 flex-1 min-w-[160px] px-3 py-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-sm font-semibold" />
              <button type="button" aria-label={`Move section ${section.title} up`} disabled={sIndex === 0} onClick={() => handleMoveSection(sIndex, -1)} className={BTN_SECONDARY}><ArrowUp className="w-4 h-4" aria-hidden={true} /></button>
              <button type="button" aria-label={`Move section ${section.title} down`} disabled={sIndex === config.sections.length - 1} onClick={() => handleMoveSection(sIndex, 1)} className={BTN_SECONDARY}><ArrowDown className="w-4 h-4" aria-hidden={true} /></button>
              <button type="button" aria-pressed={section.enabled} aria-label={section.enabled ? 'Hide section' : 'Show section'} onClick={() => updateSection(section.id, (sec) => ({ ...sec, enabled: !sec.enabled }))} className={BTN_SECONDARY}>
                {section.enabled ? <Eye className="w-4 h-4 text-[var(--mc-emerald)]" aria-hidden={true} /> : <EyeSlash className="w-4 h-4 text-[var(--chalk-faint)]" aria-hidden={true} />}
              </button>
              <button type="button" aria-label="Delete section" onClick={() => handleDeleteSection(section.id)} className={BTN_SECONDARY}><Trash className="w-4 h-4 text-[var(--mc-redstone)]" aria-hidden={true} /></button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Section biome" value={section.biome} onChange={(e) => updateSection(section.id, (sec) => ({ ...sec, biome: e.target.value as BiomeId }))} className="min-h-11 px-2.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] text-xs">
                {BIOME_IDS.map((biomeId) => <option key={biomeId} value={biomeId}>{BIOME_META[biomeId].label}</option>)}
              </select>
              <select aria-label="Section audience" value={section.audience} onChange={(e) => updateSection(section.id, (sec) => ({ ...sec, audience: e.target.value as AudienceScope }))} className="min-h-11 px-2.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] text-xs">
                <option value="both">Both</option>
                <option value="personal">Personal</option>
                <option value="work">Work</option>
              </select>
              <div role="group" aria-label={`Layout for ${section.title}`} className="flex flex-wrap gap-1">
                {LAYOUT_OPTIONS.map(({ id, label }) => (
                  <button key={id} type="button" aria-pressed={section.layout === id} onClick={() => updateSection(section.id, (sec) => ({ ...sec, layout: id }))} className={`min-h-11 min-w-11 px-2.5 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer ${section.layout === id ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)]' : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)]'}`}>
                    {label}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setCatalogSectionId(section.id)} className={`${BTN_PRIMARY} ml-auto`}>
                <Plus className="w-4 h-4 shrink-0" aria-hidden={true} />
                <span>Add Content</span>
              </button>
            </div>

            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(e) => handleItemDragEnd(section.id, e)}>
              <SortableContext items={section.items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
                <div className="flex flex-col gap-2">
                  {section.items.length === 0 ? (
                    <p className="m-0 p-3 text-xs text-[var(--chalk-faint)] border border-dashed border-[var(--chalk-line)] rounded-[var(--radius-voxel)]">
                      No items in this section yet. Use Add Content to insert a template.
                    </p>
                  ) : (
                    section.items.map((item, itemIdx) => (
                      <SortableLinkRow
                        key={item.id}
                        item={item}
                        sectionId={section.id}
                        sections={config.sections}
                        index={itemIdx}
                        total={section.items.length}
                        onMoveUp={() => handleMoveItem(section.id, itemIdx, -1)}
                        onMoveDown={() => handleMoveItem(section.id, itemIdx, 1)}
                        onMoveToSection={(targetId) => handleMoveItemToSection(section.id, item.id, targetId)}
                        onToggleEnabled={() => updateSection(section.id, (sec) => ({ ...sec, items: sec.items.map((it) => (it.id === item.id ? { ...it, enabled: !it.enabled } : it)) }))}
                        onEdit={() => setSelectedRef({ sectionId: section.id, itemId: item.id })}
                        onDuplicate={() => handleDuplicateItem(section.id, item, itemIdx)}
                        onDelete={() => handleDeleteItem(section.id, item.id)}
                      />
                    ))
                  )}
                </div>
              </SortableContext>
            </DndContext>
          </section>
        ))}
      </div>

      <AddContentCatalog isOpen={catalogSectionId !== null} targetSectionTitle={catalogSection?.title} onClose={() => setCatalogSectionId(null)} onSelectTemplate={handleInsertTemplate} />
      <ItemEditorPanel item={selectedItem} isOpen={selectedItem !== null} onClose={() => setSelectedRef(null)} onChange={handleSelectedChange} statusEffects={config.statusEffects} vaultDocs={vaultDocs} onSyncedAvatar={onSyncedAvatar} onAuthError={onAuthError} />
    </div>
  );
}
