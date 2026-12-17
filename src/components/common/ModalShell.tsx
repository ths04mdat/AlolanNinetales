import { useEffect, useId, useRef, type ReactNode } from 'react';
import { CloseIcon } from '../icons/BrandIcons';

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  hideHeader?: boolean;
  maxWidthClass?: string;
  children: ReactNode;
}

const openModalStack: symbol[] = [];
let savedBodyOverflow: string | null = null;

function acquireModalLock(id: symbol): void {
  if (openModalStack.length === 0 && typeof document !== 'undefined') {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  if (!openModalStack.includes(id)) {
    openModalStack.push(id);
  }
}

function releaseModalLock(id: symbol): void {
  const index = openModalStack.lastIndexOf(id);
  if (index !== -1) {
    openModalStack.splice(index, 1);
  }
  if (openModalStack.length === 0 && typeof document !== 'undefined') {
    document.body.style.overflow = savedBodyOverflow ?? '';
    savedBodyOverflow = null;
  }
}

/**
 * Accessible Buttercream Aurora modal dialog with Escape key, backdrop click,
 * stacked modal support, and body scroll locking.
 */
export function ModalShell({
  isOpen,
  onClose,
  title,
  hideHeader = false,
  maxWidthClass = 'max-w-[440px]',
  children,
}: ModalShellProps) {
  const titleId = useId();
  const modalIdRef = useRef<symbol | null>(null);
  if (!modalIdRef.current) {
    modalIdRef.current = Symbol('modal-shell');
  }
  const panelRef = useRef<HTMLDivElement>(null);
  const mouseDownOnBackdropRef = useRef(true);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    const modalId = modalIdRef.current!;
    const previouslyFocused =
      typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;

    acquireModalLock(modalId);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (openModalStack[openModalStack.length - 1] !== modalId) return;
      event.stopPropagation();
      onCloseRef.current();
    };

    document.addEventListener('keydown', handleKeyDown);

    if (panelRef.current && !panelRef.current.contains(document.activeElement)) {
      panelRef.current.focus({ preventScroll: true });
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      releaseModalLock(modalId);
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      data-modal-backdrop="true"
      onMouseDown={(event) => {
        mouseDownOnBackdropRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        const shouldClose =
          event.target === event.currentTarget && mouseDownOnBackdropRef.current;
        mouseDownOnBackdropRef.current = true;
        if (shouldClose) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#211B14]/35 backdrop-blur-sm"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={hideHeader ? undefined : titleId}
        aria-label={hideHeader ? title : undefined}
        tabIndex={-1}
        style={{ background: 'var(--card-surface)' }}
        className={`an-modal-enter relative w-full ${maxWidthClass} max-h-[90vh] flex flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] border border-[rgba(220,206,170,0.88)] shadow-[0_24px_64px_rgba(64,52,32,0.22)] text-[var(--ink-primary)] focus:outline-none`}
      >
        {!hideHeader && (
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[rgba(216,198,152,0.45)] shrink-0">
            <h2
              id={titleId}
              className="text-base font-semibold text-[var(--ink-primary)] truncate"
            >
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[rgba(246,229,175,0.45)] transition-colors cursor-pointer shrink-0"
            >
              <CloseIcon className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="overflow-y-auto overscroll-contain flex-1">
          {children}
        </div>
      </div>
    </div>
  );
}
