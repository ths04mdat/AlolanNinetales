import { useCallback, useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, RefreshCw, Sparkles, Trash2, Upload } from 'lucide-react';
import { getDefaultResshaIdForItem } from '../../data/resshaCatalog';
import {
  ACTION_TYPES,
  CONTENT_TYPES,
  sanitizeExternalUrl,
} from '../../lib/configValidation';
import { detectSmartEmbed, inspectFileUrl, type FilePreviewKind } from '../../lib/contentUtils';
import {
  CONNECTABLE_PLATFORMS,
  extractSocialFromUrl,
  normalizeSocialHandle,
  normalizeSocialPlatform,
  verifyAndFetchConnection,
} from '../../lib/socialSync';
import type {
  CommerceMeta,
  ContactMeta,
  EventMeta,
  FileMeta,
  LinkActionType,
  LinkItem,
  MediaItem,
  ProfileCardMeta,
} from '../../types/config';
import { CheckIcon, SUPPORTED_PLATFORM_NAMES } from '../icons/BrandIcons';
import { DisplayModePicker } from './DisplayModePicker';
import { ResshaPicker } from './ResshaPicker';
import { UrlValidationHint, isUrlInputInvalid } from './UrlValidationHint';

export interface StudioItemEditorProps {
  item: LinkItem;
  onChange: (updated: LinkItem) => void;
  onToast?: (message: string) => void;
}

const MAX_INLINE_FILE_BYTES = 250 * 1024;
const SAFE_RASTER_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const CONTENT_ICON_NAMES = [
  'commerce',
  'phone',
  'calendar',
  'audio',
  'video',
  'image',
  'link',
  'text',
  'crest',
] as const;

const STUDIO_ICON_OPTIONS: readonly string[] = Array.from(
  new Set<string>([...SUPPORTED_PLATFORM_NAMES, ...CONTENT_ICON_NAMES]),
);

const SUPPORTED_ICON_SET = new Set<string>(STUDIO_ICON_OPTIONS);

const INPUT_CLASS =
  'w-full rounded-xl border border-[var(--color-border-default)] bg-white px-3 py-2 text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/55 focus:outline-none focus:border-[var(--color-focus-ring)]';
const LABEL_CLASS = 'block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1';

interface SmallImageChoiceState {
  dataUrl: string;
  repoPath: string;
  fileName: string;
  extension: string;
  sizeLabel: string;
  previewKind: FilePreviewKind;
  mode: 'data' | 'repo';
}

interface RepoFileReminderState {
  repoPath: string;
  fileName: string;
  sizeLabel: string;
  reason: 'size' | 'type' | 'choice';
}

let mediaIdCounter = 0;

function nextMediaId(): string {
  mediaIdCounter += 1;
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `media-${globalThis.crypto.randomUUID().slice(0, 8)}`;
  }
  return `media-${Date.now().toString(36)}-${mediaIdCounter}`;
}

function formatFileSizeLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function moveEntry<T>(list: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (toIndex < 0 || toIndex >= list.length || fromIndex === toIndex) {
    return [...list];
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

function cleanMediaForConfig(entries: readonly MediaItem[]): MediaItem[] | undefined {
  const valid = entries
    .filter((entry) => entry.imageUrl.trim().length > 0)
    .map((entry) => ({
      ...(entry.id ? { id: entry.id } : {}),
      imageUrl: entry.imageUrl.trim(),
      ...(entry.caption?.trim() ? { caption: entry.caption.trim() } : {}),
      ...(entry.url?.trim() ? { url: entry.url.trim() } : {}),
    }));
  return valid.length > 0 ? valid : undefined;
}

function CommerceMetaFields({
  meta,
  onUpdate,
}: {
  meta?: CommerceMeta;
  onUpdate: (next: CommerceMeta) => void;
}) {
  const priceId = useId();
  const origId = useId();
  const currencyId = useId();
  const tagId = useId();
  const ctaId = useId();
  const qrId = useId();
  const descId = useId();
  const qrErrorId = useId();
  const current = meta ?? {};
  const qrInvalid = isUrlInputInvalid(current.qrImageUrl);

  return (
    <div className="rounded-2xl border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 p-3 space-y-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
        Commerce & Product Details
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label htmlFor={priceId} className={LABEL_CLASS}>Price</label>
          <input
            id={priceId}
            type="text"
            value={current.price ?? ''}
            onChange={(e) => onUpdate({ ...current, price: e.target.value })}
            placeholder="199.000"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={origId} className={LABEL_CLASS}>Original price</label>
          <input
            id={origId}
            type="text"
            value={current.originalPrice ?? ''}
            onChange={(e) => onUpdate({ ...current, originalPrice: e.target.value })}
            placeholder="249.000₫"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={currencyId} className={LABEL_CLASS}>Currency</label>
          <input
            id={currencyId}
            type="text"
            value={current.currency ?? ''}
            onChange={(e) => onUpdate({ ...current, currency: e.target.value })}
            placeholder="₫ or $"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={tagId} className={LABEL_CLASS}>Badge tag</label>
          <input
            id={tagId}
            type="text"
            value={current.tag ?? ''}
            onChange={(e) => onUpdate({ ...current, tag: e.target.value })}
            placeholder="New / Sale / Digital"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={ctaId} className={LABEL_CLASS}>Button CTA</label>
          <input
            id={ctaId}
            type="text"
            value={current.ctaLabel ?? ''}
            onChange={(e) => onUpdate({ ...current, ctaLabel: e.target.value })}
            placeholder="Buy now"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={qrId} className={LABEL_CLASS}>Payment QR image URL</label>
          <input
            id={qrId}
            type="text"
            value={current.qrImageUrl ?? ''}
            aria-invalid={qrInvalid || undefined}
            aria-describedby={qrInvalid ? qrErrorId : undefined}
            onChange={(e) => onUpdate({ ...current, qrImageUrl: e.target.value })}
            placeholder="./assets/media/qr.png"
            className={INPUT_CLASS}
          />
          <UrlValidationHint id={qrErrorId} value={current.qrImageUrl} />
        </div>
      </div>
      <div>
        <label htmlFor={descId} className={LABEL_CLASS}>Product description</label>
        <textarea
          id={descId}
          rows={2}
          value={current.description ?? ''}
          onChange={(e) => onUpdate({ ...current, description: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
    </div>
  );
}

function ContactMetaFields({
  meta,
  onUpdate,
}: {
  meta?: ContactMeta;
  onUpdate: (next: ContactMeta) => void;
}) {
  const nameId = useId();
  const roleId = useId();
  const orgId = useId();
  const emailId = useId();
  const phoneId = useId();
  const websiteId = useId();
  const copyValId = useId();
  const copyLabelId = useId();
  const noteId = useId();
  const websiteErrorId = useId();
  const current = meta ?? {};
  const websiteInvalid = isUrlInputInvalid(current.website);

  return (
    <div className="rounded-2xl border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 p-3 space-y-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
        Contact & vCard (.vcf) Details
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label htmlFor={nameId} className={LABEL_CLASS}>Full name</label>
          <input
            id={nameId}
            type="text"
            value={current.name ?? ''}
            onChange={(e) => onUpdate({ ...current, name: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={roleId} className={LABEL_CLASS}>Role / Title</label>
          <input
            id={roleId}
            type="text"
            value={current.role ?? ''}
            onChange={(e) => onUpdate({ ...current, role: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={orgId} className={LABEL_CLASS}>Organization</label>
          <input
            id={orgId}
            type="text"
            value={current.org ?? ''}
            onChange={(e) => onUpdate({ ...current, org: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={emailId} className={LABEL_CLASS}>Email</label>
          <input
            id={emailId}
            type="email"
            value={current.email ?? ''}
            onChange={(e) => onUpdate({ ...current, email: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={phoneId} className={LABEL_CLASS}>Phone</label>
          <input
            id={phoneId}
            type="text"
            value={current.phone ?? ''}
            onChange={(e) => onUpdate({ ...current, phone: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={websiteId} className={LABEL_CLASS}>Website</label>
          <input
            id={websiteId}
            type="text"
            value={current.website ?? ''}
            aria-invalid={websiteInvalid || undefined}
            aria-describedby={websiteInvalid ? websiteErrorId : undefined}
            onChange={(e) => onUpdate({ ...current, website: e.target.value })}
            className={INPUT_CLASS}
          />
          <UrlValidationHint id={websiteErrorId} value={current.website} allowContactSchemes />
        </div>
        <div>
          <label htmlFor={copyValId} className={LABEL_CLASS}>1-click copy value</label>
          <input
            id={copyValId}
            type="text"
            value={current.copyValue ?? ''}
            onChange={(e) => onUpdate({ ...current, copyValue: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={copyLabelId} className={LABEL_CLASS}>Copy button label</label>
          <input
            id={copyLabelId}
            type="text"
            value={current.copyLabel ?? ''}
            onChange={(e) => onUpdate({ ...current, copyLabel: e.target.value })}
            placeholder="Copy email"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={noteId} className={LABEL_CLASS}>Note</label>
          <input
            id={noteId}
            type="text"
            value={current.note ?? ''}
            onChange={(e) => onUpdate({ ...current, note: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
      </div>
    </div>
  );
}

function EventMetaFields({
  meta,
  onUpdate,
}: {
  meta?: EventMeta;
  onUpdate: (next: EventMeta) => void;
}) {
  const startId = useId();
  const endId = useId();
  const locId = useId();
  const ctaId = useId();
  const descId = useId();
  const [fallbackIso] = useState(() => new Date().toISOString());
  const current: EventMeta = meta ?? { startIso: fallbackIso };

  // Buffer startIso locally so clearing the field mid-edit does not immediately snap back to "now".
  const [startIsoDraft, setStartIsoDraft] = useState(current.startIso);
  const isEditingStartRef = useRef(false);

  useEffect(() => {
    if (!isEditingStartRef.current && meta?.startIso !== undefined) {
      setStartIsoDraft(meta.startIso);
    }
  }, [meta?.startIso]);

  return (
    <div className="rounded-2xl border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 p-3 space-y-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
        Event & Calendar (.ics) Details
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label htmlFor={startId} className={LABEL_CLASS}>Start date/time (ISO)</label>
          <input
            id={startId}
            type="text"
            value={startIsoDraft}
            onFocus={() => {
              isEditingStartRef.current = true;
            }}
            onChange={(e) => {
              const nextValue = e.target.value;
              setStartIsoDraft(nextValue);
              if (nextValue.trim().length > 0) {
                onUpdate({ ...current, startIso: nextValue });
              }
            }}
            onBlur={() => {
              isEditingStartRef.current = false;
              if (startIsoDraft.trim().length === 0) {
                const restored = current.startIso || new Date().toISOString();
                setStartIsoDraft(restored);
                onUpdate({ ...current, startIso: restored });
              }
            }}
            placeholder="2026-12-25T19:00:00Z"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={endId} className={LABEL_CLASS}>End date/time (ISO, optional)</label>
          <input
            id={endId}
            type="text"
            value={current.endIso ?? ''}
            onChange={(e) => onUpdate({ ...current, endIso: e.target.value })}
            placeholder="2026-12-25T21:00:00Z"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={locId} className={LABEL_CLASS}>Location / Venue</label>
          <input
            id={locId}
            type="text"
            value={current.location ?? ''}
            onChange={(e) => onUpdate({ ...current, location: e.target.value })}
            placeholder="Ho Chi Minh City / Online"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={ctaId} className={LABEL_CLASS}>RSVP button label</label>
          <input
            id={ctaId}
            type="text"
            value={current.ctaLabel ?? ''}
            onChange={(e) => onUpdate({ ...current, ctaLabel: e.target.value })}
            placeholder="RSVP"
            className={INPUT_CLASS}
          />
        </div>
      </div>
      <div>
        <label htmlFor={descId} className={LABEL_CLASS}>Event description</label>
        <textarea
          id={descId}
          rows={2}
          value={current.description ?? ''}
          onChange={(e) => onUpdate({ ...current, description: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
    </div>
  );
}

function FileMetaFields({
  meta,
  onUpdate,
}: {
  meta?: FileMeta;
  onUpdate: (next: FileMeta | undefined) => void;
}) {
  const nameId = useId();
  const extId = useId();
  const sizeId = useId();
  const kindId = useId();
  const current = meta ?? {};

  const emitFileMeta = (next: FileMeta) => {
    const cleaned: FileMeta = {
      ...(next.fileName ? { fileName: next.fileName } : {}),
      ...(next.extension ? { extension: next.extension } : {}),
      ...(next.sizeLabel ? { sizeLabel: next.sizeLabel } : {}),
      ...(next.previewKind ? { previewKind: next.previewKind } : {}),
    };
    onUpdate(Object.keys(cleaned).length > 0 ? cleaned : undefined);
  };

  return (
    <div className="rounded-2xl border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 p-3 space-y-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
        File Metadata
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div>
          <label htmlFor={nameId} className={LABEL_CLASS}>File name</label>
          <input
            id={nameId}
            type="text"
            value={current.fileName ?? ''}
            onChange={(e) => emitFileMeta({ ...current, fileName: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={extId} className={LABEL_CLASS}>Extension</label>
          <input
            id={extId}
            type="text"
            value={current.extension ?? ''}
            onChange={(e) => emitFileMeta({ ...current, extension: e.target.value })}
            placeholder="pdf"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={sizeId} className={LABEL_CLASS}>Size label</label>
          <input
            id={sizeId}
            type="text"
            value={current.sizeLabel ?? ''}
            onChange={(e) => emitFileMeta({ ...current, sizeLabel: e.target.value })}
            placeholder="1.2 MB"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={kindId} className={LABEL_CLASS}>Preview kind</label>
          <select
            id={kindId}
            value={current.previewKind ?? ''}
            onChange={(e) => {
              const raw = e.target.value;
              emitFileMeta({
                ...current,
                previewKind: raw ? (raw as FilePreviewKind) : undefined,
              });
            }}
            className={INPUT_CLASS}
          >
            <option value="">Auto (from URL)</option>
            <option value="pdf">pdf</option>
            <option value="audio">audio</option>
            <option value="video">video</option>
            <option value="image">image</option>
            <option value="text">text</option>
            <option value="download">download</option>
          </select>
        </div>
      </div>
    </div>
  );
}

function ProfileCardMetaFields({
  meta,
  onUpdate,
}: {
  meta?: ProfileCardMeta;
  onUpdate: (next: ProfileCardMeta) => void;
}) {
  const handleId = useId();
  const ctaId = useId();
  const statsId = useId();
  const avatarId = useId();
  const bioId = useId();
  const avatarErrorId = useId();
  const current = meta ?? {};
  const avatarInvalid = isUrlInputInvalid(current.avatarUrl);

  return (
    <div className="rounded-2xl border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 p-3 space-y-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
        Profile Spotlight Card
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label htmlFor={handleId} className={LABEL_CLASS}>Spotlight handle</label>
          <input
            id={handleId}
            type="text"
            value={current.handle ?? ''}
            onChange={(e) => onUpdate({ ...current, handle: e.target.value })}
            placeholder="@handle"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={ctaId} className={LABEL_CLASS}>CTA label</label>
          <input
            id={ctaId}
            type="text"
            value={current.ctaLabel ?? ''}
            onChange={(e) => onUpdate({ ...current, ctaLabel: e.target.value })}
            placeholder="Follow"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={statsId} className={LABEL_CLASS}>Stats line</label>
          <input
            id={statsId}
            type="text"
            value={current.stats ?? ''}
            onChange={(e) => onUpdate({ ...current, stats: e.target.value })}
            placeholder="12.4K followers"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={avatarId} className={LABEL_CLASS}>Spotlight avatar URL</label>
          <input
            id={avatarId}
            type="text"
            value={current.avatarUrl ?? ''}
            aria-invalid={avatarInvalid || undefined}
            aria-describedby={avatarInvalid ? avatarErrorId : undefined}
            onChange={(e) => onUpdate({ ...current, avatarUrl: e.target.value })}
            className={INPUT_CLASS}
          />
          <UrlValidationHint id={avatarErrorId} value={current.avatarUrl} />
        </div>
      </div>
      <div>
        <label htmlFor={bioId} className={LABEL_CLASS}>Spotlight bio</label>
        <input
          id={bioId}
          type="text"
          value={current.bio ?? ''}
          onChange={(e) => onUpdate({ ...current, bio: e.target.value })}
          className={INPUT_CLASS}
        />
      </div>
    </div>
  );
}

/**
 * Full-featured item editor supporting common fields, smart embed detection,
 * local file 250 KB threshold safety handling, all 7 display modes, unlimited mediaItems,
 * and every contentType metadata schema.
 */
export function StudioItemEditor({ item, onChange, onToast }: StudioItemEditorProps) {
  const titleId = useId();
  const subtitleId = useId();
  const urlId = useId();
  const contentTypeId = useId();
  const actionTypeId = useId();
  const iconId = useId();
  const badgeId = useId();
  const thumbId = useId();
  const localFileId = useId();
  const connectPlatformId = useId();
  const connectHandleId = useId();
  const connectAutoSyncId = useId();
  const embedUrlId = useId();
  const embedProviderId = useId();
  const textBodyId = useId();
  const textAlignId = useId();
  const textTintId = useId();
  const urlErrorId = useId();
  const embedUrlErrorId = useId();
  const thumbErrorId = useId();

  const isMountedRef = useRef(true);
  const latestItemRef = useRef(item);
  latestItemRef.current = item;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const handleDisplayModeChange = useCallback((nextMode: LinkItem['displayMode']) => {
    onChangeRef.current({ ...latestItemRef.current, displayMode: nextMode });
  }, []);

  const [localMedia, setLocalMedia] = useState<MediaItem[]>(() => item.mediaItems ?? []);
  const lastEmittedMediaJsonRef = useRef(JSON.stringify(cleanMediaForConfig(item.mediaItems ?? []) ?? []));
  const prevItemIdRef = useRef(item.id);

  const [smallImageChoice, setSmallImageChoice] = useState<SmallImageChoiceState | null>(null);
  const [repoReminder, setRepoReminder] = useState<RepoFileReminderState | null>(null);

  const initialSocialGuess = extractSocialFromUrl(item.url);
  const [connectPlatform, setConnectPlatform] = useState<string>(
    () => item.connectedAccount?.platform || initialSocialGuess?.platform || 'instagram',
  );
  const [connectHandle, setConnectHandle] = useState<string>(
    () => item.connectedAccount?.handle || initialSocialGuess?.handle || '',
  );
  const [connectAutoSync, setConnectAutoSync] = useState<boolean>(
    () => item.connectedAccount?.autoSyncAvatar ?? true,
  );
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectStatus, setConnectStatus] = useState<{ kind: 'ok' | 'error'; message: string } | null>(null);
  const handleEditedRef = useRef(Boolean(item.connectedAccount?.handle));
  const connectAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      connectAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const incomingJson = JSON.stringify(cleanMediaForConfig(item.mediaItems ?? []) ?? []);
    if (prevItemIdRef.current !== item.id) {
      prevItemIdRef.current = item.id;
      lastEmittedMediaJsonRef.current = incomingJson;
      setLocalMedia(item.mediaItems ?? []);
      setSmallImageChoice(null);
      setRepoReminder(null);

      connectAbortRef.current?.abort();
      const guess = extractSocialFromUrl(item.url);
      setConnectPlatform(item.connectedAccount?.platform || guess?.platform || 'instagram');
      setConnectHandle(item.connectedAccount?.handle || guess?.handle || '');
      setConnectAutoSync(item.connectedAccount?.autoSyncAvatar ?? true);
      setIsConnecting(false);
      setConnectStatus(null);
      handleEditedRef.current = Boolean(item.connectedAccount?.handle);
      return;
    }

    if (incomingJson !== lastEmittedMediaJsonRef.current) {
      lastEmittedMediaJsonRef.current = incomingJson;
      setLocalMedia(item.mediaItems ?? []);
    }
  }, [item.id, item.mediaItems, item.url, item.connectedAccount]);

  useEffect(() => {
    if (item.connectedAccount?.confirmed || handleEditedRef.current) return;
    const guess = extractSocialFromUrl(item.url);
    if (guess) {
      setConnectPlatform(guess.platform);
      setConnectHandle(guess.handle);
    }
  }, [item.url, item.connectedAccount?.confirmed]);

  const handleConnectAndImport = async () => {
    const cleanHandle = normalizeSocialHandle(connectHandle);
    const normPlatform = normalizeSocialPlatform(connectPlatform);
    if (!cleanHandle) {
      setConnectStatus({
        kind: 'error',
        message: 'Enter a valid profile handle (e.g. mdatchuyenhoa or ths04mdat).',
      });
      return;
    }

    connectAbortRef.current?.abort();
    const controller = new AbortController();
    connectAbortRef.current = controller;
    setIsConnecting(true);
    setConnectStatus(null);

    try {
      const result = await verifyAndFetchConnection(normPlatform, cleanHandle, controller.signal);
      if (!isMountedRef.current || controller.signal.aborted) return;

      if (!result.ok || !result.avatarUrl) {
        setConnectStatus({
          kind: 'error',
          message: result.note || 'Could not import avatar for that profile.',
        });
        return;
      }

      const current = latestItemRef.current;
      const nextFallback =
        current.fallbackThumbnailUrl ??
        (current.thumbnailUrl && current.thumbnailUrl !== result.avatarUrl
          ? current.thumbnailUrl
          : undefined);

      onChangeRef.current({
        ...current,
        thumbnailUrl: result.avatarUrl,
        ...(nextFallback ? { fallbackThumbnailUrl: nextFallback } : {}),
        connectedAccount: {
          platform: normPlatform,
          handle: cleanHandle,
          confirmed: true,
          autoSyncAvatar: connectAutoSync,
          autoSyncFollowers: false,
          lastSyncedAt: new Date().toISOString(),
          verifiedLabel: 'Confirmed Connected',
        },
      });
      setConnectHandle(cleanHandle);
      setConnectStatus({
        kind: 'ok',
        message: `Confirmed Connected — imported avatar (${result.source}).`,
      });
      onToast?.(`Connected ${normPlatform}/@${cleanHandle} and imported avatar`);
    } finally {
      if (isMountedRef.current && connectAbortRef.current === controller) {
        setIsConnecting(false);
      }
    }
  };

  const commitMediaList = (nextList: MediaItem[]) => {
    setLocalMedia(nextList);
    const cleaned = cleanMediaForConfig(nextList);
    lastEmittedMediaJsonRef.current = JSON.stringify(cleaned ?? []);
    onChange({
      ...latestItemRef.current,
      mediaItems: cleaned,
    });
  };

  const handleLocalFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const cleanName = file.name.trim().replace(/^.*[/\\]/, '') || 'attachment';
    const repoPath = `./assets/files/${cleanName}`;
    const inspected = inspectFileUrl(repoPath);
    const sizeLabel = formatFileSizeLabel(file.size);
    const isSafeRaster = SAFE_RASTER_MIME_TYPES.has(file.type.toLowerCase());

    if (isSafeRaster && file.size < MAX_INLINE_FILE_BYTES && typeof FileReader !== 'undefined') {
      const reader = new FileReader();
      reader.onload = () => {
        if (!isMountedRef.current) return;
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result || sanitizeExternalUrl(result) === null) {
          applyRepoFallback(cleanName, repoPath, sizeLabel, inspected, 'type', isSafeRaster);
          return;
        }

        const choice: SmallImageChoiceState = {
          dataUrl: result,
          repoPath,
          fileName: cleanName,
          extension: inspected.extension,
          sizeLabel,
          previewKind: inspected.previewKind,
          mode: 'data',
        };
        setSmallImageChoice(choice);
        setRepoReminder(null);
        applySmallImageChoice(result, choice);
        onToast?.(`Embedded ${cleanName} (${sizeLabel}) preview`);
      };
      reader.onerror = () => {
        if (!isMountedRef.current) return;
        applyRepoFallback(cleanName, repoPath, sizeLabel, inspected, 'type', isSafeRaster);
      };
      reader.readAsDataURL(file);
      return;
    }

    const reason = file.size >= MAX_INLINE_FILE_BYTES ? 'size' : 'type';
    applyRepoFallback(cleanName, repoPath, sizeLabel, inspected, reason, isSafeRaster);
  };

  const applyRepoFallback = (
    fileName: string,
    repoPath: string,
    sizeLabel: string,
    inspected: ReturnType<typeof inspectFileUrl>,
    reason: 'size' | 'type',
    isSafeRaster: boolean,
  ) => {
    const current = latestItemRef.current;
    const nextFileMeta: FileMeta = {
      fileName,
      extension: inspected.extension,
      sizeLabel,
      previewKind: inspected.previewKind,
    };

    setSmallImageChoice(null);
    setRepoReminder({
      repoPath,
      fileName,
      sizeLabel,
      reason,
    });

    if (current.contentType === 'file' || !isSafeRaster) {
      const safeThumb =
        current.thumbnailUrl && !current.thumbnailUrl.startsWith('data:image/svg+xml')
          ? current.thumbnailUrl
          : undefined;
      onChange({
        ...current,
        contentType: 'file',
        actionType: 'file',
        url: repoPath,
        thumbnailUrl: isSafeRaster ? repoPath : safeThumb,
        fileMeta: nextFileMeta,
      });
    } else {
      onChange({
        ...current,
        thumbnailUrl: repoPath,
      });
    }
  };

  const applySmallImageChoice = (chosenUrl: string, choice: SmallImageChoiceState) => {
    const current = latestItemRef.current;
    if (current.contentType === 'file') {
      onChange({
        ...current,
        url: chosenUrl,
        thumbnailUrl: chosenUrl,
        fileMeta: {
          fileName: choice.fileName,
          extension: choice.extension,
          sizeLabel: choice.sizeLabel,
          previewKind: choice.previewKind,
        },
      });
    } else {
      onChange({
        ...current,
        thumbnailUrl: chosenUrl,
      });
    }
  };

  const switchSmallImageMode = (targetMode: 'data' | 'repo') => {
    if (!smallImageChoice) return;
    const chosenUrl = targetMode === 'data' ? smallImageChoice.dataUrl : smallImageChoice.repoPath;

    setSmallImageChoice({ ...smallImageChoice, mode: targetMode });
    if (targetMode === 'repo') {
      setRepoReminder({
        repoPath: smallImageChoice.repoPath,
        fileName: smallImageChoice.fileName,
        sizeLabel: smallImageChoice.sizeLabel,
        reason: 'choice',
      });
    } else {
      setRepoReminder(null);
    }

    applySmallImageChoice(chosenUrl, smallImageChoice);
  };

  const hasInvalidUrl = isUrlInputInvalid(item.url);
  const hasInvalidEmbedUrl = isUrlInputInvalid(item.embedUrl);
  const hasInvalidThumbUrl = isUrlInputInvalid(item.thumbnailUrl);

  const smartEmbed = item.url ? detectSmartEmbed(item.url) : null;
  const showSmartEmbedPill = Boolean(
    smartEmbed &&
      smartEmbed.provider !== 'web' &&
      (item.actionType !== 'embed' || item.embedUrl !== smartEmbed.embedUrl),
  );

  const isTextOrDivider = item.contentType === 'text' || item.contentType === 'divider';

  return (
    <div className="mt-3 pt-3 border-t border-[rgba(216,198,152,0.55)] space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label htmlFor={titleId} className={LABEL_CLASS}>Title</label>
          <input
            id={titleId}
            type="text"
            value={item.title}
            onChange={(e) => onChange({ ...item, title: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={subtitleId} className={LABEL_CLASS}>Subtitle (optional)</label>
          <input
            id={subtitleId}
            type="text"
            value={item.subtitle ?? ''}
            onChange={(e) => onChange({ ...item, subtitle: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor={contentTypeId} className={LABEL_CLASS}>Content type</label>
          <select
            id={contentTypeId}
            value={item.contentType}
            onChange={(e) => {
              const nextType = e.target.value as LinkItem['contentType'];
              const updated: LinkItem = { ...item, contentType: nextType };
              if (nextType === 'event' && !updated.eventMeta?.startIso) {
                updated.eventMeta = { startIso: new Date().toISOString() };
              }
              onChange(updated);
            }}
            className={INPUT_CLASS}
          >
            {CONTENT_TYPES.map((ct) => (
              <option key={ct} value={ct}>{ct}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={actionTypeId} className={LABEL_CLASS}>Action behavior</label>
          <select
            id={actionTypeId}
            value={item.actionType ?? 'link'}
            onChange={(e) =>
              onChange({ ...item, actionType: e.target.value as LinkActionType })
            }
            className={INPUT_CLASS}
          >
            {ACTION_TYPES.map((at) => (
              <option key={at} value={at}>{at}</option>
            ))}
          </select>
        </div>
      </div>

      {item.contentType !== 'divider' && (
        <div className="space-y-2">
          <div>
            <label htmlFor={urlId} className={LABEL_CLASS}>
              Destination URL {item.contentType === 'text' ? '(optional Learn more link)' : ''}
            </label>
            <input
              id={urlId}
              type="text"
              value={item.url ?? ''}
              aria-invalid={hasInvalidUrl || undefined}
              aria-describedby={hasInvalidUrl ? urlErrorId : undefined}
              onChange={(e) => onChange({ ...item, url: e.target.value })}
              placeholder="https://... or ./assets/files/..."
              className={INPUT_CLASS}
            />
            <UrlValidationHint id={urlErrorId} value={item.url} allowContactSchemes />
          </div>

          {showSmartEmbedPill && smartEmbed && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--primitive-color-ressha-blue-mid)] bg-[var(--color-accent-sky)]/55 px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--primitive-color-ressha-blue-deep)]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{smartEmbed.providerLabel} URL detected — open inside modal player?</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...item,
                    contentType: item.contentType === 'link' ? 'media' : item.contentType,
                    actionType: 'embed',
                    embedUrl: smartEmbed.embedUrl,
                    embedProvider: smartEmbed.providerLabel,
                    platformBadge:
                      item.platformBadge ||
                      (SUPPORTED_ICON_SET.has(smartEmbed.provider)
                        ? smartEmbed.provider
                        : undefined),
                  })
                }
                className="px-3 py-1 rounded-full text-[12px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] transition-colors cursor-pointer"
              >
                Enable {smartEmbed.providerLabel} embed
              </button>
            </div>
          )}
        </div>
      )}

      {(item.actionType === 'embed' || item.contentType === 'media') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label htmlFor={embedUrlId} className={LABEL_CLASS}>Embed iframe URL</label>
            <input
              id={embedUrlId}
              type="text"
              value={item.embedUrl ?? ''}
              aria-invalid={hasInvalidEmbedUrl || undefined}
              aria-describedby={hasInvalidEmbedUrl ? embedUrlErrorId : undefined}
              onChange={(e) => onChange({ ...item, embedUrl: e.target.value })}
              placeholder="https://open.spotify.com/embed/..."
              className={INPUT_CLASS}
            />
            <UrlValidationHint id={embedUrlErrorId} value={item.embedUrl} />
          </div>
          <div>
            <label htmlFor={embedProviderId} className={LABEL_CLASS}>Embed provider label</label>
            <input
              id={embedProviderId}
              type="text"
              value={item.embedProvider ?? ''}
              onChange={(e) => onChange({ ...item, embedProvider: e.target.value })}
              placeholder="Spotify, YouTube, Web..."
              className={INPUT_CLASS}
            />
          </div>
        </div>
      )}

      {!isTextOrDivider && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label htmlFor={iconId} className={LABEL_CLASS}>Monochrome icon</label>
              <select
                id={iconId}
                value={item.icon ?? ''}
                onChange={(e) => onChange({ ...item, icon: e.target.value || undefined })}
                className={INPUT_CLASS}
              >
                <option value="">None (use thumbnail)</option>
                {STUDIO_ICON_OPTIONS.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
                {item.icon && !STUDIO_ICON_OPTIONS.includes(item.icon) && (
                  <option value={item.icon}>{item.icon}</option>
                )}
              </select>
            </div>
            <div>
              <label htmlFor={badgeId} className={LABEL_CLASS}>Platform badge</label>
              <select
                id={badgeId}
                value={item.platformBadge ?? ''}
                onChange={(e) =>
                  onChange({ ...item, platformBadge: e.target.value || undefined })
                }
                className={INPUT_CLASS}
              >
                <option value="">None</option>
                {SUPPORTED_PLATFORM_NAMES.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
                {item.platformBadge &&
                  !(SUPPORTED_PLATFORM_NAMES as readonly string[]).includes(item.platformBadge) && (
                    <option value={item.platformBadge}>{item.platformBadge}</option>
                  )}
              </select>
            </div>
            <div>
              <label htmlFor={thumbId} className={LABEL_CLASS}>Thumbnail URL</label>
              <input
                id={thumbId}
                type="text"
                value={item.thumbnailUrl ?? ''}
                aria-invalid={hasInvalidThumbUrl || undefined}
                aria-describedby={hasInvalidThumbUrl ? thumbErrorId : undefined}
                onChange={(e) => onChange({ ...item, thumbnailUrl: e.target.value })}
                placeholder="./assets/media/..."
                className={INPUT_CLASS}
              />
              <UrlValidationHint id={thumbErrorId} value={item.thumbnailUrl} />
            </div>
          </div>

          <ResshaPicker
            value={item.resshaId}
            hasCustomThumbnail={Boolean(item.thumbnailUrl && item.thumbnailUrl.trim().length > 0)}
            defaultResshaId={getDefaultResshaIdForItem(item)}
            onSelect={(nextRessha) => {
              if (nextRessha === undefined) {
                const { resshaId: _removed, ...rest } = item;
                onChange(rest);
              } else {
                onChange({ ...item, resshaId: nextRessha });
              }
            }}
            onClearCustomThumbnail={() => {
              const { thumbnailUrl: _thumb, fallbackThumbnailUrl: _fallback, ...rest } = item;
              if (rest.connectedAccount) {
                setConnectAutoSync(false);
                onChange({
                  ...rest,
                  connectedAccount: {
                    ...rest.connectedAccount,
                    autoSyncAvatar: false,
                  },
                });
              } else {
                onChange(rest);
              }
            }}
          />

          <div className="rounded-2xl border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={localFileId}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-primary)]"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Local file / image</span>
              </label>
              <span className="text-[11px] text-[var(--ink-secondary)]">
                Raster images &lt; 250 KB can embed preview; larger or non-image files use{' '}
                <code>./assets/files/</code>
              </span>
            </div>
            <input
              id={localFileId}
              type="file"
              onChange={handleLocalFileChange}
              className="block w-full text-[12px] text-[var(--ink-secondary)] file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border file:border-[rgba(216,198,152,0.9)] file:bg-[#FFF8E0] file:text-[12px] file:font-semibold file:text-[var(--ink-primary)] hover:file:bg-[#F6E5AF] cursor-pointer"
            />

            {smallImageChoice && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[rgba(216,198,152,0.8)] bg-[#FFF8E0]/80 px-3 py-2 text-[12px]">
                <span className="text-[var(--ink-primary)]">
                  {smallImageChoice.mode === 'data'
                    ? `Embedded data URL preview (${smallImageChoice.sizeLabel} < 250 KB).`
                    : `Using repo path ${smallImageChoice.repoPath}.`}
                </span>
                <div className="flex items-center gap-2">
                  {smallImageChoice.mode === 'data' ? (
                    <button
                      type="button"
                      onClick={() => switchSmallImageMode('repo')}
                      className="px-2.5 py-1 rounded-full border border-[rgba(216,198,152,0.9)] bg-white text-[11px] font-semibold text-[var(--ink-primary)] hover:bg-[#FFFDF4] cursor-pointer"
                    >
                      Use repo path ({smallImageChoice.repoPath})
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => switchSmallImageMode('data')}
                      className="px-2.5 py-1 rounded-full border border-[rgba(216,198,152,0.9)] bg-white text-[11px] font-semibold text-[var(--ink-primary)] hover:bg-[#FFFDF4] cursor-pointer"
                    >
                      Embed data URL preview
                    </button>
                  )}
                </div>
              </div>
            )}

            {repoReminder && (
              <p
                role="status"
                className="rounded-xl border border-[var(--primitive-color-ressha-blue-mid)] bg-[var(--color-accent-sky)]/55 px-3 py-2 text-[12px] text-[var(--primitive-color-ressha-blue-deep)]"
              >
                {repoReminder.reason === 'size'
                  ? `File is ${repoReminder.sizeLabel} (≥ 250 KB safety limit), so it was linked as ${repoReminder.repoPath}. `
                  : `Set to ${repoReminder.repoPath}. `}
                Copy <strong>{repoReminder.fileName}</strong> into{' '}
                <code>public/assets/files/</code> before committing to GitHub.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] font-semibold text-[var(--ink-primary)]">
                Import Avatar from Profile (Confirmed Connected)
              </p>
              <div className="flex items-center gap-1.5">
                {item.connectedAccount?.confirmed && (
                  <>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--color-accent-sky)]/85 border border-[var(--primitive-color-ressha-blue-mid)] text-[var(--primitive-color-ressha-blue-deep)]">
                      <CheckIcon className="w-3 h-3" aria-hidden="true" />
                      <span>Confirmed Connected</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setConnectStatus(null);
                        onChange({ ...item, connectedAccount: undefined });
                      }}
                      className="px-2 py-0.5 rounded-full text-[11px] font-medium border border-[rgba(216,198,152,0.85)] bg-white text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                    >
                      Disconnect
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr_auto] gap-2 items-end">
              <div>
                <label htmlFor={connectPlatformId} className={LABEL_CLASS}>
                  Connected platform
                </label>
                <select
                  id={connectPlatformId}
                  value={connectPlatform}
                  onChange={(e) => setConnectPlatform(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {CONNECTABLE_PLATFORMS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={connectHandleId} className={LABEL_CLASS}>
                  Connected handle
                </label>
                <input
                  id={connectHandleId}
                  type="text"
                  value={connectHandle}
                  onChange={(e) => {
                    handleEditedRef.current = true;
                    setConnectHandle(e.target.value);
                  }}
                  placeholder="@handle or username"
                  className={INPUT_CLASS}
                />
              </div>
              <button
                type="button"
                disabled={isConnecting}
                onClick={() => void handleConnectAndImport()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isConnecting ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{isConnecting ? 'Connecting…' : 'Connect & Import'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={connectAutoSyncId}
                className="inline-flex items-center gap-2 text-[12px] text-[var(--ink-secondary)] cursor-pointer select-none"
              >
                <input
                  id={connectAutoSyncId}
                  type="checkbox"
                  checked={connectAutoSync}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setConnectAutoSync(checked);
                    if (item.connectedAccount) {
                      onChange({
                        ...item,
                        connectedAccount: {
                          ...item.connectedAccount,
                          autoSyncAvatar: checked,
                        },
                      });
                    }
                  }}
                  className="rounded border-[rgba(216,198,152,0.9)]"
                />
                <span>Auto-sync avatar on refresh</span>
              </label>

              {initialSocialGuess && (
                <button
                  type="button"
                  onClick={() => {
                    handleEditedRef.current = true;
                    setConnectPlatform(initialSocialGuess.platform);
                    setConnectHandle(initialSocialGuess.handle);
                  }}
                  className="text-[11px] font-medium text-[var(--color-focus-ring)] hover:underline cursor-pointer"
                >
                  Use handle from Destination URL (@{initialSocialGuess.handle})
                </button>
              )}
            </div>

            {connectStatus && (
              <p
                role="status"
                className={`rounded-xl px-3 py-1.5 text-[12px] ${
                  connectStatus.kind === 'ok'
                    ? 'border border-[var(--primitive-color-ressha-blue-mid)] bg-[var(--color-accent-sky)]/55 text-[var(--primitive-color-ressha-blue-deep)]'
                    : 'border border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                {connectStatus.message}
              </p>
            )}
          </div>

          <DisplayModePicker
            value={item.displayMode}
            onChange={handleDisplayModeChange}
          />

          <div className="rounded-2xl border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
                Media items ({localMedia.length} · unlimited)
              </p>
              <button
                type="button"
                onClick={() =>
                  commitMediaList([
                    ...localMedia,
                    { id: nextMediaId(), imageUrl: '', caption: '', url: '' },
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[12px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add media item</span>
              </button>
            </div>

            {localMedia.length > 0 && (
              <div className="space-y-2">
                {localMedia.map((media, idx) => (
                  <div
                    key={media.id ?? `media-row-${idx}`}
                    className="rounded-xl border border-[rgba(216,198,152,0.75)] bg-white/90 p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                        Media #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Move media ${idx + 1} up`}
                          disabled={idx === 0}
                          onClick={() => commitMediaList(moveEntry(localMedia, idx, idx - 1))}
                          className="w-7 h-7 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.75)] text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move media ${idx + 1} down`}
                          disabled={idx === localMedia.length - 1}
                          onClick={() => commitMediaList(moveEntry(localMedia, idx, idx + 1))}
                          className="w-7 h-7 rounded-full flex items-center justify-center border border-[rgba(216,198,152,0.75)] text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete media ${idx + 1}`}
                          onClick={() =>
                            commitMediaList(localMedia.filter((_, entryIdx) => entryIdx !== idx))
                          }
                          className="w-7 h-7 rounded-full flex items-center justify-center border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-start">
                      <div className="min-w-0">
                        <input
                          type="text"
                          aria-label={`Media ${idx + 1} image URL`}
                          aria-invalid={isUrlInputInvalid(media.imageUrl) || undefined}
                          value={media.imageUrl}
                          onChange={(e) => {
                            const next = localMedia.map((m, mIdx) =>
                              mIdx === idx ? { ...m, imageUrl: e.target.value } : m,
                            );
                            commitMediaList(next);
                          }}
                          placeholder="Image URL"
                          className={INPUT_CLASS}
                        />
                        <UrlValidationHint value={media.imageUrl} />
                      </div>
                      <input
                        type="text"
                        aria-label={`Media ${idx + 1} caption`}
                        value={media.caption ?? ''}
                        onChange={(e) => {
                          const next = localMedia.map((m, mIdx) =>
                            mIdx === idx ? { ...m, caption: e.target.value } : m,
                          );
                          commitMediaList(next);
                        }}
                        placeholder="Caption (optional)"
                        className={INPUT_CLASS}
                      />
                      <div className="min-w-0">
                        <input
                          type="text"
                          aria-label={`Media ${idx + 1} link URL`}
                          aria-invalid={isUrlInputInvalid(media.url) || undefined}
                          value={media.url ?? ''}
                          onChange={(e) => {
                            const next = localMedia.map((m, mIdx) =>
                              mIdx === idx ? { ...m, url: e.target.value } : m,
                            );
                            commitMediaList(next);
                          }}
                          placeholder="Item URL (optional)"
                          className={INPUT_CLASS}
                        />
                        <UrlValidationHint value={media.url} allowContactSchemes />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {item.displayMode === 'profile' && !isTextOrDivider && (
        <ProfileCardMetaFields
          meta={item.profileMeta}
          onUpdate={(profileMeta) => onChange({ ...item, profileMeta })}
        />
      )}

      {item.contentType === 'commerce' && (
        <CommerceMetaFields
          meta={item.commerceMeta}
          onUpdate={(commerceMeta) => onChange({ ...item, commerceMeta })}
        />
      )}

      {item.contentType === 'contact' && (
        <ContactMetaFields
          meta={item.contactMeta}
          onUpdate={(contactMeta) => onChange({ ...item, contactMeta })}
        />
      )}

      {item.contentType === 'event' && (
        <EventMetaFields
          key={item.id}
          meta={item.eventMeta}
          onUpdate={(eventMeta) => onChange({ ...item, eventMeta })}
        />
      )}

      {item.contentType === 'file' && (
        <FileMetaFields
          meta={item.fileMeta}
          onUpdate={(fileMeta) => onChange({ ...item, fileMeta })}
        />
      )}

      {item.contentType === 'text' && (
        <div className="rounded-2xl border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 p-3 space-y-2.5">
          <div>
            <label htmlFor={textBodyId} className={LABEL_CLASS}>Text body</label>
            <textarea
              id={textBodyId}
              rows={3}
              value={item.textBody ?? ''}
              onChange={(e) => onChange({ ...item, textBody: e.target.value })}
              placeholder="Write multi-line announcement text or markdown links [label](https://...)"
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor={textAlignId} className={LABEL_CLASS}>Alignment</label>
              <select
                id={textAlignId}
                value={item.textAlign ?? 'left'}
                onChange={(e) =>
                  onChange({ ...item, textAlign: e.target.value as 'left' | 'center' })
                }
                className={INPUT_CLASS}
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
              </select>
            </div>
            <div>
              <label htmlFor={textTintId} className={LABEL_CLASS}>Card tint</label>
              <select
                id={textTintId}
                value={item.textTint ?? 'none'}
                onChange={(e) =>
                  onChange({
                    ...item,
                    textTint: e.target.value as 'none' | 'butter' | 'aurora',
                  })
                }
                className={INPUT_CLASS}
              >
                <option value="none">Default cream</option>
                <option value="butter">Butter tint</option>
                <option value="aurora">Sky Express tint</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
