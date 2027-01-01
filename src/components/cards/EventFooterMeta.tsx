import { useEffect, useState } from 'react';
import { MapPin } from '../common/ChalkUiIcons';
import { Clock } from '../modals/modalIcons';
import { formatCountdown } from '../../../shared/cardFormatters';
import type { EventMeta } from '../../../shared/schema';
import { useI18n } from '../../lib/i18nContext';

export interface EventFooterMetaProps {
  eventMeta: EventMeta;
  className?: string;
}

export function EventFooterMeta({ eventMeta, className = '' }: EventFooterMetaProps) {
  const dict = useI18n();
  const startMs = Date.parse(eventMeta.startsAt);
  const parsedEndMs = eventMeta.endsAt ? Date.parse(eventMeta.endsAt) : NaN;
  const endMs = !Number.isNaN(startMs) && !Number.isNaN(parsedEndMs) && parsedEndMs > startMs
    ? parsedEndMs
    : null;
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (Number.isNaN(startMs)) return;
    const stopAtMs = endMs ?? startMs;
    if (Date.now() >= stopAtMs) return;

    const id = globalThis.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= stopAtMs) {
        globalThis.clearInterval(id);
      }
    }, 1000);
    return () => globalThis.clearInterval(id);
  }, [startMs, endMs]);

  const isInvalid = Number.isNaN(startMs);
  const isEnded = !isInvalid && endMs !== null && nowMs >= endMs;
  const isLive = !isInvalid && !isEnded && nowMs >= startMs;
  const countdown = !isInvalid && !isLive && !isEnded
    ? formatCountdown(eventMeta.startsAt, new Date(nowMs))
    : null;

  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--chalk-dust)] ${className}`.trim()}>
      <span className="inline-flex items-center gap-1.5 text-[var(--mc-redstone)]">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {isInvalid && <span className="mc-mono">{dict.cards.dateUnavailable}</span>}
        {isEnded && <span className="mc-mono font-semibold">{dict.cards.eventEnded}</span>}
        {isLive && <span className="mc-mono font-semibold">{dict.cards.eventStarted}</span>}
        {countdown && (
          <>
            <span>{dict.cards.liveCountdown}</span>
            <span className="mc-mono mc-tabular font-semibold">{countdown.label}</span>
          </>
        )}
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
