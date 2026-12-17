import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { validateProfileConfig } from '../../lib/configValidation';
import { hashStudioPassword } from '../../lib/studioCrypto';
import type {
  FollowerAccount,
  LinkItem,
  ProfileConfig,
  Section,
  SocialLink,
} from '../../types/config';
import {
  AlolanCrestIcon,
  CloseIcon,
  SUPPORTED_PLATFORM_NAMES,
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
  { id: 'theme', label: 'Theme & Password' },
  { id: 'export', label: 'Export & Import' },
];

const INPUT_CLASS =
  'w-full rounded-xl border border-[rgba(216,198,152,0.9)] bg-white px-3 py-2 text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/55 focus:outline-none focus:border-[#5B7E96]';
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

function cloneLinkItem(source: LinkItem): LinkItem {
  const cloned = JSON.parse(JSON.stringify(source)) as LinkItem;
  cloned.id = makeStudioId('item');
  cloned.title = source.title ? `${source.title} (Copy)` : 'Untitled (Copy)';
  return cloned;
}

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

  const updateSections = (nextSections: Section[]) => {
    onChangeConfig({ ...config, sections: nextSections });
  };

  const handleAddSection = (event: FormEvent) => {
    event.preventDefault();
    const title = newSectionTitle.trim() || `Section ${config.sections.length + 1}`;
    const newSec: Section = {
      id: makeStudioId('section'),
      title,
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

      {config.sections.map((section, sIdx) => (
        <section
          key={section.id}
          className="rounded-[24px] border border-[rgba(216,198,152,0.9)] bg-[#FFFDF7]/95 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              aria-label={`Section ${sIdx + 1} title`}
              value={section.title}
              onChange={(e) => {
                const next = config.sections.map((sec, idx) =>
                  idx === sIdx ? { ...sec, title: e.target.value } : sec,
                );
                updateSections(next);
              }}
              className={`${INPUT_CLASS} flex-1 min-w-[180px] font-semibold`}
            />

            <div className="flex items-center gap-1">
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
                aria-label={`Add content to section ${sIdx + 1}`}
                onClick={() => onOpenCatalogForSection(section.id)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[12px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add content</span>
              </button>
            </div>
          </div>

          {section.items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[rgba(216,198,152,0.8)] py-4 px-3 text-center text-[12px] text-[var(--ink-secondary)]">
              No items in this section yet. Click "Add content" to pick from all templates.
            </p>
          ) : (
            <div className="space-y-2.5">
              {section.items.map((item, iIdx) => {
                const label = item.title.trim() || `item ${iIdx + 1}`;
                const isExpanded = expandedItemId === item.id;
                const isVisible = item.enabled !== false;

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3 transition-colors ${
                      isVisible
                        ? 'border-[rgba(216,198,152,0.85)] bg-white/90'
                        : 'border-dashed border-[rgba(216,198,152,0.75)] bg-[#FFF8E0]/45 opacity-80'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-[var(--ink-primary)] truncate">
                          {label}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
                          <span className="px-2 py-0.5 rounded-full bg-[#FFF8E0] border border-[rgba(216,198,152,0.75)]">
                            {item.contentType}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[rgba(214,238,252,0.55)] border border-[rgba(182,214,232,0.75)]">
                            {item.displayMode}
                          </span>
                          {!isVisible && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              Hidden
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Toggle visibility for ${label}`}
                          aria-pressed={isVisible}
                          onClick={() => {
                            const nextSections = config.sections.map((sec, secIdx) => {
                              if (secIdx !== sIdx) return sec;
                              return {
                                ...sec,
                                items: sec.items.map((entry, itemIdx) =>
                                  itemIdx === iIdx ? { ...entry, enabled: !isVisible } : entry,
                                ),
                              };
                            });
                            updateSections(nextSections);
                          }}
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
                          disabled={iIdx === 0}
                          onClick={() => {
                            const nextSections = config.sections.map((sec, secIdx) =>
                              secIdx === sIdx
                                ? { ...sec, items: moveArrayItem(sec.items, iIdx, iIdx - 1) }
                                : sec,
                            );
                            updateSections(nextSections);
                          }}
                          className="w-7 h-7 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.8)] text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          aria-label={`Move ${label} down`}
                          disabled={iIdx === section.items.length - 1}
                          onClick={() => {
                            const nextSections = config.sections.map((sec, secIdx) =>
                              secIdx === sIdx
                                ? { ...sec, items: moveArrayItem(sec.items, iIdx, iIdx + 1) }
                                : sec,
                            );
                            updateSections(nextSections);
                          }}
                          className="w-7 h-7 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.8)] text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          aria-label={`Duplicate ${label}`}
                          onClick={() => {
                            const copy = cloneLinkItem(item);
                            const nextSections = config.sections.map((sec, secIdx) => {
                              if (secIdx !== sIdx) return sec;
                              const nextItems = [...sec.items];
                              nextItems.splice(iIdx + 1, 0, copy);
                              return { ...sec, items: nextItems };
                            });
                            updateSections(nextSections);
                          }}
                          className="w-7 h-7 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.8)] text-[var(--ink-primary)] hover:bg-[#FFF8E0] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          aria-label={`Delete ${label}`}
                          onClick={() => {
                            const nextSections = config.sections.map((sec, secIdx) =>
                              secIdx === sIdx
                                ? { ...sec, items: sec.items.filter((_, idx) => idx !== iIdx) }
                                : sec,
                            );
                            if (expandedItemId === item.id) {
                              setExpandedItemId(null);
                            }
                            updateSections(nextSections);
                          }}
                          className="w-7 h-7 rounded-full flex items-center justify-center border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          aria-label={`Edit ${label}`}
                          aria-expanded={isExpanded}
                          onClick={() => setExpandedItemId(isExpanded ? null : item.id)}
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
                        onChange={(updatedItem) => {
                          const nextSections = config.sections.map((sec, secIdx) => {
                            if (secIdx !== sIdx) return sec;
                            return {
                              ...sec,
                              items: sec.items.map((entry, idx) =>
                                idx === iIdx ? updatedItem : entry,
                              ),
                            };
                          });
                          updateSections(nextSections);
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

function ProfileHeaderTab({
  config,
  onChangeConfig,
}: {
  config: ProfileConfig;
  onChangeConfig: (next: ProfileConfig) => void;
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

  const updateProfile = (patch: Partial<ProfileConfig['profile']>) => {
    onChangeConfig({
      ...config,
      profile: {
        ...config.profile,
        ...patch,
      },
    });
  };

  const updateSocials = (nextSocials: SocialLink[]) => {
    onChangeConfig({ ...config, socials: nextSocials });
  };

  const updateFollowers = (nextFollowers: FollowerAccount[]) => {
    onChangeConfig({ ...config, followers: nextFollowers });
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
              placeholder="Optional · Aurora wave fallback if empty"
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
  const isMountedRef = useRef(true);
  const latestConfigRef = useRef(config);
  latestConfigRef.current = config;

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

  return (
    <div className="space-y-5">
      <div className="rounded-[24px] border border-[rgba(216,198,152,0.9)] bg-[#FFFDF7]/95 p-4 space-y-3.5">
        <h3 className="text-[13px] font-semibold text-[var(--ink-primary)]">
          Buttercream Aurora Atmosphere
        </h3>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-[var(--ink-primary)]">Default snowfall</p>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Show drifting Alolan frost motes for visitors by default
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="Default snowfall"
            aria-checked={config.theme.snowEnabled}
            onClick={() =>
              onChangeConfig({
                ...config,
                theme: {
                  ...config.theme,
                  snowEnabled: !config.theme.snowEnabled,
                },
              })
            }
            className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer ${
              config.theme.snowEnabled
                ? 'bg-[rgba(214,238,252,0.85)] border-[rgba(140,188,216,0.9)] text-[#244256]'
                : 'bg-[rgba(246,229,175,0.45)] border-[rgba(216,198,152,0.85)] text-[var(--ink-secondary)]'
            }`}
          >
            {config.theme.snowEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div>
          <label htmlFor={intensityId} className={LABEL_CLASS}>Snow intensity</label>
          <select
            id={intensityId}
            value={config.theme.snowIntensity ?? 'subtle'}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                theme: {
                  ...config.theme,
                  snowIntensity: e.target.value as 'subtle' | 'gentle' | 'off',
                },
              })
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
                ? 'bg-[rgba(214,238,252,0.85)] border-[rgba(140,188,216,0.9)] text-[#244256]'
                : 'bg-[rgba(246,229,175,0.45)] border-[rgba(216,198,152,0.85)] text-[var(--ink-secondary)]'
            }`}
          >
            {config.theme.showQrWidget !== false ? 'Shown' : 'Hidden'}
          </button>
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
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold border border-[rgba(182,214,232,0.9)] bg-[rgba(214,238,252,0.5)] hover:bg-[rgba(214,238,252,0.8)] text-[#244256] transition-colors cursor-pointer"
        >
          <Lock className="w-4 h-4" aria-hidden="true" />
          <span>Lock Studio</span>
        </button>
      </div>
    </div>
  );
}

/**
 * Hidden password-gated Buttercream Aurora Studio drawer for live editing of all 5 header styles,
 * all 7 display modes, unlimited content blocks, theme/PBKDF2 password rotation, and JSON export/import.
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
              <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--crest-bg)] border border-[rgba(182,214,232,0.85)] text-[#4A6B82] shrink-0">
                <AlolanCrestIcon className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h2 id={titleId} className="text-[16px] font-semibold truncate">
                  Alolan Studio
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
              <ProfileHeaderTab config={config} onChangeConfig={onChangeConfig} />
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
