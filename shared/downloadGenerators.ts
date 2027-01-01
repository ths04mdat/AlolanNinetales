import { sanitizeExternalUrl } from './sanitize';
import type { ContactMeta, EventMeta } from './schema';

const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/g;

function stripControlChars(value: string): string {
  return value.replace(CONTROL_CHAR_RE, '').trim();
}

function escapeRfcText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatStructuredName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return `${escapeRfcText(fullName.trim())};;;;`;
  const family = parts[parts.length - 1] ?? '';
  const given = parts.slice(0, -1).join(' ');
  return `${escapeRfcText(family)};${escapeRfcText(given)};;;`;
}

export function generateVCard(contact: ContactMeta, fallbackName: string): string {
  const resolvedName = contact.fullName?.trim() || fallbackName.trim() || 'Contact';
  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeRfcText(resolvedName)}`,
    `N:${formatStructuredName(resolvedName)}`,
  ];

  if (contact.organization?.trim()) lines.push(`ORG:${escapeRfcText(contact.organization.trim())}`);
  if (contact.role?.trim()) lines.push(`TITLE:${escapeRfcText(contact.role.trim())}`);
  if (contact.email?.trim()) lines.push(`EMAIL;TYPE=INTERNET:${stripControlChars(contact.email)}`);
  if (contact.phone?.trim()) lines.push(`TEL;TYPE=CELL:${stripControlChars(contact.phone)}`);
  if (contact.location?.trim()) lines.push(`ADR;TYPE=HOME:;;${escapeRfcText(contact.location.trim())};;;;`);
  if (contact.website) {
    const safeWebsite = sanitizeExternalUrl(contact.website);
    if (safeWebsite) lines.push(`URL:${safeWebsite}`);
  }
  if (contact.note?.trim()) lines.push(`NOTE:${escapeRfcText(contact.note.trim())}`);

  lines.push('END:VCARD');
  return `${lines.join('\r\n')}\r\n`;
}

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

function formatIcsUtc(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

function buildDeterministicUid(title: string, startIso: string): string {
  let hash = 2166136261;
  const input = `${title}|${startIso}`;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
  return `${slug || 'event'}-${(hash >>> 0).toString(16).padStart(8, '0')}@ths04.id.vn`;
}

export function generateIcsCalendar(event: EventMeta, title: string): string {
  const startDate = new Date(event.startsAt);
  if (Number.isNaN(startDate.getTime())) throw new Error('Invalid event start date');

  let endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
  if (event.endsAt) {
    const parsedEnd = new Date(event.endsAt);
    if (!Number.isNaN(parsedEnd.getTime()) && parsedEnd.getTime() > startDate.getTime()) {
      endDate = parsedEnd;
    }
  }

  const safeTitle = title.trim() || 'Event';
  const dtStamp = formatIcsUtc(new Date());
  const dtStart = formatIcsUtc(startDate);
  const dtEnd = formatIcsUtc(endDate);
  const uid = buildDeterministicUid(safeTitle, dtStart);

  const rsvpUrl = event.rsvpUrl ? sanitizeExternalUrl(event.rsvpUrl) : null;
  const locationUrl = event.locationUrl ? sanitizeExternalUrl(event.locationUrl) : null;
  const primaryUrl = rsvpUrl ?? locationUrl;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HowDidWeGetHere//ths04.id.vn//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeRfcText(safeTitle)}`,
  ];

  if (event.venue?.trim()) lines.push(`LOCATION:${escapeRfcText(event.venue.trim())}`);
  if (primaryUrl) lines.push(`URL:${primaryUrl}`);

  const descriptionParts: string[] = [];
  if (rsvpUrl) descriptionParts.push(`RSVP: ${rsvpUrl}`);
  if (locationUrl && locationUrl !== rsvpUrl) descriptionParts.push(`Location: ${locationUrl}`);
  if (descriptionParts.length > 0) lines.push(`DESCRIPTION:${escapeRfcText(descriptionParts.join('\n'))}`);

  lines.push('END:VEVENT', 'END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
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

export function downloadVCardBlob(contact: ContactMeta, title: string): void {
  triggerBlobDownload(generateVCard(contact, title), `${toDownloadSlug(contact.fullName)}.vcf`, 'text/vcard;charset=utf-8');
}

export function downloadIcsBlob(eventMeta: EventMeta, title: string): void {
  try {
    triggerBlobDownload(generateIcsCalendar(eventMeta, title), `${toDownloadSlug(title)}.ics`, 'text/calendar;charset=utf-8');
  } catch {
    // Ignore malformed dates safely.
  }
}
