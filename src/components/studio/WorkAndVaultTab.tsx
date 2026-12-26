import { useEffect, useRef, useState } from 'react';
import { Check, Copy, FilePdf, ShieldCheck, Trash, UploadSimple, X } from '@phosphor-icons/react';
import type { SiteConfig, WorkOverrides } from '../../../shared/schema';
import {
  deleteStudioVaultDocument,
  saveStudioVaultDocument,
  type VaultDocumentMeta,
} from '../../lib/studioApiClient';
import {
  DEFAULT_WATERMARK_TEXT,
  flattenRedactedWebpPages,
  rasterizeLocalDocumentToCanvasPages,
  type NormalizedRedactionRect,
} from '../../lib/vaultPdfBaker';
import { VaultRedactionCanvas } from './VaultRedactionCanvas';

export interface WorkAndVaultTabProps {
  config: SiteConfig;
  vaultDocs: readonly VaultDocumentMeta[];
  onChangeConfig: (nextOrUpdater: SiteConfig | ((prev: SiteConfig) => SiteConfig)) => void;
  onVaultDocsChange: (updater: VaultDocumentMeta[] | ((prev: VaultDocumentMeta[]) => VaultDocumentMeta[])) => void;
  rasterizeFn?: (file: File) => Promise<HTMLCanvasElement[]>;
  flattenFn?: (
    canvases: HTMLCanvasElement[],
    redactionsByPage: Record<number, NormalizedRedactionRect[]>,
    watermarkText: string,
  ) => Promise<Blob[]>;
}

const FIELD =
  'min-h-11 w-full px-3 py-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-sm';
const BTN =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const BTN_PRIMARY =
  'min-h-11 min-w-11 px-4 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[1.5px] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const FILE_LABEL =
  `${BTN} focus-within:border-[var(--mc-torch)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--mc-torch)]`;
const LABEL = 'text-xs font-semibold text-[var(--chalk-dust)]';
const H3 = 'm-0 mc-display text-xl text-[var(--chalk-white)]';
const opt = (v: string) => (v.trim().length > 0 ? v : undefined);
const toggleCls = (active: boolean) =>
  `min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer ${
    active
      ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)]'
      : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)] hover:border-[var(--chalk-border)]'
  }`;

export function WorkAndVaultTab({
  config,
  vaultDocs,
  onChangeConfig,
  onVaultDocsChange,
  rasterizeFn = rasterizeLocalDocumentToCanvasPages,
  flattenFn = flattenRedactedWebpPages,
}: WorkAndVaultTabProps) {
  const [canvases, setCanvases] = useState<HTMLCanvasElement[]>([]);
  const [redactionsByPage, setRedactionsByPage] = useState<Record<number, NormalizedRedactionRect[]>>({});
  const [docTitle, setDocTitle] = useState('');
  const [docId, setDocId] = useState('');
  const [watermarkText, setWatermarkText] = useState(DEFAULT_WATERMARK_TEXT);
  const [isRasterizing, setIsRasterizing] = useState(false);
  const [isBaking, setIsBaking] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [vaultStatus, setVaultStatus] = useState<string | null>(null);
  const [vaultError, setVaultError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const opSeqRef = useRef(0);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      opSeqRef.current += 1;
    };
  }, []);

  const work = config.workOverrides;
  const patchWork = (patch: Partial<WorkOverrides>) =>
    onChangeConfig((prev) => ({ ...prev, workOverrides: { ...prev.workOverrides, ...patch } }));

  const hasVi = config.enabledLocales.includes('vi');
  const hasDe = config.enabledLocales.includes('de');

  const clearLocalDraft = () => {
    setCanvases([]);
    setRedactionsByPage({});
    setDocTitle('');
    setDocId('');
    setWatermarkText(DEFAULT_WATERMARK_TEXT);
  };

  const handleDiscardDraft = () => {
    opSeqRef.current += 1;
    setIsRasterizing(false);
    setIsBaking(false);
    setVaultStatus(null);
    setVaultError(null);
    clearLocalDraft();
  };

  const handleSelectDocument = async (file: File | undefined) => {
    if (!file) return;
    const seq = ++opSeqRef.current;
    const suggestedTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    setVaultError(null);
    setVaultStatus('Rasterizing document locally in browser (raw file is never uploaded)…');
    setIsRasterizing(true);
    try {
      const renderedPages = await rasterizeFn(file);
      if (!mountedRef.current || seq !== opSeqRef.current) return;
      if (renderedPages.length === 0) {
        throw new Error('No pages were found in the selected document.');
      }
      setCanvases(renderedPages);
      setRedactionsByPage({});
      setDocTitle(suggestedTitle);
      setDocId('');
      setVaultStatus(`Ready: ${renderedPages.length} ${renderedPages.length === 1 ? 'page' : 'pages'} rasterized locally.`);
    } catch (error: unknown) {
      if (!mountedRef.current || seq !== opSeqRef.current) return;
      setVaultStatus(null);
      setVaultError(error instanceof Error ? error.message : 'Unable to rasterize document.');
    } finally {
      if (mountedRef.current && seq === opSeqRef.current) setIsRasterizing(false);
    }
  };

  const handleBakeAndUpload = async () => {
    const cleanTitle = docTitle.trim();
    if (!cleanTitle) {
      setVaultError('Enter a document title before baking and uploading.');
      return;
    }
    if (canvases.length === 0) return;

    const seq = ++opSeqRef.current;
    const cleanWatermark = watermarkText.trim() || DEFAULT_WATERMARK_TEXT;
    const cleanDocId = docId.trim() || undefined;
    setVaultError(null);
    setVaultStatus('Baking opaque redactions & diagonal watermark to WebP…');
    setIsBaking(true);

    try {
      const webpBlobs = await flattenFn(canvases, redactionsByPage, cleanWatermark);
      if (!mountedRef.current || seq !== opSeqRef.current) return;
      if (webpBlobs.length === 0 || webpBlobs.some((b) => b.type !== 'image/webp')) {
        throw new Error('Refusing upload: baked pages must strictly be image/webp blobs.');
      }

      const saved = await saveStudioVaultDocument({
        title: cleanTitle,
        docId: cleanDocId,
        watermarkText: cleanWatermark,
        pages: webpBlobs,
      });
      if (!mountedRef.current || seq !== opSeqRef.current) return;

      onVaultDocsChange((prev) => [saved.document, ...prev.filter((d) => d.id !== saved.document.id)]);
      clearLocalDraft();
      setVaultStatus(`Uploaded redacted WebP document "${saved.document.title}" (${saved.document.pageCount}p).`);
    } catch (error: unknown) {
      if (!mountedRef.current || seq !== opSeqRef.current) return;
      setVaultStatus(null);
      setVaultError(error instanceof Error ? error.message : 'Failed to upload redacted vault document.');
    } finally {
      if (mountedRef.current && seq === opSeqRef.current) setIsBaking(false);
    }
  };

  const handleDeleteDoc = async (targetId: string) => {
    setVaultError(null);
    setDeletingId(targetId);
    try {
      await deleteStudioVaultDocument(targetId);
      if (!mountedRef.current) return;
      onVaultDocsChange((prev) => prev.filter((d) => d.id !== targetId));
      setVaultStatus(`Deleted vault document "${targetId}".`);
    } catch (error: unknown) {
      if (!mountedRef.current) return;
      setVaultError(error instanceof Error ? error.message : 'Failed to delete vault document.');
    } finally {
      if (mountedRef.current) setDeletingId(null);
    }
  };

  const handleCopyId = async (targetId: string) => {
    if (!navigator.clipboard?.writeText) {
      setVaultError('Clipboard access is unavailable in this browser context.');
      return;
    }
    try {
      await navigator.clipboard.writeText(targetId);
      if (!mountedRef.current) return;
      setVaultError(null);
      setCopiedId(targetId);
      window.setTimeout(() => {
        if (mountedRef.current) setCopiedId((curr) => (curr === targetId ? null : curr));
      }, 1500);
    } catch {
      if (mountedRef.current) {
        setVaultError('Unable to copy document ID to clipboard.');
      }
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3 pb-5 border-b border-[var(--chalk-line)]">
        <h3 className={H3}>/work Recruiter Overrides</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1"><label htmlFor="work-display-name" className={LABEL}>Display Name</label><input id="work-display-name" type="text" value={work.displayName ?? ''} onChange={(e) => patchWork({ displayName: opt(e.target.value) })} className={FIELD} /></div>
          <div className="flex flex-col gap-1"><label htmlFor="work-handle" className={LABEL}>Handle</label><input id="work-handle" type="text" value={work.handle ?? ''} onChange={(e) => patchWork({ handle: opt(e.target.value) })} className={FIELD} /></div>
          <div className="flex flex-col gap-1 sm:col-span-2"><label htmlFor="work-role-line" className={LABEL}>Role Line</label><input id="work-role-line" type="text" value={work.roleLine ?? ''} onChange={(e) => patchWork({ roleLine: opt(e.target.value) })} className={FIELD} /></div>
          <div className="flex flex-col gap-1 sm:col-span-2"><label htmlFor="work-bio" className={LABEL}>Recruiter Bio (EN)</label><textarea id="work-bio" rows={3} value={work.bio ?? ''} onChange={(e) => patchWork({ bio: opt(e.target.value) })} className={FIELD} /></div>
          {hasVi && <div className="flex flex-col gap-1 sm:col-span-2"><label htmlFor="work-bio-vi" className={LABEL}>Recruiter Bio (VI)</label><textarea id="work-bio-vi" rows={2} value={work.bioTranslations?.vi ?? ''} onChange={(e) => patchWork({ bioTranslations: { ...work.bioTranslations, vi: opt(e.target.value) } })} className={FIELD} /></div>}
          {hasDe && <div className="flex flex-col gap-1 sm:col-span-2"><label htmlFor="work-bio-de" className={LABEL}>Recruiter Bio (DE)</label><textarea id="work-bio-de" rows={2} value={work.bioTranslations?.de ?? ''} onChange={(e) => patchWork({ bioTranslations: { ...work.bioTranslations, de: opt(e.target.value) } })} className={FIELD} /></div>}
          <div className="flex flex-col gap-1"><label htmlFor="work-page-title" className={LABEL}>Page Title</label><input id="work-page-title" type="text" value={work.pageTitle ?? ''} onChange={(e) => patchWork({ pageTitle: opt(e.target.value) })} className={FIELD} /></div>
          <div className="flex flex-col gap-1"><label htmlFor="work-contact-email" className={LABEL}>Contact Email</label><input id="work-contact-email" type="email" value={work.contactEmail ?? ''} onChange={(e) => patchWork({ contactEmail: opt(e.target.value) })} className={FIELD} /></div>
          <div className="flex flex-col gap-1"><label htmlFor="work-cta-label" className={LABEL}>CTA Label</label><input id="work-cta-label" type="text" value={work.ctaLabel ?? ''} onChange={(e) => patchWork({ ctaLabel: opt(e.target.value) })} className={FIELD} /></div>
          <div className="flex flex-col gap-1"><label htmlFor="work-cta-url" className={LABEL}>CTA URL</label><input id="work-cta-url" type="url" value={work.ctaUrl ?? ''} onChange={(e) => patchWork({ ctaUrl: opt(e.target.value) })} className={FIELD} /></div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div role="group" aria-label="Minecraft intensity" className="inline-flex items-center gap-1.5">
            <span className={LABEL}>Intensity:</span>
            <button type="button" aria-pressed={work.minecraftIntensity === 'off'} onClick={() => patchWork({ minecraftIntensity: 'off' })} className={toggleCls(work.minecraftIntensity === 'off')}>Off</button>
            <button type="button" aria-pressed={work.minecraftIntensity === 'subtle'} onClick={() => patchWork({ minecraftIntensity: 'subtle' })} className={toggleCls(work.minecraftIntensity === 'subtle')}>Subtle</button>
          </div>
          <button type="button" aria-pressed={work.showDiorama} onClick={() => patchWork({ showDiorama: !work.showDiorama })} className={toggleCls(work.showDiorama)}>Show Diorama: {work.showDiorama ? 'On' : 'Off'}</button>
          <button type="button" aria-pressed={work.showToasts} onClick={() => patchWork({ showToasts: !work.showToasts })} className={toggleCls(work.showToasts)}>Show Toasts: {work.showToasts ? 'On' : 'Off'}</button>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={H3}>View-Only Document Vault</h3>
          <span className="mc-mono text-xs text-[var(--mc-emerald)] inline-flex items-center gap-1">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>Redacted WebP only</span>
          </span>
        </div>

        <p className="m-0 text-xs leading-relaxed text-[var(--chalk-dust)]">
          Source PDFs are rasterized locally in your browser and discarded. Only flattened WebP pages with baked redaction boxes and diagonal watermarks are uploaded to R2.
        </p>

        {vaultStatus && <p role="status" className="m-0 text-xs text-[var(--mc-emerald)]">{vaultStatus}</p>}
        {vaultError && <p role="alert" className="m-0 text-xs text-[var(--mc-redstone)]">{vaultError}</p>}

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="vault-doc-upload" className={FILE_LABEL}>
            <UploadSimple className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>{isRasterizing ? 'Rasterizing…' : 'Choose PDF or Image'}</span>
            <input
              id="vault-doc-upload"
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => {
                void handleSelectDocument(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          {(canvases.length > 0 || isRasterizing || isBaking) && (
            <button type="button" onClick={handleDiscardDraft} className={BTN}>
              <X className="w-4 h-4 shrink-0" aria-hidden={true} />
              <span>Discard Draft</span>
            </button>
          )}
        </div>

        {canvases.length > 0 && (
          <div className="flex flex-col gap-3 p-3.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-border)]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1"><label htmlFor="vault-doc-title" className={LABEL}>Document Title</label><input id="vault-doc-title" type="text" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} className={FIELD} /></div>
              <div className="flex flex-col gap-1"><label htmlFor="vault-doc-id" className={LABEL}>Document ID (optional slug)</label><input id="vault-doc-id" type="text" placeholder="e.g. transcript-2026" value={docId} onChange={(e) => setDocId(e.target.value)} className={FIELD} /></div>
              <div className="flex flex-col gap-1 sm:col-span-2"><label htmlFor="vault-watermark-text" className={LABEL}>Watermark Text</label><input id="vault-watermark-text" type="text" value={watermarkText} onChange={(e) => setWatermarkText(e.target.value)} className={FIELD} /></div>
            </div>

            <VaultRedactionCanvas
              canvases={canvases}
              redactionsByPage={redactionsByPage}
              watermarkText={watermarkText}
              onChangeRedactions={(pageIdx, rects) =>
                setRedactionsByPage((prev) => ({ ...prev, [pageIdx]: rects }))
              }
            />

            <button
              type="button"
              disabled={isBaking || isRasterizing}
              onClick={() => void handleBakeAndUpload()}
              className={`${BTN_PRIMARY} self-start`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden={true} />
              <span>{isBaking ? 'Baking & Uploading…' : 'Bake & Upload Redacted Pages'}</span>
            </button>
          </div>
        )}

        <div className="flex flex-col gap-2">
          {vaultDocs.length === 0 ? (
            <p className="m-0 p-3 text-xs text-[var(--chalk-faint)] border border-dashed border-[var(--chalk-line)] rounded-[var(--radius-voxel)]">
              No vault documents uploaded yet.
            </p>
          ) : (
            vaultDocs.map((doc) => (
              <article key={doc.id} className="p-3 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)] flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex items-start gap-2.5">
                  <FilePdf className="w-5 h-5 shrink-0 text-[var(--mc-emerald)] mt-0.5" aria-hidden={true} />
                  <div className="min-w-0">
                    <p className="m-0 text-sm font-semibold text-[var(--chalk-white)] truncate">{doc.title}</p>
                    <p className="m-0 mc-mono mc-tabular text-xs text-[var(--chalk-faint)] truncate">
                      {doc.id} · {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'} · {doc.watermarkText}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" aria-label={`Copy ID for ${doc.title}`} onClick={() => void handleCopyId(doc.id)} className={BTN}>
                    {copiedId === doc.id ? <Check className="w-4 h-4 text-[var(--mc-emerald)]" aria-hidden={true} /> : <Copy className="w-4 h-4" aria-hidden={true} />}
                    <span>{copiedId === doc.id ? 'Copied' : 'Copy ID'}</span>
                  </button>
                  <button type="button" disabled={deletingId === doc.id} aria-label={`Delete ${doc.title}`} onClick={() => void handleDeleteDoc(doc.id)} className={BTN}>
                    <Trash className="w-4 h-4 text-[var(--mc-redstone)]" aria-hidden={true} />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
