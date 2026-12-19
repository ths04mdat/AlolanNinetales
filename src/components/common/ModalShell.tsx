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

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.hasAttribute('disabled') || el.tabIndex < 0) return false;
    if (el.hidden || el.closest('[hidden], [inert], [aria-hidden="true"]') !== null) return false;
    return true;
  });
}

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
 * Accessible Buttercream Aurora modal dialog with Escape key, Tab focus trap,
 * backdrop click, stacked modal support, and body scroll locking.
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
      if (openModalStack[openModalStack.length - 1] !== modalId) return;

      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab') {
        const panel = panelRef.current;
        if (!panel) return;

        const focusables = getFocusableElements(panel);
        if (focusables.length === 0) {
          event.preventDefault();
          panel.focus({ preventScroll: true });
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        const isInside = active !== null && panel.contains(active);
        const activeIndex = active ? focusables.indexOf(active) : -1;

        if (event.shiftKey) {
          if (!isInside || activeIndex === -1 || active === first) {
            event.preventDefault();
            last.focus({ preventScroll: true });
          }
          return;
        }

        if (!isInside || activeIndex === -1 || active === last) {
          event.preventDefault();
          first.focus({ preventScroll: true });
        }
      }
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
        className={`tq-modal-enter relative w-full ${maxWidthClass} max-h-[90vh] flex flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] border border-[var(--color-border-default)] shadow-[0_24px_64px_rgba(92,70,36,0.22)] text-[var(--ink-primary)] focus:outline-none`}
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
