import { useEffect, useRef } from "react";

/**
 * Attaches Escape-to-close and restores focus back to the element that was
 * focused before the modal, drawer, or popover opened.
 */
export function useDialogA11y(
  open: boolean,
  onClose?: () => void,
  canClose = true
) {
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && canClose && onClose) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected) {
        window.requestAnimationFrame(() => prev.focus());
      }
    };
  }, [open, onClose, canClose]);
}
