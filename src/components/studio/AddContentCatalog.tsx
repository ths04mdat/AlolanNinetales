import { useMemo, useRef, useState } from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import type { LinkItem } from '../../../shared/schema';
import { ModalShell } from '../common/ModalShell';
import {
  CATALOG_CATEGORIES,
  CATALOG_TEMPLATES,
  createCatalogItemId,
  type CatalogCategory,
} from './contentCatalogTemplates';

export { CATALOG_CATEGORIES, type CatalogCategory };

export interface AddContentCatalogProps {
  isOpen: boolean;
  targetSectionTitle?: string;
  onClose: () => void;
  onSelectTemplate: (item: LinkItem) => void;
}

const CAT_BTN_BASE =
  'min-h-11 min-w-11 px-3 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer transition-colors';

export function AddContentCatalog({
  isOpen,
  targetSectionTitle,
  onClose,
  onSelectTemplate,
}: AddContentCatalogProps) {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CatalogCategory | 'All'>('All');
  const searchRef = useRef<HTMLInputElement | null>(null);

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATALOG_TEMPLATES.filter((tpl) => {
      if (selectedCategory !== 'All' && tpl.category !== selectedCategory) return false;
      if (!q) return true;
      return `${tpl.name} ${tpl.description} ${tpl.category} ${tpl.keywords}`
        .toLowerCase()
        .includes(q);
    });
  }, [query, selectedCategory]);

  const handleClose = () => {
    setQuery('');
    setSelectedCategory('All');
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={handleClose}
      title={targetSectionTitle ? `Add Content to ${targetSectionTitle}` : 'Add Content'}
      maxWidthClass="max-w-3xl"
      closeLabel="Close add content catalog"
      initialFocusRef={searchRef}
    >
      <div className="flex flex-col gap-4">
        <label className="relative flex items-center">
          <MagnifyingGlass
            className="w-4 h-4 shrink-0 text-[var(--chalk-faint)] absolute left-3 pointer-events-none"
            aria-hidden={true}
          />
          <input
            ref={searchRef}
            type="search"
            aria-label="Search content templates"
            placeholder="Search Spotify, vault, vCard, event…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-h-11 w-full pl-9 pr-3 py-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-sm"
          />
        </label>

        <div role="group" aria-label="Content template categories" className="flex flex-wrap gap-1.5">
          {(['All', ...CATALOG_CATEGORIES] as const).map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(category)}
                className={`${CAT_BTN_BASE} ${active ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)]' : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)] hover:border-[var(--chalk-border)]'}`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {filteredTemplates.length === 0 ? (
          <p className="m-0 py-8 text-center text-sm text-[var(--chalk-dust)] border border-dashed border-[var(--chalk-line)] rounded-[var(--radius-voxel)]">
            No content templates match “{query}”.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredTemplates.map((tpl) => {
              const Icon = tpl.Icon;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    onSelectTemplate(tpl.buildItem(createCatalogItemId()));
                    handleClose();
                  }}
                  className="min-h-11 p-3 text-left flex items-start gap-3 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)] cursor-pointer transition-colors"
                >
                  <span className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--chalk-line)] text-[var(--mc-torch)] shrink-0">
                    <Icon className="w-5 h-5" aria-hidden={true} />
                  </span>
                  <span className="min-w-0 flex flex-col gap-0.5">
                    <span className="text-sm font-semibold text-[var(--chalk-white)] leading-snug">{tpl.name}</span>
                    <span className="text-xs text-[var(--chalk-dust)] leading-snug">{tpl.description}</span>
                    <span className="mc-mono text-xs text-[var(--chalk-faint)] mt-0.5">{tpl.category}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
