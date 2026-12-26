import { sanitizeExternalUrl } from './sanitize';
import type { ContactMeta, EventMeta, FileMeta } from './schema';
export {
  buildShareTargets,
  detectSmartEmbed,
  type EmbedProvider,
  type SharePlatform,
  type ShareTarget,
  type SmartEmbedResult,
} from './embedAndShare';

export type FileKind =
  | 'pdf'
  | 'image'
  | 'document'
  | 'spreadsheet'
  | 'presentation'
  | 'archive'
  | 'audio'
  | 'video'
  | 'other';

export interface FileInspectionResult {
  mode: 'vault' | 'download';
  isValid: boolean;
  safeUrl: string | null;
  fileName: string;
  extension: string | null;
  kind: FileKind;
  mimeType: string | null;
  sizeLabel: string | null;
  vaultDocId: string | null;
  pageCount: number | null;
  watermarkText: string | null;
}

const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/g;
const SAFE_RELATIVE_FILE_PREFIX_RE = /^(?:\/assets\/|\.\/assets\/|\/media\/)/;

function stripControlChars(value: string): string {
  return value.replace(CONTROL_CHAR_RE, '').trim();
}

function isHttpUrl(parsed: URL): boolean {
  const proto = parsed.protocol.toLowerCase();
  return proto === 'https:' || proto === 'http:';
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
  if (parts.length <= 1) {
    return `${escapeRfcText(fullName.trim())};;;;`;
  }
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

  if (contact.organization?.trim()) {
    lines.push(`ORG:${escapeRfcText(contact.organization.trim())}`);
  }
  if (contact.role?.trim()) {
    lines.push(`TITLE:${escapeRfcText(contact.role.trim())}`);
  }
  if (contact.email?.trim()) {
    lines.push(`EMAIL;TYPE=INTERNET:${stripControlChars(contact.email)}`);
  }
  if (contact.phone?.trim()) {
    lines.push(`TEL;TYPE=CELL:${stripControlChars(contact.phone)}`);
  }
  if (contact.location?.trim()) {
    lines.push(`ADR;TYPE=HOME:;;${escapeRfcText(contact.location.trim())};;;;`);
  }
  if (contact.website) {
    const safeWebsite = sanitizeExternalUrl(contact.website);
    if (safeWebsite) {
      lines.push(`URL:${safeWebsite}`);
    }
  }
  if (contact.note?.trim()) {
    lines.push(`NOTE:${escapeRfcText(contact.note.trim())}`);
  }

  lines.push('END:VCARD');
  return `${lines.join('\r\n')}\r\n`;
}

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

function formatIcsUtc(date: Date): string {
  return (
    `${date.getUTCFullYear()}` +
    `${pad2(date.getUTCMonth() + 1)}` +
    `${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}` +
    `${pad2(date.getUTCMinutes())}` +
    `${pad2(date.getUTCSeconds())}Z`
  );
}

function buildDeterministicUid(title: string, startIso: string): string {
  let hash = 2166136261;
  const input = `${title}|${startIso}`;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `${slug || 'event'}-${hex}@ths04.id.vn`;
}

export function generateIcsCalendar(event: EventMeta, title: string): string {
  const startDate = new Date(event.startsAt);
  if (Number.isNaN(startDate.getTime())) {
    throw new Error('Invalid event start date');
  }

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

  if (event.venue?.trim()) {
    lines.push(`LOCATION:${escapeRfcText(event.venue.trim())}`);
  }
  if (primaryUrl) {
    lines.push(`URL:${primaryUrl}`);
  }

  const descriptionParts: string[] = [];
  if (rsvpUrl) {
    descriptionParts.push(`RSVP: ${rsvpUrl}`);
  }
  if (locationUrl && locationUrl !== rsvpUrl) {
    descriptionParts.push(`Location: ${locationUrl}`);
  }
  if (descriptionParts.length > 0) {
    lines.push(`DESCRIPTION:${escapeRfcText(descriptionParts.join('\n'))}`);
  }

  lines.push('END:VEVENT', 'END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function formatCountdown(
  isoDate: string,
  now: Date = new Date(),
): { isPast: boolean; label: string } {
  const targetMs = Date.parse(isoDate);
  if (Number.isNaN(targetMs)) {
    return { isPast: false, label: 'Invalid date' };
  }

  const nowMs = Number.isNaN(now.getTime()) ? Date.now() : now.getTime();
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return { isPast: true, label: 'Started' };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) {
    return { isPast: false, label: `${days}d ${hours}h ${minutes}m ${seconds}s` };
  }
  if (hours > 0) {
    return { isPast: false, label: `${hours}h ${minutes}m ${seconds}s` };
  }
  return { isPast: false, label: `${minutes}m ${seconds}s` };
}

const OOXML = 'application/vnd.openxmlformats-officedocument.';
const ODF = 'application/vnd.oasis.opendocument.';
const EXTENSION_MIME_MAP: Record<string, { kind: FileKind; mime: string }> = {
  pdf: { kind: 'pdf', mime: 'application/pdf' },
  png: { kind: 'image', mime: 'image/png' },
  jpg: { kind: 'image', mime: 'image/jpeg' },
  jpeg: { kind: 'image', mime: 'image/jpeg' },
  webp: { kind: 'image', mime: 'image/webp' },
  gif: { kind: 'image', mime: 'image/gif' },
  avif: { kind: 'image', mime: 'image/avif' },
  doc: { kind: 'document', mime: 'application/msword' },
  docx: { kind: 'document', mime: `${OOXML}wordprocessingml.document` },
  txt: { kind: 'document', mime: 'text/plain' },
  md: { kind: 'document', mime: 'text/markdown' },
  rtf: { kind: 'document', mime: 'application/rtf' },
  odt: { kind: 'document', mime: `${ODF}text` },
  xls: { kind: 'spreadsheet', mime: 'application/vnd.ms-excel' },
  xlsx: { kind: 'spreadsheet', mime: `${OOXML}spreadsheetml.sheet` },
  csv: { kind: 'spreadsheet', mime: 'text/csv' },
  tsv: { kind: 'spreadsheet', mime: 'text/tab-separated-values' },
  ods: { kind: 'spreadsheet', mime: `${ODF}spreadsheet` },
  ppt: { kind: 'presentation', mime: 'application/vnd.ms-powerpoint' },
  pptx: { kind: 'presentation', mime: `${OOXML}presentationml.presentation` },
  odp: { kind: 'presentation', mime: `${ODF}presentation` },
  zip: { kind: 'archive', mime: 'application/zip' },
  tar: { kind: 'archive', mime: 'application/x-tar' },
  gz: { kind: 'archive', mime: 'application/gzip' },
  '7z': { kind: 'archive', mime: 'application/x-7z-compressed' },
  rar: { kind: 'archive', mime: 'application/vnd.rar' },
  mp3: { kind: 'audio', mime: 'audio/mpeg' },
  wav: { kind: 'audio', mime: 'audio/wav' },
  ogg: { kind: 'audio', mime: 'audio/ogg' },
  flac: { kind: 'audio', mime: 'audio/flac' },
  m4a: { kind: 'audio', mime: 'audio/mp4' },
  mp4: { kind: 'video', mime: 'video/mp4' },
  webm: { kind: 'video', mime: 'video/webm' },
  mov: { kind: 'video', mime: 'video/quicktime' },
};

function sanitizeDownloadUrl(raw: string): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) {
    return null;
  }
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\') || trimmed.includes('\\')) {
    return null;
  }
  if (SAFE_RELATIVE_FILE_PREFIX_RE.test(trimmed)) {
    let decoded = trimmed;
    try {
      decoded = decodeURIComponent(trimmed);
    } catch {
      return null;
    }
    if (decoded.includes('\\') || /[\u0000-\u001F\u007F]/.test(decoded)) {
      return null;
    }
    const cleanPath = decoded.split('?')[0]?.split('#')[0] ?? decoded;
    return cleanPath.split('/').some((seg) => seg === '..') ? null : trimmed;
  }

  const external = sanitizeExternalUrl(trimmed);
  if (!external) {
    return null;
  }
  try {
    const parsed = new URL(external);
    return isHttpUrl(parsed) ? external : null;
  } catch {
    return null;
  }
}

function extractPathBasename(url: string): string | null {
  const withoutQuery = url.split('?')[0]?.split('#')[0] ?? url;
  const segments = withoutQuery.split('/').filter(Boolean);
  const last = segments[segments.length - 1];
  if (!last) {
    return null;
  }
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

function extractExtension(nameOrUrl: string | null): string | null {
  if (!nameOrUrl) {
    return null;
  }
  const clean = nameOrUrl.split('?')[0]?.split('#')[0] ?? nameOrUrl;
  const lastSegment = clean.split('/').pop() ?? clean;
  const dotIdx = lastSegment.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === lastSegment.length - 1) {
    return null;
  }
  const ext = lastSegment.slice(dotIdx + 1).toLowerCase();
  return /^[a-z0-9]{1,10}$/.test(ext) ? ext : null;
}

function inferKindFromMime(mimeType: string | null | undefined): FileKind {
  if (!mimeType) {
    return 'other';
  }
  const lower = mimeType.toLowerCase();
  if (lower === 'application/pdf') return 'pdf';
  if (lower.startsWith('image/')) return 'image';
  if (lower.startsWith('audio/')) return 'audio';
  if (lower.startsWith('video/')) return 'video';
  if (lower.includes('spreadsheet') || lower.includes('excel') || lower === 'text/csv') {
    return 'spreadsheet';
  }
  if (lower.includes('presentation') || lower.includes('powerpoint')) {
    return 'presentation';
  }
  if (lower.includes('zip') || lower.includes('tar') || lower.includes('compressed')) {
    return 'archive';
  }
  if (lower.includes('word') || lower.startsWith('text/')) {
    return 'document';
  }
  return 'other';
}

export function inspectFileUrl(
  url: string,
  explicitMeta?: FileMeta,
): FileInspectionResult {
  if (explicitMeta?.mode === 'vault') {
    const vaultDocId = explicitMeta.vaultDocId?.trim() || null;
    const extension = extractExtension(explicitMeta.fileName);
    const extMeta = extension ? EXTENSION_MIME_MAP[extension] : undefined;
    const mimeType = explicitMeta.mimeType?.trim() || extMeta?.mime || null;
    const kind = extMeta?.kind ?? inferKindFromMime(mimeType);

    return {
      mode: 'vault',
      isValid: vaultDocId !== null,
      safeUrl: null,
      fileName: explicitMeta.fileName.trim() || 'Vault Document',
      extension,
      kind,
      mimeType,
      sizeLabel: explicitMeta.sizeLabel?.trim() || null,
      vaultDocId,
      pageCount: explicitMeta.pageCount ?? null,
      watermarkText: explicitMeta.watermarkText?.trim() || null,
    };
  }

  const candidateUrl = explicitMeta?.downloadUrl ?? url;
  const safeUrl = sanitizeDownloadUrl(candidateUrl);
  const urlBasename = safeUrl ? extractPathBasename(safeUrl) : null;
  const fileName = explicitMeta?.fileName?.trim() || urlBasename || 'download';
  const extension =
    extractExtension(urlBasename) ?? extractExtension(explicitMeta?.fileName ?? null);
  const extMeta = extension ? EXTENSION_MIME_MAP[extension] : undefined;
  const mimeType = explicitMeta?.mimeType?.trim() || extMeta?.mime || null;
  const kind = extMeta?.kind ?? inferKindFromMime(mimeType);

  return {
    mode: 'download',
    isValid: safeUrl !== null,
    safeUrl,
    fileName,
    extension,
    kind,
    mimeType,
    sizeLabel: explicitMeta?.sizeLabel?.trim() || null,
    vaultDocId: null,
    pageCount: null,
    watermarkText: null,
  };
}
