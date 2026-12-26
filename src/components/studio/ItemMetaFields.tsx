import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FileArrowUp, Plus, Trash, UploadSimple } from '@phosphor-icons/react';
import type {
  CommerceMeta,
  ConnectedAccount,
  ContactMeta,
  EventMeta,
  FileMeta,
  LinkItem,
  MediaItem,
} from '../../../shared/schema';
import { uploadStudioMedia, type VaultDocumentMeta } from '../../lib/studioApiClient';

export interface ItemMetaFieldsProps {
  item: LinkItem;
  vaultDocs: readonly VaultDocumentMeta[];
  onChange: (updater: (prev: LinkItem) => LinkItem) => void;
}

const INPUT_CLASS =
  'min-h-11 w-full px-3 py-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-sm';
const BTN_CLASS =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold cursor-pointer';
const LABEL_CLASS = 'text-xs font-semibold text-[var(--chalk-dust)]';
const opt = (value: string) => (value.trim().length > 0 ? value : undefined);
const formatBytes = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;

function MetaGroup({ title, defaultOpen, children }: { title: string; defaultOpen: boolean; children: ReactNode }) {
  return (
    <details open={defaultOpen} className="rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)] overflow-hidden">
      <summary className="min-h-11 px-3 py-2 flex items-center justify-between cursor-pointer text-sm font-semibold text-[var(--chalk-white)] bg-[var(--chalk-tile)] border-b border-[var(--chalk-line)] list-none">
        <span>{title}</span>
      </summary>
      <div className="p-3 flex flex-col gap-3">{children}</div>
    </details>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={LABEL_CLASS}>{label}</label>
      {children}
    </div>
  );
}

const defaultFileMeta = (prev: LinkItem): FileMeta => ({
  mode: 'download',
  fileName: prev.title.trim() || 'Untitled file',
});
const defaultCommerceMeta = (): CommerceMeta => ({ price: '0', currency: 'USD' });
const defaultContactMeta = (prev: LinkItem): ContactMeta => ({
  fullName: prev.title.trim() || 'Contact',
});
const defaultEventMeta = (): EventMeta => ({ startsAt: new Date().toISOString() });
const defaultConnectedAccount = (prev: LinkItem): ConnectedAccount => ({
  platform: prev.platformBadge?.trim() || 'github',
  handle: 'handle',
  confirmed: false,
  autoSyncAvatar: false,
});

export function ItemMetaFields({ item, vaultDocs, onChange }: ItemMetaFieldsProps) {
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const activeItemIdRef = useRef<string | null>(item.id);
  const uploadSeqRef = useRef(0);
  activeItemIdRef.current = item.id;

  useEffect(() => {
    uploadSeqRef.current += 1;
    setUploadStatus(null);
    setUploadError(null);
    return () => {
      uploadSeqRef.current += 1;
      activeItemIdRef.current = null;
    };
  }, [item.id]);

  const fileMeta: FileMeta = item.fileMeta ?? { mode: 'download', fileName: '' };
  const commerceMeta: CommerceMeta = item.commerceMeta ?? { price: '', currency: 'USD' };
  const contactMeta: ContactMeta = item.contactMeta ?? { fullName: '' };
  const eventMeta: EventMeta = item.eventMeta ?? { startsAt: '' };
  const connected: ConnectedAccount = item.connectedAccount ?? {
    platform: '',
    handle: '',
    confirmed: false,
    autoSyncAvatar: false,
  };
  const mediaItems: readonly MediaItem[] = item.mediaItems ?? [];

  const patchFile = (patch: Partial<FileMeta>) =>
    onChange((prev) => {
      const next = { ...(prev.fileMeta ?? defaultFileMeta(prev)), ...patch };
      return {
        ...prev,
        fileMeta: { ...next, fileName: next.fileName.trim() ? next.fileName : (prev.title.trim() || 'Untitled file') },
      };
    });
  const patchCommerce = (patch: Partial<CommerceMeta>) =>
    onChange((prev) => {
      const next = { ...(prev.commerceMeta ?? defaultCommerceMeta()), ...patch };
      return {
        ...prev,
        commerceMeta: {
          ...next,
          price: next.price.trim() ? next.price : '0',
          currency: next.currency.trim() ? next.currency : 'USD',
        },
      };
    });
  const patchContact = (patch: Partial<ContactMeta>) =>
    onChange((prev) => {
      const next = { ...(prev.contactMeta ?? defaultContactMeta(prev)), ...patch };
      return {
        ...prev,
        contactMeta: { ...next, fullName: next.fullName.trim() ? next.fullName : (prev.title.trim() || 'Contact') },
      };
    });
  const patchEvent = (patch: Partial<EventMeta>) =>
    onChange((prev) => {
      const next = { ...(prev.eventMeta ?? defaultEventMeta()), ...patch };
      return {
        ...prev,
        eventMeta: { ...next, startsAt: next.startsAt.trim() ? next.startsAt : new Date().toISOString() },
      };
    });
  const patchConnected = (patch: Partial<ConnectedAccount>) =>
    onChange((prev) => {
      const next = { ...(prev.connectedAccount ?? defaultConnectedAccount(prev)), ...patch };
      return {
        ...prev,
        connectedAccount: {
          ...next,
          platform: next.platform.trim() ? next.platform : (prev.platformBadge?.trim() || 'github'),
          handle: next.handle.trim() ? next.handle : 'handle',
        },
      };
    });

  const handleVaultDocChange = (rawDocId: string) => {
    const vaultDocId = opt(rawDocId);
    const doc = vaultDocs.find((d) => d.id === vaultDocId);
    onChange((prev) => {
      const base = prev.fileMeta ?? defaultFileMeta(prev);
      const isDefaultName =
        !prev.fileMeta?.fileName?.trim() ||
        prev.fileMeta.fileName === 'Untitled file' ||
        prev.fileMeta.fileName === prev.title.trim();
      return {
        ...prev,
        fileMeta: {
          ...base,
          mode: 'vault',
          vaultDocId,
          fileName: doc && isDefaultName ? doc.title : base.fileName,
          watermarkText: doc && !prev.fileMeta?.watermarkText?.trim() ? doc.watermarkText : base.watermarkText,
          pageCount: doc ? doc.pageCount : base.pageCount,
        },
      };
    });
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    const seq = ++uploadSeqRef.current;
    const startedItemId = item.id;
    setUploadError(null);
    setUploadStatus('Uploading file…');
    try {
      const result = await uploadStudioMedia('file', file);
      if (uploadSeqRef.current !== seq || activeItemIdRef.current !== startedItemId) return;
      onChange((prev) => {
        const base = prev.fileMeta ?? defaultFileMeta(prev);
        const keepExistingName =
          Boolean(prev.fileMeta?.fileName?.trim()) && prev.fileMeta?.fileName !== 'Untitled file';
        return {
          ...prev,
          fileMeta: {
            ...base,
            mode: 'download',
            downloadUrl: result.url,
            fileName: keepExistingName ? base.fileName : (file.name.trim() || base.fileName),
            sizeLabel: base.sizeLabel?.trim() ? base.sizeLabel : formatBytes(result.size || file.size),
          },
        };
      });
      setUploadStatus(`Uploaded ${file.name}`);
    } catch (error: unknown) {
      if (uploadSeqRef.current !== seq || activeItemIdRef.current !== startedItemId) return;
      setUploadStatus(null);
      setUploadError(error instanceof Error ? error.message : 'File upload failed');
    }
  };

  const handleMediaItemUpload = async (mediaId: string, file: File | undefined) => {
    if (!file) return;
    const seq = ++uploadSeqRef.current;
    const startedItemId = item.id;
    setUploadError(null);
    setUploadStatus('Uploading gallery image…');
    try {
      const result = await uploadStudioMedia('thumbnail', file);
      if (uploadSeqRef.current !== seq || activeItemIdRef.current !== startedItemId) return;
      onChange((prev) => ({
        ...prev,
        mediaItems: (prev.mediaItems ?? []).map((entry) => (entry.id === mediaId ? { ...entry, imageUrl: result.url } : entry)),
      }));
      setUploadStatus(`Uploaded ${file.name}`);
    } catch (error: unknown) {
      if (uploadSeqRef.current !== seq || activeItemIdRef.current !== startedItemId) return;
      setUploadStatus(null);
      setUploadError(error instanceof Error ? error.message : 'Gallery image upload failed');
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {uploadStatus && <p role="status" className="m-0 text-xs text-[var(--mc-emerald)]">{uploadStatus}</p>}
      {uploadError && <p role="alert" className="m-0 text-xs text-[var(--mc-redstone)]">{uploadError}</p>}

      <MetaGroup title="File & Vault Metadata" defaultOpen={item.contentType === 'file' || Boolean(item.fileMeta)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field id="meta-file-mode" label="File Mode">
            <select id="meta-file-mode" value={fileMeta.mode} onChange={(e) => patchFile({ mode: e.target.value as 'download' | 'vault' })} className={INPUT_CLASS}>
              <option value="download">Direct Download</option>
              <option value="vault">Redacted Vault</option>
            </select>
          </Field>
          <Field id="meta-file-name" label="File Name">
            <input id="meta-file-name" type="text" value={fileMeta.fileName} onChange={(e) => patchFile({ fileName: e.target.value })} className={INPUT_CLASS} />
          </Field>
          <Field id="meta-file-size" label="Size Label">
            <input id="meta-file-size" type="text" placeholder="e.g. 2.4 MB" value={fileMeta.sizeLabel ?? ''} onChange={(e) => patchFile({ sizeLabel: opt(e.target.value) })} className={INPUT_CLASS} />
          </Field>
          <Field id="meta-file-watermark" label="Watermark Text">
            <input id="meta-file-watermark" type="text" value={fileMeta.watermarkText ?? ''} onChange={(e) => patchFile({ watermarkText: opt(e.target.value) })} className={INPUT_CLASS} />
          </Field>
        </div>
        {fileMeta.mode === 'vault' ? (
          <Field id="meta-vault-doc" label="Vault Document">
            <select id="meta-vault-doc" value={fileMeta.vaultDocId ?? ''} onChange={(e) => handleVaultDocChange(e.target.value)} className={INPUT_CLASS}>
              <option value="">Select a vault document…</option>
              {vaultDocs.map((doc) => <option key={doc.id} value={doc.id}>{doc.title} ({doc.pageCount}p)</option>)}
            </select>
          </Field>
        ) : (
          <div className="flex flex-col gap-2">
            <Field id="meta-download-url" label="Download URL">
              <input id="meta-download-url" type="url" value={fileMeta.downloadUrl ?? ''} onChange={(e) => patchFile({ downloadUrl: opt(e.target.value) })} className={INPUT_CLASS} />
            </Field>
            <label htmlFor="meta-file-upload" className={`${BTN_CLASS} self-start`}>
              <FileArrowUp className="w-4 h-4 shrink-0" aria-hidden={true} />
              <span>Upload File to R2</span>
              <input id="meta-file-upload" type="file" className="sr-only" onChange={(e) => { void handleFileUpload(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
          </div>
        )}
      </MetaGroup>

      <MetaGroup title="Commerce Metadata" defaultOpen={item.contentType === 'commerce' || Boolean(item.commerceMeta)}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field id="meta-com-price" label="Price"><input id="meta-com-price" type="text" value={commerceMeta.price} onChange={(e) => patchCommerce({ price: e.target.value })} className={INPUT_CLASS} /></Field>
          <Field id="meta-com-orig" label="Original Price"><input id="meta-com-orig" type="text" value={commerceMeta.originalPrice ?? ''} onChange={(e) => patchCommerce({ originalPrice: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
          <Field id="meta-com-currency" label="Currency"><input id="meta-com-currency" type="text" value={commerceMeta.currency} onChange={(e) => patchCommerce({ currency: e.target.value })} className={INPUT_CLASS} /></Field>
          <Field id="meta-com-badge" label="Commerce Badge"><input id="meta-com-badge" type="text" value={commerceMeta.badge ?? ''} onChange={(e) => patchCommerce({ badge: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
          <Field id="meta-com-cta" label="Checkout CTA Label"><input id="meta-com-cta" type="text" value={commerceMeta.ctaLabel ?? ''} onChange={(e) => patchCommerce({ ctaLabel: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
          <Field id="meta-com-url" label="Checkout URL"><input id="meta-com-url" type="url" value={commerceMeta.checkoutUrl ?? ''} onChange={(e) => patchCommerce({ checkoutUrl: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
        </div>
      </MetaGroup>

      <MetaGroup title="Contact vCard Metadata" defaultOpen={item.contentType === 'contact' || Boolean(item.contactMeta)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field id="meta-ct-name" label="Full Name"><input id="meta-ct-name" type="text" value={contactMeta.fullName} onChange={(e) => patchContact({ fullName: e.target.value })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ct-email" label="Email"><input id="meta-ct-email" type="email" value={contactMeta.email ?? ''} onChange={(e) => patchContact({ email: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ct-phone" label="Phone"><input id="meta-ct-phone" type="tel" value={contactMeta.phone ?? ''} onChange={(e) => patchContact({ phone: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ct-org" label="Organization"><input id="meta-ct-org" type="text" value={contactMeta.organization ?? ''} onChange={(e) => patchContact({ organization: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ct-role" label="Role"><input id="meta-ct-role" type="text" value={contactMeta.role ?? ''} onChange={(e) => patchContact({ role: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ct-loc" label="Location"><input id="meta-ct-loc" type="text" value={contactMeta.location ?? ''} onChange={(e) => patchContact({ location: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ct-web" label="Website"><input id="meta-ct-web" type="url" value={contactMeta.website ?? ''} onChange={(e) => patchContact({ website: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ct-note" label="Note"><input id="meta-ct-note" type="text" value={contactMeta.note ?? ''} onChange={(e) => patchContact({ note: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
        </div>
      </MetaGroup>

      <MetaGroup title="Event Metadata" defaultOpen={item.contentType === 'event' || Boolean(item.eventMeta)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field id="meta-ev-start" label="Starts At (ISO)"><input id="meta-ev-start" type="text" placeholder="2027-01-15T18:00:00.000Z" value={eventMeta.startsAt} onChange={(e) => patchEvent({ startsAt: e.target.value })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ev-end" label="Ends At (ISO)"><input id="meta-ev-end" type="text" placeholder="2027-01-15T20:00:00.000Z" value={eventMeta.endsAt ?? ''} onChange={(e) => patchEvent({ endsAt: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ev-venue" label="Venue"><input id="meta-ev-venue" type="text" value={eventMeta.venue ?? ''} onChange={(e) => patchEvent({ venue: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ev-cta" label="Event CTA Label"><input id="meta-ev-cta" type="text" value={eventMeta.ctaLabel ?? ''} onChange={(e) => patchEvent({ ctaLabel: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ev-loc-url" label="Location URL"><input id="meta-ev-loc-url" type="url" value={eventMeta.locationUrl ?? ''} onChange={(e) => patchEvent({ locationUrl: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ev-rsvp" label="RSVP URL"><input id="meta-ev-rsvp" type="url" value={eventMeta.rsvpUrl ?? ''} onChange={(e) => patchEvent({ rsvpUrl: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
        </div>
      </MetaGroup>

      <MetaGroup title="Text & Body" defaultOpen={item.contentType === 'text' || Boolean(item.body)}>
        <Field id="meta-body-text" label="Body Copy">
          <textarea id="meta-body-text" rows={4} value={item.body ?? ''} onChange={(e) => onChange((prev) => ({ ...prev, body: opt(e.target.value) }))} className={INPUT_CLASS} />
        </Field>
      </MetaGroup>

      <MetaGroup title={`Media Gallery (${mediaItems.length}/12)`} defaultOpen={item.contentType === 'media' || mediaItems.length > 0}>
        <button
          type="button"
          disabled={mediaItems.length >= 12}
          onClick={() => onChange((prev) => ({ ...prev, mediaItems: [...(prev.mediaItems ?? []), { id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, imageUrl: '/assets/media/biere-front.jpg', alt: '', caption: '' }] }))}
          className={`${BTN_CLASS} self-start disabled:opacity-50`}
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden={true} />
          <span>Add Media Item</span>
        </button>
        {mediaItems.map((entry, idx) => (
          <div key={entry.id} className="p-2.5 rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-board)] flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="mc-mono text-xs text-[var(--chalk-faint)]">Slide {idx + 1}</span>
              <div className="flex items-center gap-2">
                <label htmlFor={`media-up-${entry.id}`} className={BTN_CLASS}>
                  <UploadSimple className="w-4 h-4 shrink-0" aria-hidden={true} />
                  <span>Upload</span>
                  <input id={`media-up-${entry.id}`} type="file" accept="image/webp,image/png,image/jpeg,image/gif" className="sr-only" onChange={(e) => { void handleMediaItemUpload(entry.id, e.target.files?.[0]); e.target.value = ''; }} />
                </label>
                <button type="button" aria-label={`Remove media slide ${idx + 1}`} onClick={() => onChange((prev) => ({ ...prev, mediaItems: (prev.mediaItems ?? []).filter((m) => m.id !== entry.id) }))} className={BTN_CLASS}>
                  <Trash className="w-4 h-4 shrink-0 text-[var(--mc-redstone)]" aria-hidden={true} />
                </button>
              </div>
            </div>
            <input type="text" aria-label={`Slide ${idx + 1} image URL`} placeholder="Image URL" value={entry.imageUrl} onChange={(e) => onChange((prev) => ({ ...prev, mediaItems: (prev.mediaItems ?? []).map((m) => (m.id === entry.id ? { ...m, imageUrl: e.target.value } : m)) }))} className={INPUT_CLASS} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input type="text" aria-label={`Slide ${idx + 1} alt text`} placeholder="Alt text" value={entry.alt ?? ''} onChange={(e) => onChange((prev) => ({ ...prev, mediaItems: (prev.mediaItems ?? []).map((m) => (m.id === entry.id ? { ...m, alt: opt(e.target.value) } : m)) }))} className={INPUT_CLASS} />
              <input type="text" aria-label={`Slide ${idx + 1} caption`} placeholder="Caption" value={entry.caption ?? ''} onChange={(e) => onChange((prev) => ({ ...prev, mediaItems: (prev.mediaItems ?? []).map((m) => (m.id === entry.id ? { ...m, caption: opt(e.target.value) } : m)) }))} className={INPUT_CLASS} />
            </div>
          </div>
        ))}
      </MetaGroup>

      <MetaGroup title="Connected Account" defaultOpen={item.contentType === 'social' || Boolean(item.connectedAccount)}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field id="meta-ca-platform" label="Platform"><input id="meta-ca-platform" type="text" value={connected.platform} onChange={(e) => patchConnected({ platform: e.target.value })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ca-handle" label="Handle"><input id="meta-ca-handle" type="text" value={connected.handle} onChange={(e) => patchConnected({ handle: e.target.value })} className={INPUT_CLASS} /></Field>
          <Field id="meta-ca-verified" label="Verified Label"><input id="meta-ca-verified" type="text" value={connected.verifiedLabel ?? ''} onChange={(e) => patchConnected({ verifiedLabel: opt(e.target.value) })} className={INPUT_CLASS} /></Field>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={connected.confirmed} onClick={() => patchConnected({ confirmed: !connected.confirmed })} className={`${BTN_CLASS} ${connected.confirmed ? 'border-[var(--mc-emerald)] text-[var(--mc-emerald)]' : ''}`}>
            <span>{connected.confirmed ? 'Confirmed' : 'Unconfirmed'}</span>
          </button>
          <button type="button" aria-pressed={connected.autoSyncAvatar} onClick={() => patchConnected({ autoSyncAvatar: !connected.autoSyncAvatar })} className={`${BTN_CLASS} ${connected.autoSyncAvatar ? 'border-[var(--mc-diamond)] text-[var(--mc-diamond)]' : ''}`}>
            <span>Auto-Sync Avatar: {connected.autoSyncAvatar ? 'On' : 'Off'}</span>
          </button>
        </div>
      </MetaGroup>
    </div>
  );
}
