import { useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  CalendarPlus,
  Check,
  Copy,
  DownloadSimple,
  IdentificationCard,
  Lock,
  MapPin,
} from '../common/ChalkUiIcons';
import { EnvelopeSimple, Tag } from '../modals/modalIcons';
import { inspectFileUrl } from '../../../shared/contentUtils';
import { resolveLocalizedText } from '../../../shared/i18n';
import { sanitizeExternalUrl } from '../../../shared/sanitize';
import { useI18n } from '../../lib/i18nContext';
import { playChalkTap } from '../../lib/chalkAudio';
import { copyToClipboard } from '../../lib/clipboard';
import {
  CardVisualThumb,
  EventFooterMeta,
  ShareDotsButton,
  downloadItemIcs,
  downloadItemVCard,
  resolveBiomeGlassClass,
  resolveHighlightClass,
  type BaseCardProps,
} from './cardShared';

const INLINE_LINK_RE = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const PRIMARY_BTN = 'mc-stained-chip mc-glass-amber min-h-11 px-3.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold rounded-[var(--radius-card)] text-[var(--mc-torch)] hover:border-[var(--mc-torch)] hover:bg-[var(--glass-stained-hover)] transition-colors cursor-pointer';
const SECONDARY_BTN = 'mc-stained-chip mc-glass-sky min-h-11 px-3 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium rounded-[var(--radius-card)] text-[var(--chalk-white)] hover:border-[var(--mc-diamond)] cursor-pointer transition-colors';

function renderSafeInlineMarkdown(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  INLINE_LINK_RE.lastIndex = 0;

  while ((match = INLINE_LINK_RE.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const label = match[1] ?? '';
    const safeUrl = sanitizeExternalUrl(match[2] ?? '');
    nodes.push(
      safeUrl ? (
        <a
          key={`${match.index}-${safeUrl}`}
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer me"
          className="underline underline-offset-2 text-[var(--mc-diamond)] hover:text-[var(--mc-torch)] transition-colors"
        >
          {label}
        </a>
      ) : (
        label
      ),
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

export function UniversalBlockCard({ item, biome, locale = 'en', handlers, index = 0 }: BaseCardProps) {
  const dict = useI18n();
  const [copiedEmail, setCopiedEmail] = useState(false);
  const title = resolveLocalizedText(item.title, item.titleTranslations, locale);
  const subtitle = item.subtitle ? resolveLocalizedText(item.subtitle, item.subtitleTranslations, locale) : undefined;
  const body = item.body ? resolveLocalizedText(item.body, item.bodyTranslations, locale) : undefined;
  const highlightClass = resolveHighlightClass(item.highlight);
  const glassTint = resolveBiomeGlassClass(biome, index);
  const soundEnabled = Boolean(handlers.soundEnabled);
  const track = (cue: 'press' | 'craft' | 'none' = 'press') => {
    if (cue !== 'none') playChalkTap(cue, soundEnabled);
    handlers.onTrackClick?.(item);
  };
  const shareButton = (
    <ShareDotsButton title={title} onClick={() => handlers.onShareItem?.(item)} className="absolute top-2 right-2" />
  );

  if (item.contentType === 'divider') {
    return (
      <div role="separator" aria-label={title || dict.cards.dividerDefault} data-content-type="divider" className="flex items-center gap-3 py-2">
        <hr className="mc-chalk-divider flex-1" />
        {title && <span className="mc-mono text-[11px] uppercase tracking-widest text-[var(--chalk-faint)] shrink-0">{title}</span>}
        <hr className="mc-chalk-divider flex-1" />
      </div>
    );
  }

  if (item.contentType === 'text') {
    return (
      <article data-content-type="text" className={`mc-voxel-card p-4 pr-14 flex items-start gap-3 relative ${glassTint} ${highlightClass}`.trim()}>
        <CardVisualThumb item={item} biome={biome} className="w-11 h-11 shrink-0" />
        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <span className="mc-display text-xl text-[var(--chalk-white)]">{title}</span>
            {item.badge && (
              <span className="mc-mono px-1.5 py-0.5 text-[10px] font-semibold uppercase rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--chalk-line)] text-[var(--mc-torch)]">
                {item.badge}
              </span>
            )}
          </div>
          {subtitle && <p className="m-0 text-xs text-[var(--chalk-faint)]">{subtitle}</p>}
          {body && <p className="m-0 text-sm leading-relaxed text-[var(--chalk-dust)] whitespace-pre-line">{renderSafeInlineMarkdown(body)}</p>}
        </div>
        {shareButton}
      </article>
    );
  }

  if (item.contentType === 'commerce') {
    const commerce = item.commerceMeta;
    const safeCheckout = sanitizeExternalUrl(commerce?.checkoutUrl ?? item.url ?? '');
    const ctaLabel = commerce?.ctaLabel ?? item.ctaLabel ?? dict.cards.openExternal;
    return (
      <article data-content-type="commerce" className={`mc-voxel-card p-4 relative flex flex-col gap-3 ${glassTint} ${highlightClass}`.trim()}>
        <div className="flex items-start gap-3 pr-10">
          <CardVisualThumb item={item} biome={biome} className="w-16 h-16 rounded-[var(--radius-voxel)] shrink-0" />
          <div className="min-w-0 flex-1 flex flex-col gap-1">
            {(commerce?.badge ?? item.badge) && (
              <span className="mc-mono self-start inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold uppercase rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border border-[var(--mc-emerald)] text-[var(--mc-emerald)]">
                <Tag className="w-3 h-3" aria-hidden="true" />
                <span>{commerce?.badge ?? item.badge}</span>
              </span>
            )}
            <span className="mc-display text-xl leading-snug text-[var(--chalk-white)]">{title}</span>
            {subtitle && <span className="text-xs sm:text-sm text-[var(--chalk-dust)]">{subtitle}</span>}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--chalk-line)]">
          {commerce && (
            <div className="flex items-baseline gap-2 mc-tabular">
              <span className="mc-mono text-lg font-semibold text-[var(--mc-torch)]">
                <span className="sr-only">{dict.cards.priceNow} </span>
                {commerce.currency} {commerce.price}
              </span>
              {commerce.originalPrice && (
                <span className="mc-mono text-xs text-[var(--chalk-faint)] line-through">
                  <span className="sr-only">{dict.cards.priceWas} </span>
                  {commerce.currency} {commerce.originalPrice}
                </span>
              )}
            </div>
          )}
          {safeCheckout && (
            <a href={safeCheckout} target="_blank" rel="noopener noreferrer me" onClick={() => track('press')} className={PRIMARY_BTN}>
              <span>{ctaLabel}</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          )}
        </div>
        {shareButton}
      </article>
    );
  }

  if (item.contentType === 'contact') {
    const contact = item.contactMeta;
    const email = contact?.email;
    const safeMailto = email ? sanitizeExternalUrl(`mailto:${email}`) : null;
    const handleCopyEmail = async () => {
      if (!email) return;
      playChalkTap('copy', soundEnabled);
      handlers.onCopyText?.(email, item);
      if (await copyToClipboard(email)) {
        setCopiedEmail(true);
        window.setTimeout(() => setCopiedEmail(false), 1800);
      }
    };
    const handleDownloadVCard = () => {
      if (!contact) return;
      track('craft');
      downloadItemVCard(item, title, handlers);
    };

    return (
      <article data-content-type="contact" className={`mc-voxel-card p-4 relative flex flex-col gap-3 ${glassTint} ${highlightClass}`.trim()}>
        <div className="flex items-start gap-3 pr-10">
          <CardVisualThumb item={item} biome={biome} className="w-12 h-12 rounded-[var(--radius-voxel)] shrink-0" />
          <div className="min-w-0 flex-1 flex flex-col gap-0.5">
            <span className="mc-display text-xl leading-snug text-[var(--chalk-white)]">{contact?.fullName ?? title}</span>
            {(contact?.role || contact?.organization) && (
              <span className="text-xs sm:text-sm text-[var(--chalk-dust)]">{[contact.role, contact.organization].filter(Boolean).join(' · ')}</span>
            )}
            {contact?.location && (
              <span className="inline-flex items-center gap-1 text-xs text-[var(--chalk-faint)]">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{contact.location}</span>
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--chalk-line)]">
          {email && (
            <button type="button" onClick={() => void handleCopyEmail()} className={SECONDARY_BTN}>
              {copiedEmail ? <Check className="w-4 h-4 text-[var(--mc-emerald)] shrink-0" aria-hidden="true" /> : <Copy className="w-4 h-4 text-[var(--chalk-dust)] shrink-0" aria-hidden="true" />}
              <span>{copiedEmail ? dict.cards.copied : `${dict.cards.copyLink}: ${email}`}</span>
            </button>
          )}
          {safeMailto && (
            <a href={safeMailto} target="_blank" rel="noopener noreferrer me" aria-label={`Email ${email}`} className={`${SECONDARY_BTN} min-w-11 justify-center`}>
              <EnvelopeSimple className="w-4 h-4" aria-hidden="true" />
            </a>
          )}
          {contact && (
            <button type="button" onClick={handleDownloadVCard} className={PRIMARY_BTN}>
              <IdentificationCard className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.ctaLabel ?? dict.cards.saveContact}</span>
            </button>
          )}
        </div>
        {shareButton}
      </article>
    );
  }

  if (item.contentType === 'event') {
    const eventMeta = item.eventMeta;
    const safeRsvp = eventMeta?.rsvpUrl ? sanitizeExternalUrl(eventMeta.rsvpUrl) : null;
    const handleDownloadIcs = () => {
      if (!eventMeta) return;
      track('craft');
      downloadItemIcs(item, title, handlers);
    };

    return (
      <article data-content-type="event" className={`mc-voxel-card p-4 relative flex flex-col gap-3 ${glassTint} ${highlightClass}`.trim()}>
        <div className="flex items-start gap-3 pr-10">
          <CardVisualThumb item={item} biome={biome} className="w-12 h-12 rounded-[var(--radius-voxel)] shrink-0" />
          <div className="min-w-0 flex-1 flex flex-col gap-1">
            <span className="mc-display text-xl leading-snug text-[var(--chalk-white)]">{title}</span>
            {subtitle && <span className="text-xs sm:text-sm text-[var(--chalk-dust)]">{subtitle}</span>}
            {eventMeta && <EventFooterMeta eventMeta={eventMeta} className="mt-0.5" />}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--chalk-line)]">
          {eventMeta && (
            <button type="button" onClick={handleDownloadIcs} className={`${SECONDARY_BTN} border-[var(--chalk-border)] hover:border-[var(--mc-redstone)]`}>
              <CalendarPlus className="w-4 h-4 text-[var(--mc-redstone)] shrink-0" aria-hidden="true" />
              <span>{dict.cards.addToCalendar}</span>
            </button>
          )}
          {safeRsvp && (
            <a href={safeRsvp} target="_blank" rel="noopener noreferrer me" onClick={() => track('press')} className={PRIMARY_BTN}>
              <span>{eventMeta?.ctaLabel ?? dict.cards.rsvp}</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          )}
        </div>
        {shareButton}
      </article>
    );
  }

  // contentType === 'file'
  const fileInfo = inspectFileUrl(item.url ?? '', item.fileMeta);
  const isVault = fileInfo.mode === 'vault' || item.actionType === 'vault';
  const metaParts = [fileInfo.extension?.toUpperCase(), fileInfo.sizeLabel, isVault && fileInfo.pageCount ? `${fileInfo.pageCount}p` : null].filter(Boolean);
  const fileBody = (
    <>
      <CardVisualThumb item={item} biome={biome} className="w-12 h-12 rounded-[var(--radius-voxel)] shrink-0" />
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-medium text-sm sm:text-base text-[var(--chalk-white)] truncate">{title}</span>
          <span className={`mc-mono shrink-0 px-1.5 py-0.5 text-[10px] font-semibold uppercase rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] border ${isVault ? 'border-[var(--mc-emerald)] text-[var(--mc-emerald)]' : 'border-[var(--mc-torch)] text-[var(--mc-torch)]'}`}>
            {isVault ? dict.cards.viewDocument : dict.cards.downloadFile}
          </span>
        </span>
        <span className="text-xs text-[var(--chalk-dust)] truncate">{subtitle ?? (metaParts.length > 0 ? metaParts.join(' · ') : fileInfo.fileName)}</span>
      </span>
      {isVault ? <Lock className="w-4 h-4 shrink-0 text-[var(--mc-emerald)]" aria-hidden="true" /> : <DownloadSimple className="w-4 h-4 shrink-0 text-[var(--mc-torch)]" aria-hidden="true" />}
    </>
  );
  const rowClass = 'flex-1 min-w-0 min-h-14 flex items-center gap-3 px-3 py-2.5 text-[var(--chalk-white)] rounded-[var(--radius-voxel)]';

  return (
    <article data-content-type="file" className={`mc-voxel-card flex items-center gap-1 pr-1.5 ${glassTint} ${highlightClass}`.trim()}>
      {isVault ? (
        <button type="button" onClick={() => { track('none'); handlers.onOpenVault?.(item); }} className={`${rowClass} text-left cursor-pointer`}>{fileBody}</button>
      ) : fileInfo.isValid && fileInfo.safeUrl ? (
        <a href={fileInfo.safeUrl} target="_blank" rel="noopener noreferrer me" download={fileInfo.fileName || undefined} onClick={() => { track('craft'); handlers.onDownloadFile?.(item); }} className={rowClass}>{fileBody}</a>
      ) : (
        <div className={rowClass}>{fileBody}</div>
      )}
      <ShareDotsButton title={title} onClick={() => handlers.onShareItem?.(item)} />
    </article>
  );
}
