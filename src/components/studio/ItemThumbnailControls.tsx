import { useEffect, useRef, useState } from 'react';
import { ArrowsClockwise, CheckCircle, Image, UploadSimple, X } from '@phosphor-icons/react';
import type { LinkItem } from '../../../shared/schema';
import {
  StudioAuthError,
  syncStudioAvatars,
  uploadStudioMedia,
  type SyncedAvatarRow,
} from '../../lib/studioApiClient';
import {
  getAvatarPlatformHint,
  isSafeAvatarR2Key,
  resolveAvatarTarget,
} from '../../lib/studioAvatarHelpers';

const BTN_CLASS =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold cursor-pointer';

export interface ItemThumbnailControlsProps {
  item: LinkItem;
  isOpen: boolean;
  onChange: (updater: (prev: LinkItem) => LinkItem) => void;
  onSyncedAvatar?: (row: SyncedAvatarRow) => void;
  onAuthError?: (error: StudioAuthError) => void;
}

export function ItemThumbnailControls({
  item,
  isOpen,
  onChange,
  onSyncedAvatar,
  onAuthError,
}: ItemThumbnailControlsProps) {
  const [isUploadingThumb, setIsUploadingThumb] = useState(false);
  const [isImportingAvatar, setIsImportingAvatar] = useState(false);
  const [avatarFeedback, setAvatarFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const activeItemIdRef = useRef<string | null>(isOpen ? item.id : null);
  const uploadSeqRef = useRef(0);
  const avatarImportSeqRef = useRef(0);
  activeItemIdRef.current = isOpen ? item.id : null;

  useEffect(() => {
    uploadSeqRef.current += 1;
    avatarImportSeqRef.current += 1;
    setAvatarFeedback(null);
    setUploadError(null);
    setIsUploadingThumb(false);
    setIsImportingAvatar(false);
    return () => {
      uploadSeqRef.current += 1;
      avatarImportSeqRef.current += 1;
      activeItemIdRef.current = null;
    };
  }, [isOpen, item.id]);

  const avatarTarget = resolveAvatarTarget(item);
  const avatarPlatformHint = avatarTarget ? getAvatarPlatformHint(avatarTarget.platform) : null;

  const handleThumbUpload = async (file: File | undefined) => {
    if (!file) return;
    const seq = ++uploadSeqRef.current;
    const startedItemId = item.id;
    setUploadError(null);
    setAvatarFeedback(null);
    setIsUploadingThumb(true);
    try {
      const result = await uploadStudioMedia('thumbnail', file);
      if (uploadSeqRef.current !== seq || activeItemIdRef.current !== startedItemId) return;
      onChange((prev) => ({
        ...prev,
        thumbnailUrl: result.url,
        visualMode: prev.visualMode === 'auto' || prev.visualMode === 'motif' ? 'image' : prev.visualMode,
      }));
    } catch (error: unknown) {
      if (uploadSeqRef.current !== seq || activeItemIdRef.current !== startedItemId) return;
      setUploadError(error instanceof Error ? error.message : 'Thumbnail upload failed');
    } finally {
      if (uploadSeqRef.current === seq && activeItemIdRef.current === startedItemId) setIsUploadingThumb(false);
    }
  };

  const handleImportAccountAvatar = async () => {
    if (!avatarTarget || !avatarPlatformHint?.supported) return;
    const seq = ++avatarImportSeqRef.current;
    const startedItemId = item.id;
    setUploadError(null);
    setAvatarFeedback(null);
    setIsImportingAvatar(true);
    try {
      const response = await syncStudioAvatars({ platform: avatarTarget.platform, handle: avatarTarget.handle });
      if (avatarImportSeqRef.current !== seq || activeItemIdRef.current !== startedItemId || response.mode !== 'single') return;
      const row = response.avatar;
      onSyncedAvatar?.(row);
      if ((row.status === 'ok' || row.status === 'stale') && isSafeAvatarR2Key(row.r2Key)) {
        const nextUrl = `/media/${row.r2Key}`;
        onChange((prev) => ({
          ...prev,
          thumbnailUrl: nextUrl,
          fallbackThumbnailUrl: prev.fallbackThumbnailUrl ?? prev.thumbnailUrl,
          visualMode: 'image',
          connectedAccount: {
            platform: row.platform || avatarTarget.platform,
            handle: row.handle || avatarTarget.handle,
            confirmed: true,
            autoSyncAvatar: prev.connectedAccount?.autoSyncAvatar ?? true,
            lastSyncedAt: row.lastChangedAt || prev.connectedAccount?.lastSyncedAt,
            verifiedLabel: prev.connectedAccount?.verifiedLabel,
          },
        }));
        setAvatarFeedback({
          ok: true,
          text: row.status === 'stale'
            ? `Using cached R2 avatar for ${avatarTarget.platform}:${avatarTarget.handle} (${row.errorReason ?? 'upstream unavailable'}).`
            : `Imported avatar from ${avatarTarget.platform}:${avatarTarget.handle} into R2.`,
        });
      } else {
        setUploadError(
          row.errorReason
            ? `Could not import ${avatarTarget.platform}:${avatarTarget.handle} avatar (${row.errorReason}). Upload a thumbnail manually instead.`
            : `Could not import ${avatarTarget.platform}:${avatarTarget.handle} avatar. Upload a thumbnail manually instead.`,
        );
      }
    } catch (error: unknown) {
      if (avatarImportSeqRef.current !== seq || activeItemIdRef.current !== startedItemId) return;
      if (error instanceof StudioAuthError) {
        onAuthError?.(error);
        return;
      }
      setUploadError(error instanceof Error ? error.message : 'Account avatar import failed');
    } finally {
      if (avatarImportSeqRef.current === seq && activeItemIdRef.current === startedItemId) setIsImportingAvatar(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <label htmlFor="item-thumb-upload" className={BTN_CLASS}>
          <UploadSimple className="w-4 h-4 shrink-0" aria-hidden={true} />
          <span>{isUploadingThumb ? 'Uploading thumbnail…' : 'Upload Thumbnail'}</span>
          <input
            id="item-thumb-upload"
            type="file"
            accept="image/webp,image/png,image/jpeg,image/gif"
            className="sr-only"
            onChange={(e) => {
              void handleThumbUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {avatarTarget && (
          <button
            type="button"
            disabled={isImportingAvatar || !avatarPlatformHint?.supported}
            onClick={() => void handleImportAccountAvatar()}
            title={`Import avatar for ${avatarTarget.platform}:${avatarTarget.handle}`}
            className={`${BTN_CLASS} border-[var(--mc-diamond)] text-[var(--mc-diamond)] disabled:opacity-45 disabled:cursor-not-allowed`}
          >
            <ArrowsClockwise className={`w-4 h-4 shrink-0 ${isImportingAvatar ? 'animate-spin' : ''}`} aria-hidden={true} />
            <span>{isImportingAvatar ? 'Importing Avatar…' : `Import Avatar (${avatarTarget.platform})`}</span>
          </button>
        )}
        {item.thumbnailUrl ? (
          <div className="flex items-center gap-2">
            <img src={item.thumbnailUrl} alt="" className="w-9 h-9 rounded-[var(--radius-voxel)] object-cover border border-[var(--chalk-line)]" />
            <span className="mc-mono text-xs text-[var(--chalk-faint)] max-w-[180px] truncate">{item.thumbnailUrl}</span>
            <button type="button" aria-label="Clear thumbnail" onClick={() => onChange((prev) => ({ ...prev, thumbnailUrl: undefined }))} className={BTN_CLASS}>
              <X className="w-4 h-4 shrink-0" aria-hidden={true} />
            </button>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs text-[var(--chalk-faint)]">
            <Image className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>WebP, PNG, JPEG, or GIF</span>
          </span>
        )}
      </div>
      {avatarTarget && avatarPlatformHint?.note && (
        <p className="m-0 text-xs text-[var(--chalk-faint)]">{avatarPlatformHint.note}</p>
      )}
      {avatarFeedback && (
        <p role="status" className={`m-0 text-xs flex items-center gap-1 ${avatarFeedback.ok ? 'text-[var(--mc-emerald)]' : 'text-[var(--mc-redstone)]'}`}>
          <CheckCircle className="w-4 h-4 shrink-0" aria-hidden={true} />
          <span>{avatarFeedback.text}</span>
        </p>
      )}
      {uploadError && <p role="alert" className="m-0 text-xs text-[var(--mc-redstone)]">{uploadError}</p>}
    </>
  );
}
