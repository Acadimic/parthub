import { type ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

interface IProps {
  label: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * The full-screen dialog a player runs in. The view behind stays mounted but takes no focus, and
 * Escape closes the player wherever focus has fallen (a screen change drops it to the body).
 */
export const PlayerFrame = ({ label, onClose, children }: IProps) => {
  const dialog = useRef<HTMLDivElement>(null);
  // Read at key time, so the listener is registered once.
  const close = useRef(onClose);
  close.current = onClose;

  // Focus moves in first: the page behind goes inert next and would drop it to the body.
  useEffect(() => {
    dialog.current?.focus();
    const app = document.getElementById('__next');
    app?.setAttribute('inert', '');
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      app?.removeAttribute('inert');
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex flex-col bg-background text-foreground outline-none"
      ref={dialog}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      {children}
    </div>,
    document.body,
  );
};
