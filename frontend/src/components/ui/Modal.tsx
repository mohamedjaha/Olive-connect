import { Fragment, useEffect, useEffectEvent, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  showClose?: boolean;
}

const sizeClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  full: 'max-w-4xl',
};

/* Verrou de défilement partagé : plusieurs modales peuvent être montées en même
   temps (liste + confirmation), la page ne doit être rendue qu'à la dernière. */
let modalesOuvertes = 0;
let overflowPrecedent: { html: string; body: string } | null = null;

function verrouillerDefilement() {
  modalesOuvertes += 1;
  if (modalesOuvertes > 1) return;
  overflowPrecedent = {
    html: document.documentElement.style.overflow,
    body: document.body.style.overflow,
  };
  // html ET body : bloquer le seul body laisse la page défiler sous la modale sur mobile.
  document.documentElement.style.overflow = 'hidden';
  document.body.style.overflow = 'hidden';
}

function deverrouillerDefilement() {
  modalesOuvertes = Math.max(0, modalesOuvertes - 1);
  if (modalesOuvertes > 0) return;
  document.documentElement.style.overflow = overflowPrecedent?.html ?? '';
  document.body.style.overflow = overflowPrecedent?.body ?? '';
  overflowPrecedent = null;
}

export function Modal({ isOpen, onClose, title, description, children, size = 'md', showClose = true }: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);
  const fermer = useEffectEvent(onClose);

  useEffect(() => {
    if (!isOpen) return;
    previousActiveElement.current = document.activeElement as HTMLElement;
    verrouillerDefilement();
    const overlay = overlayRef.current;
    const content = contentRef.current;
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') fermer();
      if (e.key === 'Tab') trapFocus(e, content);
    };
    const handleOverlayClick = (e: MouseEvent) => {
      if (e.target === e.currentTarget) fermer();
    };
    document.addEventListener('keydown', handleKeyDown);
    overlay?.addEventListener('click', handleOverlayClick);
    content?.focus();
    return () => {
      deverrouillerDefilement();
      document.removeEventListener('keydown', handleKeyDown);
      overlay?.removeEventListener('click', handleOverlayClick);
      previousActiveElement.current?.focus();
    };
  }, [isOpen]);

  const trapFocus = (e: globalThis.KeyboardEvent, container: HTMLElement | null) => {
    if (!container) return;
    const focusable = container.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <Fragment>
      <div
        ref={overlayRef}
        className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 animate-fade-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'modal-title' : undefined}
        aria-describedby={description ? 'modal-desc' : undefined}
      >
        <div
          ref={contentRef}
          tabIndex={-1}
          className={`
            w-full ${sizeClasses[size]} entry animate-slide-up modal-panel
          `}
        >
          {(title || showClose) && (
            <div className="flex items-start justify-between p-6 border-b border-solid sticky top-0 entry-head z-10">
              <div>
                {title && <h2 id="modal-title" className="text-lg font-semibold">{title}</h2>}
                {description && <p id="modal-desc" className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>{description}</p>}
              </div>
              {showClose && (
                <button
                  onClick={onClose}
                  className="btn btn--ghost p-1.5"
                  aria-label="Fermer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
          <div className="p-6">{children}</div>
        </div>
      </div>
    </Fragment>,
    document.body
  );
}
