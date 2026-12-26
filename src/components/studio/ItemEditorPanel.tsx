import { useEffect, useRef, useState } from 'react';
import { CheckCircle, Image, Sparkle, UploadSimple, WarningCircle, X } from '@phosphor-icons/react';
import { detectSmartEmbed } from '../../../shared/contentUtils';
import { CHALK_MOTIFS } from '../../../shared/motifs';
import { getScheduleState } from '../../../shared/schedule';
import type {
  ActionType,
  AudienceScope,
  ContentType,
  DisplayMode,
  HighlightStyle,
  LinkItem,
  StatusEffect,
  VisualMode,
} from '../../../shared/schema';
import { uploadStudioMedia, type VaultDocumentMeta } from '../../lib/studioApiClient';
import { ModalShell } from '../common/ModalShell';
import { ItemMetaFields } from './ItemMetaFields';

const DISPLAY_MODES: ReadonlyArray<{ id: DisplayMode; label: string }> = [
  { id: 'classic', label: 'Classic' },
  { id: 'featured', label: 'Featured' },
  { id: 'cards', label: 'Cards' },
  { id: 'grid', label: 'Grid' },
  { id: 'carousel', label: 'Carousel' },
  { id: 'profile', label: 'Profile' },
  { id: 'single', label: 'Single' },
];
const VISUAL_MODES: ReadonlyArray<{ id: VisualMode; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'motif', label: 'Motif' },
  { id: 'icon', label: 'Icon' },
  { id: 'image', label: 'Image' },
];
const CONTENT_TYPES: readonly ContentType[] = ['social', 'link', 'media', 'file', 'commerce', 'contact', 'event', 'text', 'divider'];
const ACTION_TYPES: readonly ActionType[] = ['link', 'embed', 'download', 'vault', 'vcard', 'event', 'none'];
const INPUT_CLASS =
  'min-h-11 w-full px-3 py-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-sm';
const BTN_CLASS =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold cursor-pointer';
const LABEL_CLASS = 'text-xs font-semibold text-[var(--chalk-dust)]';

const opt = (val: string) => (val.trim().length > 0 ? val : undefined);
const pad2 = (n: number) => String(n).padStart(2, '0');
function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function fromDatetimeLocalValue(value: string): string | undefined {
  if (!value.trim()) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export interface ItemEditorPanelProps {
  item: LinkItem | null;
  isOpen: boolean;
  onClose: () => void;
  onChange: (updater: (prev: LinkItem) => LinkItem) => void;
  statusEffects: readonly StatusEffect[];
  vaultDocs: readonly VaultDocumentMeta[];
}

export function ItemEditorPanel({
  item,
  isOpen,
  onClose,
  onChange,
  statusEffects,
  vaultDocs,
}: ItemEditorPanelProps) {
  const [embedFeedback, setEmbedFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isUploadingThumb, setIsUploadingThumb] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const activeItemIdRef = useRef<string | null>(isOpen && item ? item.id : null);
  const uploadSeqRef = useRef(0);
  activeItemIdRef.current = isOpen && item ? item.id : null;

  useEffect(() => {
    uploadSeqRef.current += 1;
    setEmbedFeedback(null);
    setUploadError(null);
    setIsUploadingThumb(false);
    return () => {
      uploadSeqRef.current += 1;
      activeItemIdRef.current = null;
    };
  }, [isOpen, item?.id]);

  if (!item) return null;

  const scheduleState = getScheduleState(item);
  const handleSmartEmbed = () => {
    const result = detectSmartEmbed(item.url ?? '');
    if (!result) {
      setEmbedFeedback({ ok: false, text: 'Enter a valid http(s) URL before converting to an embed.' });
      return;
    }
    onChange((prev) => ({
      ...prev,
      contentType: 'media',
      actionType: 'embed',
      embedUrl: result.embedUrl,
      embedProvider: result.provider,
    }));
    setEmbedFeedback({ ok: true, text: `Converted to ${result.providerLabel} inline embed.` });
  };

  const handleThumbUpload = async (file: File | undefined) => {
    if (!file) return;
    const seq = ++uploadSeqRef.current;
    const startedItemId = item.id;
    setUploadError(null);
    setIsUploadingThumb(true);
    try {
      const result = await uploadStudioMedia('thumbnail', file);
      if (uploadSeqRef.current !== seq || activeItemIdRef.current !== startedItemId) return;
      onChange((prev) => ({
        ...prev,
        thumbnailUrl: result.url,
        visualMode: prev.visualMode === 'auto' || prev.visualMode === 'motif' ? 'image' : prev.visualMode,
      }));
    } catch (error: unknown) {
      if (uploadSeqRef.current !== seq || activeItemIdRef.current !== startedItemId) return;
      setUploadError(error instanceof Error ? error.message : 'Thumbnail upload failed');
    } finally {
      if (uploadSeqRef.current === seq && activeItemIdRef.current === startedItemId) setIsUploadingThumb(false);
    }
  };

  const toggleStatusEffect = (effectId: string) => {
    onChange((prev) => {
      if (prev.statusEffectIds.includes(effectId)) {
        return { ...prev, statusEffectIds: prev.statusEffectIds.filter((id) => id !== effectId) };
      }
      return prev.statusEffectIds.length >= 6
        ? prev
        : { ...prev, statusEffectIds: [...prev.statusEffectIds, effectId] };
    });
  };

  return (
    <ModalShell isOpen={isOpen} onClose={onClose} title={`Edit: ${item.title}`} maxWidthClass="max-w-2xl" closeLabel="Close editor">
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="item-edit-title" className={LABEL_CLASS}>Title</label>
            <input id="item-edit-title" type="text" value={item.title} onChange={(e) => onChange((prev) => ({ ...prev, title: e.target.value }))} className={INPUT_CLASS} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="item-edit-subtitle" className={LABEL_CLASS}>Subtitle</label>
            <input id="item-edit-subtitle" type="text" value={item.subtitle ?? ''} onChange={(e) => onChange((prev) => ({ ...prev, subtitle: opt(e.target.value) }))} className={INPUT_CLASS} />
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label htmlFor="item-edit-url" className={LABEL_CLASS}>URL</label>
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <input id="item-edit-url" type="url" value={item.url ?? ''} onChange={(e) => onChange((prev) => ({ ...prev, url: opt(e.target.value) }))} className={INPUT_CLASS} />
              <button type="button" onClick={handleSmartEmbed} className={`${BTN_CLASS} shrink-0 border-[var(--mc-diamond)] text-[var(--mc-diamond)]`}>
                <Sparkle className="w-4 h-4 shrink-0" aria-hidden={true} />
                <span>Convert to Smart Embed</span>
              </button>
            </div>
            {embedFeedback && (
              <p role="status" className={`m-0 text-xs flex items-center gap-1 ${embedFeedback.ok ? 'text-[var(--mc-emerald)]' : 'text-[var(--mc-redstone)]'}`}>
                {embedFeedback.ok ? <CheckCircle className="w-4 h-4 shrink-0" aria-hidden={true} /> : <WarningCircle className="w-4 h-4 shrink-0" aria-hidden={true} />}
                <span>{embedFeedback.text}</span>
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="item-edit-cta" className={LABEL_CLASS}>CTA Label</label>
            <input id="item-edit-cta" type="text" value={item.ctaLabel ?? ''} onChange={(e) => onChange((prev) => ({ ...prev, ctaLabel: opt(e.target.value) }))} className={INPUT_CLASS} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="item-edit-badge" className={LABEL_CLASS}>Badge</label>
            <input id="item-edit-badge" type="text" value={item.badge ?? ''} onChange={(e) => onChange((prev) => ({ ...prev, badge: opt(e.target.value) }))} className={INPUT_CLASS} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="item-edit-platform" className={LABEL_CLASS}>Platform Badge</label>
            <input id="item-edit-platform" type="text" value={item.platformBadge ?? ''} onChange={(e) => onChange((prev) => ({ ...prev, platformBadge: opt(e.target.value) }))} className={INPUT_CLASS} />
          </div>
          <div className="flex flex-col gap-1">
            <span className={LABEL_CLASS}>Visibility</span>
            <button type="button" aria-pressed={item.enabled} onClick={() => onChange((prev) => ({ ...prev, enabled: !prev.enabled }))} className={`${BTN_CLASS} ${item.enabled ? 'border-[var(--mc-emerald)] text-[var(--mc-emerald)]' : 'border-[var(--chalk-border)] text-[var(--chalk-dust)]'}`}>
              <span>{item.enabled ? 'Enabled (Visible)' : 'Disabled (Hidden)'}</span>
            </button>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="item-edit-audience" className={LABEL_CLASS}>Audience</label>
            <select id="item-edit-audience" value={item.audience} onChange={(e) => onChange((prev) => ({ ...prev, audience: e.target.value as AudienceScope }))} className={INPUT_CLASS}>
              <option value="both">Both (/ &amp; /work)</option>
              <option value="personal">Personal (/)</option>
              <option value="work">Work (/work)</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="item-edit-highlight" className={LABEL_CLASS}>Highlight</label>
            <select id="item-edit-highlight" value={item.highlight} onChange={(e) => onChange((prev) => ({ ...prev, highlight: e.target.value as HighlightStyle }))} className={INPUT_CLASS}>
              <option value="none">None</option>
              <option value="torch-glow">Torch Glow</option>
              <option value="enchant-border">Enchant Border</option>
              <option value="redstone-dot">Redstone Dot</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="item-edit-content-type" className={LABEL_CLASS}>Content Type</label>
            <select id="item-edit-content-type" value={item.contentType} onChange={(e) => onChange((prev) => ({ ...prev, contentType: e.target.value as ContentType }))} className={INPUT_CLASS}>
              {CONTENT_TYPES.map((ct) => <option key={ct} value={ct}>{ct}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="item-edit-action-type" className={LABEL_CLASS}>Action Type</label>
            <select id="item-edit-action-type" value={item.actionType} onChange={(e) => onChange((prev) => ({ ...prev, actionType: e.target.value as ActionType }))} className={INPUT_CLASS}>
              {ACTION_TYPES.map((at) => <option key={at} value={at}>{at}</option>)}
            </select>
          </div>
        </div>

        <section className="flex flex-col gap-2">
          <h3 className="m-0 text-xs font-semibold uppercase tracking-wide text-[var(--chalk-dust)]">Display Mode</h3>
          <div role="group" aria-label="Display mode" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {DISPLAY_MODES.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={item.displayMode === id} onClick={() => onChange((prev) => ({ ...prev, displayMode: id }))} className={`min-h-11 px-3 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer ${item.displayMode === id ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)]' : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)] hover:border-[var(--chalk-border)]'}`}>
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 text-xs font-semibold uppercase tracking-wide text-[var(--chalk-dust)]">Chalk-Voxel Motif &amp; Visual</h3>
            <div role="group" aria-label="Visual mode" className="flex flex-wrap gap-1.5">
              {VISUAL_MODES.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={item.visualMode === id} onClick={() => onChange((prev) => ({ ...prev, visualMode: id }))} className={`min-h-11 min-w-11 px-2.5 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer ${item.visualMode === id ? 'bg-[var(--mc-portal)] text-[var(--chalk-on-accent)] border-[var(--mc-portal)]' : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)]'}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div role="group" aria-label="Chalk motif picker" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CHALK_MOTIFS.map((motif) => (
              <button key={motif.id} type="button" aria-pressed={item.motifId === motif.id} onClick={() => onChange((prev) => ({ ...prev, motifId: motif.id, visualMode: 'motif' }))} className={`min-h-11 px-2.5 py-1.5 flex items-center gap-2 rounded-[var(--radius-voxel)] border-[1.5px] text-left text-xs font-semibold cursor-pointer ${item.motifId === motif.id ? 'bg-[var(--chalk-tile-active)] text-[var(--mc-torch)] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)]' : 'bg-[var(--chalk-card)] text-[var(--chalk-dust)] border-[var(--chalk-line)] hover:border-[var(--chalk-border)]'}`}>
                <img src={motif.assetPath} alt="" className="w-7 h-7 object-contain shrink-0" />
                <span className="truncate">{motif.label}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <label htmlFor="item-thumb-upload" className={BTN_CLASS}>
              <UploadSimple className="w-4 h-4 shrink-0" aria-hidden={true} />
              <span>{isUploadingThumb ? 'Uploading thumbnail…' : 'Upload Thumbnail'}</span>
              <input id="item-thumb-upload" type="file" accept="image/webp,image/png,image/jpeg,image/gif" className="sr-only" onChange={(e) => { void handleThumbUpload(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            {item.thumbnailUrl ? (
              <div className="flex items-center gap-2">
                <img src={item.thumbnailUrl} alt="" className="w-9 h-9 rounded-[var(--radius-voxel)] object-cover border border-[var(--chalk-line)]" />
                <span className="mc-mono text-xs text-[var(--chalk-faint)] max-w-[180px] truncate">{item.thumbnailUrl}</span>
                <button type="button" aria-label="Clear thumbnail" onClick={() => onChange((prev) => ({ ...prev, thumbnailUrl: undefined }))} className={BTN_CLASS}>
                  <X className="w-4 h-4 shrink-0" aria-hidden={true} />
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs text-[var(--chalk-faint)]">
                <Image className="w-4 h-4 shrink-0" aria-hidden={true} />
                <span>WebP, PNG, JPEG, or GIF</span>
              </span>
            )}
          </div>
          {uploadError && <p role="alert" className="m-0 text-xs text-[var(--mc-redstone)]">{uploadError}</p>}
        </section>

        <section className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 text-xs font-semibold uppercase tracking-wide text-[var(--chalk-dust)]">Link Scheduling</h3>
            {scheduleState === 'scheduled' && <span className="mc-mono text-xs px-2 py-0.5 rounded-[var(--radius-voxel)] border border-[var(--mc-diamond)] text-[var(--mc-diamond)]">Scheduled</span>}
            {scheduleState === 'expired' && <span className="mc-mono text-xs px-2 py-0.5 rounded-[var(--radius-voxel)] border border-[var(--mc-torch)] text-[var(--mc-torch)]">Expired</span>}
            {scheduleState === 'hidden' && <span className="mc-mono text-xs px-2 py-0.5 rounded-[var(--radius-voxel)] border border-[var(--chalk-border)] text-[var(--chalk-dust)]">Hidden</span>}
          </div>
          {scheduleState === 'invalid' && (
            <div role="alert" className="p-2.5 rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--mc-redstone)] bg-[var(--chalk-board)] text-xs text-[var(--mc-redstone)] flex items-center gap-2">
              <WarningCircle className="w-4 h-4 shrink-0" aria-hidden={true} />
              <span>Invalid window: expireAt must be after publishAt.</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="item-edit-publish-at" className={LABEL_CLASS}>Publish At</label>
              <div className="flex gap-1.5">
                <input id="item-edit-publish-at" type="datetime-local" value={toDatetimeLocalValue(item.publishAt)} onChange={(e) => onChange((prev) => ({ ...prev, publishAt: fromDatetimeLocalValue(e.target.value) }))} className={INPUT_CLASS} />
                <button type="button" aria-label="Clear publish date" onClick={() => onChange((prev) => ({ ...prev, publishAt: undefined }))} className={BTN_CLASS}>
                  <X className="w-4 h-4 shrink-0" aria-hidden={true} />
                </button>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="item-edit-expire-at" className={LABEL_CLASS}>Expire At</label>
              <div className="flex gap-1.5">
                <input id="item-edit-expire-at" type="datetime-local" value={toDatetimeLocalValue(item.expireAt)} onChange={(e) => onChange((prev) => ({ ...prev, expireAt: fromDatetimeLocalValue(e.target.value) }))} className={INPUT_CLASS} />
                <button type="button" aria-label="Clear expire date" onClick={() => onChange((prev) => ({ ...prev, expireAt: undefined }))} className={BTN_CLASS}>
                  <X className="w-4 h-4 shrink-0" aria-hidden={true} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {statusEffects.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="m-0 text-xs font-semibold uppercase tracking-wide text-[var(--chalk-dust)]">Status Effects (max 6)</h3>
            <div role="group" aria-label="Status effects" className="flex flex-wrap gap-1.5">
              {statusEffects.map((effect) => (
                <button key={effect.id} type="button" aria-pressed={item.statusEffectIds.includes(effect.id)} onClick={() => toggleStatusEffect(effect.id)} className={`min-h-11 min-w-11 px-3 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer ${item.statusEffectIds.includes(effect.id) ? 'bg-[var(--chalk-tile-active)] text-[var(--chalk-white)] border-[var(--mc-emerald)]' : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)]'}`}>
                  {effect.label}
                </button>
              ))}
            </div>
          </section>
        )}

        <ItemMetaFields item={item} vaultDocs={vaultDocs} onChange={onChange} />
      </div>
    </ModalShell>
  );
}
