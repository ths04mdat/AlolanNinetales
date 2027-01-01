import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash, UploadSimple } from '@phosphor-icons/react';
import { SUPPORTED_LOCALES, type Locale } from '../../../shared/i18n';
import { CHALK_MOTIFS, type ChalkMotifId } from '../../../shared/motifs';
import type { AudienceScope, HeaderShape, HeaderStyle, SiteConfig, SocialLink, StatusEffect } from '../../../shared/schema';
import { uploadStudioMedia } from '../../lib/studioApiClient';
import { SoundscapeStudioSection } from './SoundscapeStudioSection';

export interface AppearanceTabProps {
  config: SiteConfig;
  onChangeConfig: (nextOrUpdater: SiteConfig | ((prev: SiteConfig) => SiteConfig)) => void;
}

const HEADER_STYLES: ReadonlyArray<{ id: HeaderStyle; label: string }> = [
  { id: 'classic', label: 'Classic' },
  { id: 'hero', label: 'Hero' },
  { id: 'banner', label: 'Banner' },
  { id: 'cutout', label: 'Cutout' },
  { id: 'shape', label: 'Shape' },
];
const HEADER_SHAPES: ReadonlyArray<{ id: HeaderShape; label: string; shapeClass: string }> = [
  { id: 'voxel-oct', label: 'Voxel Oct', shapeClass: 'mc-shape-voxel-oct' },
  { id: 'portal-arch', label: 'Portal Arch', shapeClass: 'mc-shape-portal-arch' },
  { id: 'shield', label: 'Shield', shapeClass: 'mc-shape-shield' },
  { id: 'diamond', label: 'Diamond', shapeClass: 'mc-shape-diamond' },
  { id: 'squircle', label: 'Squircle', shapeClass: 'mc-shape-squircle' },
  { id: 'lobe', label: 'Lobe', shapeClass: 'mc-shape-lobe' },
];
const TOKEN_VARS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '--mc-torch', label: 'Torch Gold' },
  { value: '--mc-diamond', label: 'Diamond Cyan' },
  { value: '--mc-grass', label: 'Grass Green' },
  { value: '--mc-emerald', label: 'Emerald Mint' },
  { value: '--mc-redstone', label: 'Redstone Rose' },
  { value: '--mc-portal', label: 'Portal Violet' },
];
const FIELD =
  'min-h-11 w-full px-3 py-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-sm';
const BTN =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const FILE_LABEL =
  `${BTN} focus-within:border-[var(--mc-torch)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--mc-torch)]`;
const LABEL = 'text-xs font-semibold text-[var(--chalk-dust)]';
const H3 = 'm-0 mc-display text-xl text-[var(--chalk-white)]';
const SECTION = 'flex flex-col gap-3 pb-5 border-b border-[var(--chalk-line)]';
const opt = (v: string) => (v.trim().length > 0 ? v : undefined);
const makeId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const pickCls = (active: boolean) =>
  `min-h-11 min-w-11 p-2.5 flex flex-col items-center justify-center gap-2 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer ${
    active
      ? 'bg-[var(--chalk-tile-active)] text-[var(--mc-torch)] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)]'
      : 'bg-[var(--chalk-card)] text-[var(--chalk-dust)] border-[var(--chalk-line)] hover:border-[var(--chalk-border)]'
  }`;
const toggleCls = (active: boolean) =>
  `min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed ${
    active
      ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)]'
      : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)] hover:border-[var(--chalk-border)]'
  }`;

function HeaderGlyph({ id }: { id: HeaderStyle }) {
  if (id === 'banner') return <span className="w-12 h-7 flex flex-col items-center"><span className="w-full h-4 bg-[var(--chalk-tile)] border border-[var(--chalk-border)]" /><span className="w-4 h-4 -mt-2 bg-[var(--mc-torch)] border border-[var(--chalk-board)]" /></span>;
  if (id === 'hero') return <span className="w-12 h-7 p-1 flex flex-col items-center justify-center gap-0.5 border border-[var(--chalk-border)] bg-[var(--chalk-board)]"><span className="w-3.5 h-3.5 bg-[var(--mc-diamond)]" /><span className="w-7 h-1 bg-[var(--chalk-dust)]" /></span>;
  if (id === 'cutout') return <span className="w-12 h-7 p-1 flex items-center gap-1 border border-[var(--chalk-border)] bg-[var(--chalk-board)]"><span className="w-4 h-4 shrink-0 bg-[var(--mc-emerald)]" /><span className="flex flex-col gap-1 flex-1"><span className="h-1 bg-[var(--chalk-dust)]" /><span className="h-1 w-3/4 bg-[var(--chalk-faint)]" /></span></span>;
  if (id === 'shape') return <span className="w-12 h-7 flex items-center justify-center relative"><span className="w-5 h-5 border border-[var(--mc-portal)] bg-[var(--chalk-tile)] rotate-45" /></span>;
  return <span className="w-12 h-7 flex flex-col items-center justify-center gap-1"><span className="w-4 h-4 bg-[var(--mc-torch)]" /><span className="w-8 h-1 bg-[var(--chalk-dust)]" /></span>;
}

export function AppearanceTab({ config, onChangeConfig }: AppearanceTabProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const seqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; seqRef.current += 1; };
  }, []);

  const patchProfile = (patch: Partial<SiteConfig['profile']>) =>
    onChangeConfig((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
  const patchTheme = (patch: Partial<SiteConfig['theme']>) =>
    onChangeConfig((prev) => ({ ...prev, theme: { ...prev.theme, ...patch } }));

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return;
    const seq = ++seqRef.current;
    setUploadError(null);
    setIsUploading(true);
    try {
      const result = await uploadStudioMedia('thumbnail', file);
      if (!mountedRef.current || seq !== seqRef.current) return;
      patchProfile({ avatarUrl: result.url });
    } catch (error: unknown) {
      if (!mountedRef.current || seq !== seqRef.current) return;
      setUploadError(error instanceof Error ? error.message : 'Avatar upload failed');
    } finally {
      if (mountedRef.current && seq === seqRef.current) setIsUploading(false);
    }
  };

  const patchSocial = (id: string, patch: Partial<SocialLink>) =>
    onChangeConfig((prev) => ({ ...prev, socials: prev.socials.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  const moveSocial = (index: number, delta: -1 | 1) =>
    onChangeConfig((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.socials.length) return prev;
      const next = [...prev.socials];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, socials: next };
    });
  const addSocial = () =>
    onChangeConfig((prev) =>
      prev.socials.length >= 9
        ? prev
        : {
            ...prev,
            socials: [...prev.socials, { id: makeId('social'), platform: 'link', url: 'https://ths04.id.vn', label: 'New Slot', audience: 'both' }],
          },
    );

  const patchEffect = (id: string, patch: Partial<StatusEffect>) =>
    onChangeConfig((prev) => ({ ...prev, statusEffects: prev.statusEffects.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));
  const addEffect = () =>
    onChangeConfig((prev) =>
      prev.statusEffects.length >= 8
        ? prev
        : {
            ...prev,
            statusEffects: [...prev.statusEffects, { id: makeId('effect'), label: 'New Effect', shortLabel: 'Effect', motifId: 'torch-lantern', tokenVar: '--mc-torch' }],
          },
    );

  const toggleLocale = (locale: Locale) => {
    if (locale === 'en') return;
    onChangeConfig((prev) => {
      const has = prev.enabledLocales.includes(locale);
      const nextEnabled = has
        ? prev.enabledLocales.filter((l) => l !== locale)
        : [...prev.enabledLocales, locale];
      const normalized = nextEnabled.includes('en') ? nextEnabled : (['en', ...nextEnabled] as Locale[]);
      const nextDefault = normalized.includes(prev.defaultLocale) ? prev.defaultLocale : 'en';
      return { ...prev, enabledLocales: normalized, defaultLocale: nextDefault };
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <section className={SECTION}>
        <h3 className={H3}>Identity &amp; Avatar</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1"><label htmlFor="app-display-name" className={LABEL}>Display Name</label><input id="app-display-name" type="text" value={config.profile.displayName} onChange={(e) => patchProfile({ displayName: e.target.value })} className={FIELD} /></div>
          <div className="flex flex-col gap-1"><label htmlFor="app-handle" className={LABEL}>Handle</label><input id="app-handle" type="text" value={config.profile.handle} onChange={(e) => patchProfile({ handle: e.target.value })} className={FIELD} /></div>
          <div className="flex flex-col gap-1"><label htmlFor="app-location" className={LABEL}>Location</label><input id="app-location" type="text" value={config.profile.location ?? ''} onChange={(e) => patchProfile({ location: opt(e.target.value) })} className={FIELD} /></div>
          <div className="flex flex-col gap-1"><label htmlFor="app-page-title" className={LABEL}>Page Title</label><input id="app-page-title" type="text" value={config.profile.pageTitle} onChange={(e) => patchProfile({ pageTitle: e.target.value })} className={FIELD} /></div>
          <div className="flex flex-col gap-1 sm:col-span-2"><label htmlFor="app-bio" className={LABEL}>Bio (EN)</label><textarea id="app-bio" rows={2} value={config.profile.bio} onChange={(e) => patchProfile({ bio: e.target.value })} className={FIELD} /></div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <img src={config.profile.avatarUrl} alt="" className="w-12 h-12 shrink-0 object-cover rounded-[var(--radius-voxel)] border border-[var(--chalk-border)] bg-[var(--chalk-board)]" />
          <div className="flex-1 min-w-[180px] flex flex-col gap-1">
            <label htmlFor="app-avatar-url" className={LABEL}>Avatar URL</label>
            <input id="app-avatar-url" type="text" value={config.profile.avatarUrl} onChange={(e) => patchProfile({ avatarUrl: e.target.value })} className={FIELD} />
          </div>
          <label htmlFor="app-avatar-upload" className={`${FILE_LABEL} self-end`}>
            <UploadSimple className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>{isUploading ? 'Uploading…' : 'Upload Avatar'}</span>
            <input id="app-avatar-upload" type="file" accept="image/webp,image/png,image/jpeg,image/gif" className="sr-only" onChange={(e) => { void handleAvatarUpload(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </div>
        {uploadError && <p role="alert" className="m-0 text-xs text-[var(--mc-redstone)]">{uploadError}</p>}
      </section>

      <section className={SECTION}>
        <h3 className={H3}>Header Style</h3>
        <div role="group" aria-label="Header style" className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {HEADER_STYLES.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={config.profile.headerStyle === id} onClick={() => patchProfile({ headerStyle: id })} className={pickCls(config.profile.headerStyle === id)}>
              <HeaderGlyph id={id} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={SECTION}>
        <h3 className={H3}>Chalk-Voxel Avatar Shape</h3>
        <div role="group" aria-label="Avatar shape" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {HEADER_SHAPES.map(({ id, label, shapeClass }) => (
            <button key={id} type="button" aria-pressed={config.profile.headerShape === id} onClick={() => patchProfile({ headerShape: id })} className={pickCls(config.profile.headerShape === id)}>
              <span aria-hidden={true} className={`w-9 h-9 bg-[var(--chalk-border)] p-[2px] inline-flex items-center justify-center ${shapeClass}`}>
                <span className={`w-full h-full bg-[var(--chalk-tile)] ${shapeClass}`} />
              </span>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={SECTION}>
        <h3 className={H3}>Theme &amp; Atmosphere</h3>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={config.profile.dioramaEnabled} onClick={() => patchProfile({ dioramaEnabled: !config.profile.dioramaEnabled })} className={toggleCls(config.profile.dioramaEnabled)}>Diorama Header: {config.profile.dioramaEnabled ? 'On' : 'Off'}</button>
          <button type="button" aria-pressed={config.theme.showPortalSwitch} onClick={() => patchTheme({ showPortalSwitch: !config.theme.showPortalSwitch })} className={toggleCls(config.theme.showPortalSwitch)}>Portal Switch: {config.theme.showPortalSwitch ? 'On' : 'Off'}</button>
          <button type="button" aria-pressed={config.theme.torchWarmthEnabled} onClick={() => patchTheme({ torchWarmthEnabled: !config.theme.torchWarmthEnabled })} className={toggleCls(config.theme.torchWarmthEnabled)}>Torch Warmth: {config.theme.torchWarmthEnabled ? 'On' : 'Off'}</button>
          <button type="button" aria-pressed={config.theme.soundDefaultOn} onClick={() => patchTheme({ soundDefaultOn: !config.theme.soundDefaultOn })} className={toggleCls(config.theme.soundDefaultOn)}>Sound Default: {config.theme.soundDefaultOn ? 'On' : 'Off'}</button>
        </div>
        <div className="flex flex-col gap-1.5 max-w-sm">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="app-chalk-dust" className={LABEL}>Chalk Dust Opacity (max 0.045)</label>
            <span className="mc-mono mc-tabular text-xs text-[var(--mc-torch)]">{config.theme.chalkDustOpacity.toFixed(3)}</span>
          </div>
          <input id="app-chalk-dust" type="range" min={0} max={0.045} step={0.005} value={Math.min(0.045, config.theme.chalkDustOpacity)} onChange={(e) => patchTheme({ chalkDustOpacity: Math.min(0.045, Number(e.target.value)) })} className="min-h-11 w-full accent-[var(--mc-torch)] cursor-pointer" />
        </div>
      </section>

      <SoundscapeStudioSection config={config} onChangeConfig={onChangeConfig} />

      <section className={SECTION}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={H3}>Hotbar Socials ({config.socials.length}/9)</h3>
          <button type="button" disabled={config.socials.length >= 9} onClick={addSocial} className={BTN}>
            <Plus className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>Add Hotbar Slot</span>
          </button>
        </div>
        <div className="flex flex-col gap-2.5">
          {config.socials.map((slot, idx) => (
            <div key={slot.id} className="p-2.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)] flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="mc-mono text-xs text-[var(--mc-torch)]">Slot {idx + 1}</span>
                <div className="flex items-center gap-1">
                  <button type="button" aria-label={`Move hotbar slot ${idx + 1} up`} disabled={idx === 0} onClick={() => moveSocial(idx, -1)} className={BTN}><ArrowUp className="w-4 h-4" aria-hidden={true} /></button>
                  <button type="button" aria-label={`Move hotbar slot ${idx + 1} down`} disabled={idx === config.socials.length - 1} onClick={() => moveSocial(idx, 1)} className={BTN}><ArrowDown className="w-4 h-4" aria-hidden={true} /></button>
                  <button type="button" aria-label={`Remove hotbar slot ${idx + 1}`} onClick={() => onChangeConfig((prev) => ({ ...prev, socials: prev.socials.filter((s) => s.id !== slot.id) }))} className={BTN}><Trash className="w-4 h-4 text-[var(--mc-redstone)]" aria-hidden={true} /></button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input type="text" aria-label={`Hotbar label ${idx + 1}`} placeholder="Label" value={slot.label} onChange={(e) => patchSocial(slot.id, { label: e.target.value })} className={FIELD} />
                <input type="text" aria-label={`Hotbar platform ${idx + 1}`} placeholder="Platform" value={slot.platform} onChange={(e) => patchSocial(slot.id, { platform: e.target.value })} className={FIELD} />
                <input type="url" aria-label={`Hotbar URL ${idx + 1}`} placeholder="https://..." value={slot.url} onChange={(e) => patchSocial(slot.id, { url: e.target.value })} className={FIELD} />
                <select aria-label={`Hotbar audience ${idx + 1}`} value={slot.audience} onChange={(e) => patchSocial(slot.id, { audience: e.target.value as AudienceScope })} className={FIELD}>
                  <option value="both">Both</option><option value="personal">Personal</option><option value="work">Work</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={SECTION}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={H3}>Status Effects ({config.statusEffects.length}/8)</h3>
          <button type="button" disabled={config.statusEffects.length >= 8} onClick={addEffect} className={BTN}>
            <Plus className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>Add Status Effect</span>
          </button>
        </div>
        <div className="flex flex-col gap-2.5">
          {config.statusEffects.map((effect, idx) => (
            <div key={effect.id} className="p-2.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)] flex flex-col gap-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input type="text" aria-label={`Effect label ${idx + 1}`} placeholder="Label" value={effect.label} onChange={(e) => patchEffect(effect.id, { label: e.target.value })} className={FIELD} />
                <input type="text" aria-label={`Effect short label ${idx + 1}`} placeholder="Short label" value={effect.shortLabel ?? ''} onChange={(e) => patchEffect(effect.id, { shortLabel: opt(e.target.value) })} className={FIELD} />
                <select aria-label={`Effect motif ${idx + 1}`} value={effect.motifId} onChange={(e) => patchEffect(effect.id, { motifId: e.target.value as ChalkMotifId })} className={FIELD}>
                  {CHALK_MOTIFS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                </select>
                <div className="flex gap-1.5">
                  <select aria-label={`Effect color token ${idx + 1}`} value={effect.tokenVar} onChange={(e) => patchEffect(effect.id, { tokenVar: e.target.value })} className={FIELD}>
                    {TOKEN_VARS.map((t) => <option key={t.value} value={t.value}>{t.label} ({t.value})</option>)}
                  </select>
                  <button type="button" aria-label={`Remove status effect ${idx + 1}`} onClick={() => onChangeConfig((prev) => ({ ...prev, statusEffects: prev.statusEffects.filter((s) => s.id !== effect.id) }))} className={BTN}><Trash className="w-4 h-4 text-[var(--mc-redstone)]" aria-hidden={true} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className={H3}>Localization</h3>
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Enabled locales" className="flex flex-wrap gap-1.5">
            {SUPPORTED_LOCALES.map((loc) => {
              const isEnabled = loc === 'en' || config.enabledLocales.includes(loc);
              return (
                <button key={loc} type="button" disabled={loc === 'en'} aria-pressed={isEnabled} onClick={() => toggleLocale(loc)} className={toggleCls(isEnabled)}>
                  {loc.toUpperCase()}{loc === 'en' ? ' (Locked)' : ''}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="app-default-locale" className={LABEL}>Default Locale</label>
            <select id="app-default-locale" value={config.defaultLocale} onChange={(e) => onChangeConfig((prev) => ({ ...prev, defaultLocale: e.target.value as Locale }))} className="min-h-11 px-3 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] text-sm">
              {config.enabledLocales.map((loc) => <option key={loc} value={loc}>{loc.toUpperCase()}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1"><label htmlFor="app-bio-vi" className={LABEL}>Bio (VI)</label><textarea id="app-bio-vi" rows={2} value={config.profile.bioTranslations?.vi ?? ''} onChange={(e) => patchProfile({ bioTranslations: { ...config.profile.bioTranslations, vi: opt(e.target.value) } })} className={FIELD} /></div>
          <div className="flex flex-col gap-1"><label htmlFor="app-bio-de" className={LABEL}>Bio (DE)</label><textarea id="app-bio-de" rows={2} value={config.profile.bioTranslations?.de ?? ''} onChange={(e) => patchProfile({ bioTranslations: { ...config.profile.bioTranslations, de: opt(e.target.value) } })} className={FIELD} /></div>
        </div>
      </section>
    </div>
  );
}
