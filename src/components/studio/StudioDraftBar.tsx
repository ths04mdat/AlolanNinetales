import { AlertTriangle, Download, Lock, RotateCcw, SlidersHorizontal } from 'lucide-react';

export interface StudioDraftBarProps {
  hasDraft: boolean;
  hasConflict: boolean;
  onOpenStudio: () => void;
  onExportJson: () => void;
  onDiscardDraft: () => void;
  onKeepDraftOnConflict: () => void;
  onLoadLiveOnConflict: () => void;
  onLockStudio: () => void;
}

/**
 * Owner-only floating Rainbow Line Studio draft bar rendered only when Studio is unlocked
 * and an active draft or deployed-config conflict exists.
 */
export function StudioDraftBar({
  hasDraft,
  hasConflict,
  onOpenStudio,
  onExportJson,
  onDiscardDraft,
  onKeepDraftOnConflict,
  onLoadLiveOnConflict,
  onLockStudio,
}: StudioDraftBarProps) {
  if (!hasDraft && !hasConflict) {
    return null;
  }

  return (
    <aside
      aria-label="Studio draft controls"
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-[600px] z-40 rounded-[24px] border border-[rgba(216,198,152,0.95)] bg-[#FFFDF4]/95 backdrop-blur-md shadow-[0_14px_40px_rgba(64,52,32,0.18)] p-3.5 space-y-2.5 text-[var(--ink-primary)]"
    >
      {hasConflict && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300 bg-[#FFF8E0] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 text-[12px] font-medium text-[#5C4312]">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>Live site was updated — Keep Draft or Load Live Config</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onKeepDraftOnConflict}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] transition-colors cursor-pointer"
            >
              Keep Draft
            </button>
            <button
              type="button"
              onClick={onLoadLiveOnConflict}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold border border-[rgba(216,198,152,0.95)] bg-white text-[var(--ink-primary)] hover:bg-[#FFF8E0] transition-colors cursor-pointer"
            >
              Load Live Config
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[rgba(246,229,175,0.6)] border border-[rgba(216,198,152,0.85)] text-[var(--ink-primary)]">
          Studio Draft · Unsaved to GitHub
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenStudio}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[12px] font-semibold bg-[#211B14] text-[#FFFDF4] hover:bg-[#3A3025] transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reopen Studio</span>
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[12px] font-medium border border-[rgba(216,198,152,0.9)] bg-white hover:bg-[#FFF8E0] text-[var(--ink-primary)] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={onDiscardDraft}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[12px] font-medium border border-[rgba(216,198,152,0.9)] bg-white hover:bg-red-50 text-red-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Discard Draft</span>
          </button>
          <button
            type="button"
            onClick={onLockStudio}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[12px] font-medium border border-[var(--primitive-color-ressha-blue-mid)] bg-[var(--color-accent-sky)]/55 hover:bg-[var(--color-accent-sky)]/85 text-[var(--primitive-color-ressha-blue-deep)] transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lock Studio</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
