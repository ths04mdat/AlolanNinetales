import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { playChalkTap } from '../../lib/chalkAudio';
import { ChalkCloseIcon } from './ChalkIcons';

interface ModalStackEntry {
  id: string;
  panelEl: HTMLElement | null;
  returnFocusEl: HTMLElement | null;
  ancestorIds: readonly string[];
}

const ModalAncestorsContext = createContext<readonly string[]>([]);

const openModalStack: ModalStackEntry[] = [];
let savedBodyOverflow: string | null = null;

function pushModalToStack(
  id: string,
  panelEl: HTMLElement | null,
  activeBefore: HTMLElement | null,
  ancestorIds: readonly string[],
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
  const descendantIdx = openModalStack.findIndex(
    (entry) =>
      entry.ancestorIds.includes(id) ||
      (panelEl !== null && entry.panelEl !== null && panelEl.contains(entry.panelEl)),
  );
  if (descendantIdx !== -1) {
    const descendant = openModalStack[descendantIdx];
    const returnFocusEl =
      activeBefore && descendant.panelEl?.contains(activeBefore)
        ? descendant.returnFocusEl
        : activeBefore;
    openModalStack.splice(descendantIdx, 0, { id, panelEl, returnFocusEl, ancestorIds });
    return;
  }
  openModalStack.push({ id, panelEl, returnFocusEl: activeBefore, ancestorIds });
}

function resolveFallbackSurface(): string | undefined {
  if (typeof document === 'undefined') {
    return undefined;
  }
  const activeEl = document.activeElement instanceof Element ? document.activeElement : null;
  const fromActive = activeEl?.closest('[data-surface]')?.getAttribute('data-surface');
  if (fromActive) {
    return fromActive;
  }
  const fromRoot = document.documentElement.getAttribute('data-surface');
  if (fromRoot) {
    return fromRoot;
  }
  return document.querySelector<HTMLElement>('[data-surface]')?.getAttribute('data-surface') ?? undefined;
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
  const ancestorIds = useContext(ModalAncestorsContext);
  const isNested = ancestorIds.length > 0;
  const childAncestors = useMemo(() => [...ancestorIds, modalId], [ancestorIds, modalId]);
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [surface, setSurface] = useState<string | undefined>(() =>
    isNested ? undefined : resolveFallbackSurface(),
  );
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const closeWithSound = () => {
    playChalkTap('modalClose', soundEnabledRef.current);
    onCloseRef.current();
  };

  useLayoutEffect(() => {
    if (!isOpen || isNested) {
      return;
    }
    const nextSurface =
      anchorRef.current?.closest('[data-surface]')?.getAttribute('data-surface') ??
      resolveFallbackSurface();
    setSurface(nextSurface);
  }, [isOpen, isNested]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    playChalkTap('modalOpen', soundEnabledRef.current);

    const activeBefore =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    pushModalToStack(modalId, panelRef.current, activeBefore, ancestorIds);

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
  }, [isOpen, modalId, initialFocusRef, ancestorIds]);

  if (!isOpen) {
    return null;
  }

  const overlay = (
    <div
      data-surface={isNested ? undefined : surface}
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
        className={`relative w-full ${maxWidthClass} max-h-[min(90vh,calc(100dvh-2rem))] flex flex-col overflow-hidden bg-[var(--chalk-card-elev)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-border)] rounded-[var(--radius-modal)] shadow-[4px_4px_0_var(--chalk-shadow-hard)] focus:outline-none`}
      >
        <div
          className={
            hideHeader
              ? 'shrink-0 flex justify-end px-5 pt-4 pb-2'
              : 'shrink-0 flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-[var(--chalk-line)]'
          }
        >
          <h2
            id={titleId}
            className={
              hideHeader
                ? 'sr-only'
                : 'm-0 mc-display text-2xl leading-tight text-[var(--chalk-white)]'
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

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          <ModalAncestorsContext.Provider value={childAncestors}>
            {children}
          </ModalAncestorsContext.Provider>
        </div>
      </div>
    </div>
  );

  if (!isNested && typeof document !== 'undefined') {
    return (
      <>
        <span ref={anchorRef} hidden aria-hidden="true" className="hidden" />
        {createPortal(overlay, document.body)}
      </>
    );
  }

  return overlay;
}
