import { lazy, type ReactNode } from 'react';
import {
  ArrowUpRight,
  CalendarPlus,
  DotsThreeVertical,
  DownloadSimple,
  IdentificationCard,
  Lock,
  Play,
} from '../common/ChalkUiIcons';
import type { Locale } from '../../../shared/i18n';
import { BIOME_META, getChalkMotifSpec, resolveItemVisual, type BiomeId } from '../../../shared/motifs';
import { sanitizeExternalUrl } from '../../../shared/sanitize';
import type { HighlightStyle, LinkItem } from '../../../shared/schema';
import { playChalkTap } from '../../lib/chalkAudio';
import { useI18n } from '../../lib/i18nContext';
import { ChalkPlatformIcon } from '../common/ChalkIcons';
import { SafeImage } from '../common/SafeImage';

export interface CardActionHandlers {
  onTrackClick?: (item: LinkItem) => void;
  onShareItem?: (item: LinkItem) => void;
  onOpenEmbed?: (item: LinkItem) => void;
  onOpenVault?: (item: LinkItem) => void;
  onDownloadFile?: (item: LinkItem) => void;
  /** Notification/analytics callback fired after the card triggers the `.vcf` blob download. */
  onDownloadVCard?: (item: LinkItem) => void;
  /** Notification/analytics callback fired after the card triggers the `.ics` blob download. */
  onDownloadIcs?: (item: LinkItem) => void;
  onCopyText?: (text: string, item?: LinkItem) => void;
  soundEnabled?: boolean;
}

export interface BaseCardProps {
  item: LinkItem;
  biome?: BiomeId;
  locale?: Locale;
  handlers: CardActionHandlers;
  index?: number;
}

export type EffectiveCardAction =
  | { kind: 'link'; url: string }
  | { kind: 'download'; url: string; fileName: string }
  | { kind: 'embed' | 'vault' | 'vcard' | 'event' | 'none' };

const SAFE_CSS_VAR_RE = /^--[a-z0-9-]+$/i;

export function resolveSafeTokenVar(tokenVar: string, fallback = '--mc-torch'): string {
  return SAFE_CSS_VAR_RE.test(tokenVar) ? tokenVar : fallback;
}

export function resolveEffectiveAction(item: LinkItem): EffectiveCardAction {
  if (item.actionType === 'embed') {
    const safeEmbed = item.embedUrl ? sanitizeExternalUrl(item.embedUrl) : null;
    const safeUrl = item.url ? sanitizeExternalUrl(item.url) : null;
    return safeEmbed || safeUrl ? { kind: 'embed' } : { kind: 'none' };
  }
  if (item.actionType === 'vault' || item.actionType === 'vcard' || item.actionType === 'event') {
    return { kind: item.actionType };
  }
  if (item.actionType === 'download') {
    if (item.fileMeta?.mode === 'vault') return { kind: 'vault' };
    const candidate = (item.fileMeta?.downloadUrl ?? item.url ?? '').trim();
    const isRelAsset = /^(?:\/assets\/|\.\/assets\/|\/media\/)/.test(candidate) && !candidate.includes('..') && !candidate.includes('\\');
    const safeUrl = isRelAsset ? candidate : sanitizeExternalUrl(candidate);
    const fileName = item.fileMeta?.fileName?.trim() || 'download';
    return safeUrl ? { kind: 'download', url: safeUrl, fileName } : { kind: 'none' };
  }
  if (item.actionType === 'none') return { kind: 'none' };
  const candidate = item.url ?? item.commerceMeta?.checkoutUrl ?? item.eventMeta?.rsvpUrl ?? '';
  const safeUrl = sanitizeExternalUrl(candidate);
  return safeUrl ? { kind: 'link', url: safeUrl } : { kind: 'none' };
}

const HIGHLIGHT_CLASSES: Record<HighlightStyle, string> = {
  none: '',
  'torch-glow': 'mc-highlight-torch-glow',
  'enchant-border': 'mc-highlight-enchant-border',
  'redstone-dot': 'mc-highlight-redstone-dot',
};

const BIOME_GLASS_CYCLES: Record<BiomeId, readonly string[]> = {
  overworld: ['mc-glass-lilac', 'mc-glass-sky', 'mc-glass-pink', 'mc-glass-amber', 'mc-glass-mint', 'mc-glass-lime', 'mc-glass-soul', 'mc-glass-yellow'],
  jukebox: ['mc-glass-soul', 'mc-glass-sky', 'mc-glass-lilac', 'mc-glass-pink'],
  'crafting-bench': ['mc-glass-amber', 'mc-glass-yellow', 'mc-glass-mint', 'mc-glass-lime'],
  'nether-portal': ['mc-glass-lilac', 'mc-glass-pink', 'mc-glass-amber'],
  'redstone-lab': ['mc-glass-pink', 'mc-glass-amber', 'mc-glass-yellow'],
  'end-archive': ['mc-glass-mint', 'mc-glass-lilac', 'mc-glass-soul'],
};

export function resolveBiomeGlassClass(biome?: BiomeId, index = 0): string {
  const palette = biome ? BIOME_GLASS_CYCLES[biome] ?? BIOME_GLASS_CYCLES.overworld : BIOME_GLASS_CYCLES.overworld;
  const safeIdx = Math.abs(index) % palette.length;
  return palette[safeIdx] ?? 'mc-glass-sky';
}

export function resolveHighlightClass(highlight: HighlightStyle): string {
  return HIGHLIGHT_CLASSES[highlight] ?? '';
}

export function toDownloadSlug(value: string): string {
  const slug = value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return slug || 'item';
}

export function triggerBlobDownload(content: string, fileName: string, mimeType: string): void {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') return;
  try {
    const objectUrl = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = fileName;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => { try { URL.revokeObjectURL(objectUrl); } catch { /* ignore */ } }, 1000);
  } catch { /* ignore */ }
}

export function downloadItemVCard(item: LinkItem, title: string, handlers: CardActionHandlers): boolean {
  if (!item.contactMeta) return false;
  const contact = item.contactMeta;
  void import('../../../shared/downloadGenerators')
    .then(({ generateVCard }) => {
      const vcf = generateVCard(contact, title);
      triggerBlobDownload(vcf, `${toDownloadSlug(contact.fullName)}.vcf`, 'text/vcard;charset=utf-8');
    })
    .catch(() => {});
  handlers.onDownloadVCard?.(item);
  return true;
}

export function downloadItemIcs(item: LinkItem, title: string, handlers: CardActionHandlers): boolean {
  if (!item.eventMeta) return false;
  const eventMeta = item.eventMeta;
  void import('../../../shared/downloadGenerators')
    .then(({ generateIcsCalendar }) => {
      try {
        const ics = generateIcsCalendar(eventMeta, title);
        triggerBlobDownload(ics, `${toDownloadSlug(title)}.ics`, 'text/calendar;charset=utf-8');
      } catch {
        // Ignore malformed dates safely.
      }
    })
    .catch(() => {});
  handlers.onDownloadIcs?.(item);
  return true;
}

export interface CardVisualThumbProps {
  item: LinkItem;
  biome?: BiomeId;
  className?: string;
  imgClassName?: string;
  alt?: string;
  eager?: boolean;
}

export function CardVisualThumb({
  item,
  biome,
  className = 'w-12 h-12 shrink-0',
  imgClassName = 'w-full h-full object-cover',
  alt = '',
  eager = false,
}: CardVisualThumbProps) {
  const visual = resolveItemVisual(item, biome);
  const isBanner = /\bw-full\b/.test(className) && /\bh-full\b/.test(className);
  const frameBase = isBanner
    ? 'relative inline-flex items-center justify-center overflow-hidden bg-[var(--glass-stained-slot)]'
    : 'mc-item-frame-mini overflow-hidden';
  const cornerMotif = getChalkMotifSpec(
    item.motifId ?? (biome ? BIOME_META[biome].defaultMotif : 'creaking-heart'),
  );

  if (visual.kind === 'image') {
    return (
      <span className={`${frameBase} ${className}`.trim()} data-size={isBanner ? undefined : 'sm'}>
        <SafeImage
          src={visual.src}
          fallbackSrc={visual.fallbackSrc}
          alt={alt}
          fallbackLabel={item.title}
          loading={eager ? 'eager' : 'lazy'}
          className={`${imgClassName} ${isBanner ? '' : 'rounded-[2px]'}`.trim()}
        />
        {isBanner && (
          <span
            aria-hidden="true"
            data-size="xs"
            className="mc-item-frame-mini mc-item-frame-corner pointer-events-none w-7 h-7"
          >
            <img src={cornerMotif.assetPath} alt="" className="w-full h-full object-contain" />
          </span>
        )}
      </span>
    );
  }

  if (visual.kind === 'motif') {
    return (
      <span className={`${frameBase} ${className}`.trim()} data-size={isBanner ? undefined : 'sm'}>
        <SafeImage
          src={visual.spec.assetPath}
          alt={alt}
          fallbackLabel={item.title}
          loading={eager ? 'eager' : 'lazy'}
          className="w-full h-full object-contain"
        />
      </span>
    );
  }

  return (
    <span className={`${frameBase} text-[var(--ink-on-dusk)] ${className}`.trim()} data-size={isBanner ? undefined : 'sm'}>
      <ChalkPlatformIcon name={item.platformBadge ?? visual.iconName} className="w-5 h-5" />
    </span>
  );
}

export interface CardPrimaryTriggerProps {
  item: LinkItem;
  effectiveAction: EffectiveCardAction;
  handlers: CardActionHandlers;
  className?: string;
  ariaLabel?: string;
  children: ReactNode;
}

export function CardPrimaryTrigger({
  item,
  effectiveAction,
  handlers,
  className = '',
  ariaLabel,
  children,
}: CardPrimaryTriggerProps) {
  const soundEnabled = Boolean(handlers.soundEnabled);
  const track = () => {
    playChalkTap('press', soundEnabled);
    handlers.onTrackClick?.(item);
  };

  if (effectiveAction.kind === 'link') {
    return (
      <a href={effectiveAction.url} target="_blank" rel="noopener noreferrer me" aria-label={ariaLabel} onClick={track} className={className}>
        {children}
      </a>
    );
  }

  if (effectiveAction.kind === 'download') {
    return (
      <a
        href={effectiveAction.url}
        target="_blank"
        rel="noopener noreferrer me"
        download={effectiveAction.fileName || undefined}
        aria-label={ariaLabel}
        onClick={() => {
          track();
          handlers.onDownloadFile?.(item);
        }}
        className={className}
      >
        {children}
      </a>
    );
  }

  if (effectiveAction.kind === 'none') {
    return <div className={className}>{children}</div>;
  }

  const handleAction = () => {
    track();
    if (effectiveAction.kind === 'embed') handlers.onOpenEmbed?.(item);
    else if (effectiveAction.kind === 'vault') handlers.onOpenVault?.(item);
    else if (effectiveAction.kind === 'vcard') downloadItemVCard(item, item.title, handlers);
    else if (effectiveAction.kind === 'event') downloadItemIcs(item, item.title, handlers);
  };

  return (
    <button type="button" aria-label={ariaLabel} onClick={handleAction} className={`text-left cursor-pointer ${className}`.trim()}>
      {children}
    </button>
  );
}

export interface ShareDotsButtonProps {
  title: string;
  onClick?: () => void;
  className?: string;
}

export function ShareDotsButton({ title, onClick, className = '' }: ShareDotsButtonProps) {
  const dict = useI18n();
  const label = dict.cards.shareItem.replace('{title}', title);
  const positionClass = /\b(?:absolute|fixed|sticky|static)\b/.test(className) ? '' : 'relative';
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`${positionClass} z-[2] w-11 h-11 min-w-11 min-h-11 shrink-0 inline-flex items-center justify-center rounded-[var(--radius-voxel)] border border-transparent text-[var(--chalk-dust)] hover:text-[var(--chalk-white)] hover:bg-[var(--chalk-tile)] hover:border-[var(--chalk-line)] transition-colors cursor-pointer ${className}`.trim()}
    >
      <DotsThreeVertical className="w-5 h-5" weight="bold" aria-hidden="true" />
    </button>
  );
}

export function CardActionCue({ action }: { action: EffectiveCardAction }) {
  switch (action.kind) {
    case 'embed':
      return <Play className="w-4 h-4 shrink-0 text-[var(--mc-diamond)]" weight="fill" aria-hidden="true" />;
    case 'vault':
      return <Lock className="w-4 h-4 shrink-0 text-[var(--mc-emerald)]" aria-hidden="true" />;
    case 'download':
      return <DownloadSimple className="w-4 h-4 shrink-0 text-[var(--mc-torch)]" aria-hidden="true" />;
    case 'vcard':
      return <IdentificationCard className="w-4 h-4 shrink-0 text-[var(--mc-torch)]" aria-hidden="true" />;
    case 'event':
      return <CalendarPlus className="w-4 h-4 shrink-0 text-[var(--mc-redstone)]" aria-hidden="true" />;
    case 'link':
      return <ArrowUpRight className="w-4 h-4 shrink-0 text-[var(--chalk-dust)]" aria-hidden="true" />;
    default:
      return null;
  }
}

export { EventFooterMeta, type EventFooterMetaProps } from './EventFooterMeta';

export const LazyEventFooterMeta = lazy(() =>
  import('./EventFooterMeta').then((m) => ({ default: m.EventFooterMeta })),
);
