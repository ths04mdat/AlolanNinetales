import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { playChalkTap } from '../../lib/chalkAudio';
import { ChalkCloseIcon } from './ChalkIcons';

interface ModalStackEntry {
  id: string;
  panelEl: HTMLElement | null;
  returnFocusEl: HTMLElement | null;
}

const openModalStack: ModalStackEntry[] = [];
let savedBodyOverflow: string | null = null;

function pushModalToStack(
  id: string,
  panelEl: HTMLElement | null,
  activeBefore: HTMLElement | null,
): void {
  if (openModalStack.some((entry) => entry.id === id)) {
    return;
  }
  if (openModalStack.length === 0 && typeof document !== 'undefined') {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  // If a child modal mounted in the same React commit, its useEffect ran before its ancestor's.
  // Insert the ancestor before any already-registered descendant so the deepest/newest modal stays on top,
  // and inherit the descendant's pre-modal returnFocusEl when activeBefore is already inside that descendant.
  if (panelEl) {
    const descendantIdx = openModalStack.findIndex(
      (entry) => entry.panelEl !== null && panelEl.contains(entry.panelEl),
    );
    if (descendantIdx !== -1) {
      const descendant = openModalStack[descendantIdx];
      const returnFocusEl =
        activeBefore && descendant.panelEl?.contains(activeBefore)
          ? descendant.returnFocusEl
          : activeBefore;
      openModalStack.splice(descendantIdx, 0, { id, panelEl, returnFocusEl });
      return;
    }
  }
  openModalStack.push({ id, panelEl, returnFocusEl: activeBefore });
}

function removeModalFromStack(id: string): ModalStackEntry | null {
  const idx = openModalStack.findIndex((entry) => entry.id === id);
  if (idx === -1) {
    return null;
  }
  const [removed] = openModalStack.splice(idx, 1);
  if (openModalStack.length === 0 && typeof document !== 'undefined') {
    document.body.style.overflow = savedBodyOverflow ?? '';
    savedBodyOverflow = null;
  }
  return removed;
}

function isTopmostModal(id: string): boolean {
  return openModalStack[openModalStack.length - 1]?.id === id;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true',
  );
}

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  hideHeader?: boolean;
  maxWidthClass?: string;
  closeLabel?: string;
  soundEnabled?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/**
 * Accessible stacked dialog shell with opaque Nocturne Chalk surface, body scroll lock,
 * topmost-only Escape dismissal, Tab/Shift+Tab focus trapping, and focus restoration.
 */
export function ModalShell({
  isOpen,
  onClose,
  title,
  hideHeader = false,
  maxWidthClass = 'max-w-lg',
  closeLabel = 'Close dialog',
  soundEnabled = false,
  initialFocusRef,
  children,
}: ModalShellProps) {
  const modalId = useId();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const closeWithSound = () => {
    playChalkTap('modalClose', soundEnabledRef.current);
    onCloseRef.current();
  };

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    playChalkTap('modalOpen', soundEnabledRef.current);

    const activeBefore =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    pushModalToStack(modalId, panelRef.current, activeBefore);

    if (isTopmostModal(modalId)) {
      const focusTarget = initialFocusRef?.current;
      if (focusTarget && typeof focusTarget.focus === 'function') {
        focusTarget.focus();
      } else if (panelRef.current) {
        const focusables = getFocusableElements(panelRef.current);
        if (focusables[0]) {
          focusables[0].focus();
        } else {
          panelRef.current.focus();
        }
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isTopmostModal(modalId)) {
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeWithSound();
        return;
      }

      if (event.key === 'Tab' && panelRef.current) {
        const focusables = getFocusableElements(panelRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          panelRef.current.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !panelRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !panelRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      const removed = removeModalFromStack(modalId);
      const prev = removed?.returnFocusEl ?? null;
      const newTopPanel = openModalStack[openModalStack.length - 1]?.panelEl ?? null;

      if (newTopPanel) {
        if (prev && prev.isConnected && newTopPanel.contains(prev)) {
          prev.focus();
        } else {
          const fallbackTarget = getFocusableElements(newTopPanel)[0] ?? newTopPanel;
          fallbackTarget.focus();
        }
        return;
      }

      if (prev && prev.isConnected && typeof prev.focus === 'function') {
        prev.focus();
      }
    };
  }, [isOpen, modalId, initialFocusRef]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--modal-scrim)]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && isTopmostModal(modalId)) {
          closeWithSound();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto bg-[var(--chalk-card-elev)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-border)] rounded-[var(--radius-modal)] shadow-[4px_4px_0_var(--chalk-shadow-hard)] p-5 focus:outline-none`}
      >
        <div
          className={
            hideHeader
              ? 'flex justify-end mb-2'
              : 'flex items-start justify-between gap-3 pb-3 mb-4 border-b border-[var(--chalk-line)]'
          }
        >
          <h2
            id={titleId}
            className={
              hideHeader
                ? 'sr-only'
                : 'mc-display text-2xl leading-tight text-[var(--chalk-white)]'
            }
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={closeWithSound}
            aria-label={closeLabel}
            className="min-w-11 min-h-11 inline-flex items-center justify-center shrink-0 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] hover:bg-[var(--chalk-tile-active)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] transition-colors cursor-pointer"
          >
            <ChalkCloseIcon size={20} weight="bold" aria-hidden="true" />
          </button>
        </div>

        <div>{children}</div>
      </div>
    </div>
  );
}
