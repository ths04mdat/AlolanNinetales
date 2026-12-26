import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  CalendarPlus,
  Clock,
  DotsThreeVertical,
  DownloadSimple,
  IdentificationCard,
  Lock,
  MapPin,
  Play,
} from '@phosphor-icons/react';
import { formatCountdown, inspectFileUrl } from '../../../shared/contentUtils';
import type { Locale } from '../../../shared/i18n';
import { resolveItemVisual, type BiomeId } from '../../../shared/motifs';
import { sanitizeExternalUrl } from '../../../shared/sanitize';
import type { EventMeta, HighlightStyle, LinkItem } from '../../../shared/schema';
import en from '../../i18n/en.json';
import { playChalkTap } from '../../lib/chalkAudio';
import { ChalkPlatformIcon } from '../common/ChalkIcons';
import { SafeImage } from '../common/SafeImage';

export interface CardActionHandlers {
  onTrackClick?: (item: LinkItem) => void;
  onShareItem?: (item: LinkItem) => void;
  onOpenEmbed?: (item: LinkItem) => void;
  onOpenVault?: (item: LinkItem) => void;
  onDownloadFile?: (item: LinkItem) => void;
  onDownloadVCard?: (item: LinkItem) => void;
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
    const info = inspectFileUrl(item.url ?? '', item.fileMeta);
    if (info.mode === 'vault') return { kind: 'vault' };
    return info.isValid && info.safeUrl
      ? { kind: 'download', url: info.safeUrl, fileName: info.fileName }
      : { kind: 'none' };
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

export function resolveHighlightClass(highlight: HighlightStyle): string {
  return HIGHLIGHT_CLASSES[highlight] ?? '';
}

export function triggerBlobDownload(content: string, fileName: string, mimeType: string): void {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') return;
  const objectUrl = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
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
  className = 'w-12 h-12 rounded-[var(--radius-voxel)] shrink-0',
  imgClassName = 'w-full h-full object-cover',
  alt = '',
  eager = false,
}: CardVisualThumbProps) {
  const visual = resolveItemVisual(item, biome);
  const frameBase = 'relative inline-flex items-center justify-center overflow-hidden bg-[var(--chalk-tile)] border border-[var(--chalk-line)]';

  if (visual.kind === 'image') {
    return (
      <span className={`${frameBase} ${className}`.trim()}>
        <SafeImage
          src={visual.src}
          fallbackSrc={visual.fallbackSrc}
          alt={alt}
          fallbackLabel={item.title}
          loading={eager ? 'eager' : 'lazy'}
          className={imgClassName}
        />
      </span>
    );
  }

  if (visual.kind === 'motif') {
    return (
      <span className={`${frameBase} p-1 ${className}`.trim()}>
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
    <span className={`${frameBase} text-[var(--mc-torch)] ${className}`.trim()}>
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
    else if (effectiveAction.kind === 'vcard') handlers.onDownloadVCard?.(item);
    else if (effectiveAction.kind === 'event') handlers.onDownloadIcs?.(item);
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
  const label = en.cards.shareItem.replace('{title}', title);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`w-11 h-11 min-w-11 min-h-11 shrink-0 inline-flex items-center justify-center rounded-[var(--radius-voxel)] border border-transparent text-[var(--chalk-dust)] hover:text-[var(--chalk-white)] hover:bg-[var(--chalk-tile)] hover:border-[var(--chalk-line)] transition-colors cursor-pointer ${className}`.trim()}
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

export interface EventFooterMetaProps {
  eventMeta: EventMeta;
  className?: string;
}

export function EventFooterMeta({ eventMeta, className = '' }: EventFooterMetaProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = globalThis.setInterval(() => setNowMs(Date.now()), 1000);
    return () => globalThis.clearInterval(id);
  }, [eventMeta.startsAt]);

  const countdown = formatCountdown(eventMeta.startsAt, new Date(nowMs));

  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--chalk-dust)] ${className}`.trim()}>
      <span className="inline-flex items-center gap-1.5 text-[var(--mc-redstone)]">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {!countdown.isPast && <span>{en.cards.liveCountdown}</span>}
        <span className="mc-mono mc-tabular font-semibold">{countdown.label}</span>
      </span>
      {eventMeta.venue && (
        <span className="inline-flex items-center gap-1 text-[var(--chalk-dust)]">
          <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{eventMeta.venue}</span>
        </span>
      )}
    </div>
  );
}
