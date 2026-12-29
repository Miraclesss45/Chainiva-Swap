import { useEffect, useRef } from "react";
import { LuX } from "react-icons/lu";

/**
 * Accessible modal shell used by the swap review and settings dialogs.
 *
 * Behavior while mounted:
 * - closes on Escape or backdrop click unless `closeDisabled` is true
 *   (used while a swap transaction is being submitted)
 * - locks body scrolling
 * - moves focus into the dialog, traps Tab/Shift+Tab inside it, and restores
 *   focus to the previously focused element on unmount
 */
export function Modal({
  onClose,
  labelledBy,
  children,
  closeDisabled = false,
}) {
  const dialogRef = useRef(null);
  // Refs keep the latest callbacks/flags visible to the event listeners that
  // are registered once on mount.
  const closeDisabledRef = useRef(closeDisabled);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    closeDisabledRef.current = closeDisabled;
    onCloseRef.current = onClose;
  }, [closeDisabled, onClose]);

  useEffect(() => {
    const previouslyFocusedElement = document.activeElement;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !closeDisabledRef.current) {
        onCloseRef.current?.();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;

      // Collect visible, enabled focus targets inside the dialog so focus
      // cannot tab out to the page behind the overlay.
      const focusableElements = Array.from(
        dialogRef.current.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (focusableElements.length === 0) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus({ preventScroll: true });

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      if (typeof previouslyFocusedElement?.focus === "function") {
        previouslyFocusedElement.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-scrim p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !closeDisabledRef.current
        ) {
          onCloseRef.current?.();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="relative w-full max-w-md animate-slide-up overflow-hidden rounded-t-2xl border border-frame bg-card shadow-2xl outline-none sm:animate-scale-in sm:rounded-xl"
      >
        {children}
      </div>
    </div>
  );
}

/** Header row shared by modals: title on the left, close button on the right. */
export function ModalHeader({ titleId, title, onClose, disabled = false }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
      <h2
        id={titleId}
        className="font-display text-base font-extrabold tracking-tight text-ink"
      >
        {title}
      </h2>
      <button
        type="button"
        onClick={onClose}
        disabled={disabled}
        aria-label="Close dialog"
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-card text-muted transition-colors hover:border-frame hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
      >
        <LuX className="h-4 w-4" />
      </button>
    </div>
  );
}
