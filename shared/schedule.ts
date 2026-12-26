import type { AudienceScope, LinkItem, Section } from './schema';

export type ScheduleState = 'live' | 'scheduled' | 'expired' | 'invalid' | 'hidden';
export type PublicSurface = 'overworld' | 'work';

function parseOptionalTimestamp(raw?: string): number | null | 'invalid' {
  if (!raw || raw.trim().length === 0) {
    return null;
  }
  const ms = Date.parse(raw);
  return Number.isNaN(ms) ? 'invalid' : ms;
}

export function getScheduleState(
  item: Pick<LinkItem, 'enabled' | 'publishAt' | 'expireAt'>,
  now: Date = new Date(),
): ScheduleState {
  if (!item.enabled) {
    return 'hidden';
  }

  const publishMs = parseOptionalTimestamp(item.publishAt);
  const expireMs = parseOptionalTimestamp(item.expireAt);
  if (publishMs === 'invalid' || expireMs === 'invalid') {
    return 'invalid';
  }

  if (publishMs !== null && expireMs !== null && expireMs <= publishMs) {
    return 'invalid';
  }

  const nowMs = now.getTime();
  if (Number.isNaN(nowMs)) {
    return 'invalid';
  }

  if (publishMs !== null && nowMs < publishMs) {
    return 'scheduled';
  }

  if (expireMs !== null && nowMs >= expireMs) {
    return 'expired';
  }

  return 'live';
}

export function isItemScheduledVisible(
  item: Pick<LinkItem, 'enabled' | 'publishAt' | 'expireAt'>,
  now: Date = new Date(),
): boolean {
  return getScheduleState(item, now) === 'live';
}

function matchesSurface(audience: AudienceScope, surface: PublicSurface): boolean {
  if (audience === 'both') {
    return true;
  }
  return surface === 'overworld' ? audience === 'personal' : audience === 'work';
}

export function filterSectionsForSurface(
  sections: readonly Section[],
  surface: PublicSurface,
  now: Date = new Date(),
): Section[] {
  const visibleSections: Section[] = [];

  for (const section of sections) {
    if (!section.enabled || !matchesSurface(section.audience, surface)) {
      continue;
    }

    const visibleItems = section.items.filter(
      (item) => matchesSurface(item.audience, surface) && isItemScheduledVisible(item, now),
    );

    if (visibleItems.length > 0) {
      visibleSections.push({
        ...section,
        items: visibleItems,
      });
    }
  }

  return visibleSections;
}
