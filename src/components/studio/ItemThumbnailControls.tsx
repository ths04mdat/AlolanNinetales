import { useEffect, useRef, useState } from 'react';
import { Crop, Image, LinkSimple, UploadSimple, X } from '@phosphor-icons/react';
import type { LinkItem } from '../../../shared/schema';
import {
  StudioAuthError,
  uploadStudioMedia,
  uploadStudioMediaFromUrl,
} from '../../lib/studioApiClient';
import { ImageCropRotateModal } from './ImageCropRotateModal';

const BTN_CLASS =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed';
const INPUT_CLASS =
  'min-h-11 flex-1 min-w-[180px] px-3 py-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-sm';

type UploadSourceMode = 'file' | 'link';

export interface ItemThumbnailControlsProps {
  item: LinkItem;
  isOpen: boolean;
  onChange: (updater: (prev: LinkItem) => LinkItem) => void;
  onAuthError?: (error: StudioAuthError) => void;
}

export function ItemThumbnailControls({
  item,
  isOpen,
  onChange,
  onAuthError,
}: ItemThumbnailControlsProps) {
  const [sourceMode, setSourceMode] = useState<UploadSourceMode>('file');
  const [linkInput, setLinkInput] = useState('');
  const [isUploadingThumb, setIsUploadingThumb] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [cropImageUrl, setCropImageUrl] = useState<string | null>(null);
  const activeItemIdRef = useRef<string | null>(isOpen ? item.id : null);
  const uploadSeqRef = useRef(0);
  activeItemIdRef.current = isOpen ? item.id : null;

  useEffect(() => {
    uploadSeqRef.current += 1;
    setUploadError(null);
    setIsUploadingThumb(false);
    setCropImageUrl(null);
    setLinkInput('');
    return () => {
      uploadSeqRef.current += 1;
      activeItemIdRef.current = null;
    };
  }, [isOpen, item.id]);

  const applyUploadedThumbnail = (url: string, contentType: string) => {
    onChange((prev) => ({
      ...prev,
      thumbnailUrl: url,
      visualMode: prev.visualMode === 'auto' || prev.visualMode === 'motif' ? 'image' : prev.visualMode,
    }));
    if (contentType !== 'image/gif') {
      setCropImageUrl(url);
    }
  };

  const handleThumbUpload = async (file: File | undefined) => {
    if (!file) return;
    const seq = ++uploadSeqRef.current;
    const startedItemId = item.id;
    setUploadError(null);
    setIsUploadingThumb(true);
    try {
      const result = await uploadStudioMedia('thumbnail', file);
      if (uploadSeqRef.current !== seq || activeItemIdRef.current !== startedItemId) return;
      applyUploadedThumbnail(result.url, result.contentType);
    } catch (error: unknown) {
      if (uploadSeqRef.current !== seq || activeItemIdRef.current !== startedItemId) return;
      if (error instanceof StudioAuthError) {
        onAuthError?.(error);
        return;
      }
      setUploadError(error instanceof Error ? error.message : 'Thumbnail upload failed');
    } finally {
      if (uploadSeqRef.current === seq && activeItemIdRef.current === startedItemId) setIsUploadingThumb(false);
    }
  };

  const handleLinkUpload = async () => {
    const trimmed = linkInput.trim();
    if (!trimmed) {
      setUploadError('Enter an HTTPS image URL first.');
      return;
    }
    const seq = ++uploadSeqRef.current;
    const startedItemId = item.id;
    setUploadError(null);
    setIsUploadingThumb(true);
    try {
      const result = await uploadStudioMediaFromUrl(trimmed);
      if (uploadSeqRef.current !== seq || activeItemIdRef.current !== startedItemId) return;
      setLinkInput('');
      applyUploadedThumbnail(result.url, result.contentType);
    } catch (error: unknown) {
      if (uploadSeqRef.current !== seq || activeItemIdRef.current !== startedItemId) return;
      if (error instanceof StudioAuthError) {
        onAuthError?.(error);
        return;
      }
      setUploadError(error instanceof Error ? error.message : 'Failed to import image from link');
    } finally {
      if (uploadSeqRef.current === seq && activeItemIdRef.current === startedItemId) setIsUploadingThumb(false);
    }
  };

  return (
    <div className="flex flex-col gap-2.5 pt-1">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Thumbnail upload source" className="inline-flex items-center gap-1">
          <button
            type="button"
            aria-pressed={sourceMode === 'file'}
            onClick={() => { setSourceMode('file'); setUploadError(null); }}
            className={`min-h-11 px-3 inline-flex items-center gap-1.5 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer ${sourceMode === 'file' ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)]' : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)]'}`}
          >
            <UploadSimple className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>Upload File</span>
          </button>
          <button
            type="button"
            aria-pressed={sourceMode === 'link'}
            onClick={() => { setSourceMode('link'); setUploadError(null); }}
            className={`min-h-11 px-3 inline-flex items-center gap-1.5 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer ${sourceMode === 'link' ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)]' : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)]'}`}
          >
            <LinkSimple className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>Upload Link</span>
          </button>
        </div>

        {sourceMode === 'file' && (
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
        )}
      </div>

      {sourceMode === 'link' && (
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <input
            type="url"
            aria-label="Thumbnail image URL"
            placeholder="https://example.com/avatar.webp"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleLinkUpload();
              }
            }}
            className={INPUT_CLASS}
          />
          <button
            type="button"
            disabled={isUploadingThumb}
            onClick={() => void handleLinkUpload()}
            className={`${BTN_CLASS} shrink-0 border-[var(--mc-diamond)] text-[var(--mc-diamond)]`}
          >
            <LinkSimple className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>{isUploadingThumb ? 'Fetching…' : 'Upload from Link'}</span>
          </button>
        </div>
      )}

      {item.thumbnailUrl ? (
        <div className="flex flex-wrap items-center gap-2">
          <img src={item.thumbnailUrl} alt="" className="w-10 h-10 rounded-[var(--radius-voxel)] object-cover border border-[var(--chalk-line)] shrink-0" />
          <span className="mc-mono text-xs text-[var(--chalk-faint)] max-w-[180px] truncate">{item.thumbnailUrl}</span>
          <button
            type="button"
            onClick={() => setCropImageUrl(item.thumbnailUrl ?? null)}
            className={`${BTN_CLASS} border-[var(--mc-diamond)] text-[var(--mc-diamond)]`}
          >
            <Crop className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>Crop &amp; Rotate</span>
          </button>
          <button
            type="button"
            aria-label="Clear thumbnail"
            onClick={() => onChange((prev) => ({ ...prev, thumbnailUrl: undefined }))}
            className={BTN_CLASS}
          >
            <X className="w-4 h-4 shrink-0" aria-hidden={true} />
          </button>
        </div>
      ) : (
        <span className="inline-flex items-center gap-1 text-xs text-[var(--chalk-faint)]">
          <Image className="w-4 h-4 shrink-0" aria-hidden={true} />
          <span>WebP, PNG, JPEG, or GIF (crop &amp; rotate right after upload)</span>
        </span>
      )}

      {uploadError && <p role="alert" className="m-0 text-xs text-[var(--mc-redstone)]">{uploadError}</p>}

      {cropImageUrl && (
        <ImageCropRotateModal
          isOpen={cropImageUrl !== null}
          imageUrl={cropImageUrl}
          onClose={() => setCropImageUrl(null)}
          onApply={(nextUrl) =>
            onChange((prev) => ({
              ...prev,
              thumbnailUrl: nextUrl,
              visualMode: 'image',
            }))
          }
          onAuthError={onAuthError}
        />
      )}
    </div>
  );
}
