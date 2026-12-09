import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { makeOthersInert } from "./inert";

interface PopupProps {
  title: string;
  close: () => void;
  handleConfirm?: () => void;
  confirmDisabled?: boolean;
  children: React.ReactNode;
  lead?: React.ReactNode;
  footer?: React.ReactNode;
  showCloseButton?: boolean;
  actionText?: string;
  sleek?: boolean;
  actionButtonVariant?:
    "primary" | "secondary" | "warning" | "success" | "failure";
}

export default function Popup({
  title,
  close,
  handleConfirm,
  confirmDisabled = false,
  children,
  lead,
  footer,
  showCloseButton = true,
  actionText = "Confirm",
  actionButtonVariant = "failure",
  sleek = false,
}: PopupProps) {
  const actionButtonClass = `btn-${actionButtonVariant}`;
  const titleId = useId();
  const dialog = useRef<HTMLElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    if (!dialog.current?.contains(document.activeElement)) {
      dialog.current?.focus();
    }
    const restoreOthers = makeOthersInert(dialog.current);
    return () => {
      restoreOthers();
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [close]);

  const render = (content: React.ReactNode) =>
    createPortal(content, document.body);

  if (sleek) {
    return render(
      <div
        onClick={close}
        className="fixed inset-0 z-100 bg-gray-800/80 backdrop-blur-sm top-0 left-0 flex items-center justify-center"
      >
        <section
          ref={dialog}
          role="dialog"
          aria-modal="true"
          aria-label={title || "Dialog"}
          tabIndex={-1}
          onClick={(e) => e.stopPropagation()}
          className="w-10/11 md:max-w-4xl relative p-0 focus:outline-none"
        >
          <button
            className="text-xl position absolute -top-4 -right-4 btn-secondary rounded-full w-10 h-10 z-1"
            aria-label="close"
            onClick={close}
          >
            &times;
          </button>
          <section>{children}</section>
        </section>
      </div>,
    );
  }
  return render(
    <div
      onClick={close}
      className="fixed inset-0 z-100 bg-gray-800/80 backdrop-blur-sm top-0 left-0 flex items-center justify-center"
    >
      <section
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="card p-0 w-9/10 md:w-4/5 md:max-w-2xl max-h-9/10 overflow-y-scroll focus:outline-none"
      >
        <header className="p-4 border-b flex items-center gap-3">
          {lead}
          <h1
            id={titleId}
            className="min-w-0 flex-1 text-base font-semibold wrap-break-word"
          >
            {title}
          </h1>
          <button
            className="btn-ghost text-xl"
            aria-label="close"
            onClick={close}
          >
            &times;
          </button>
        </header>
        <section className="p-4">{children}</section>
        {footer ? (
          <footer className="sticky bottom-0 border-t border-border bg-surface p-4">
            {footer}
          </footer>
        ) : (
          <footer
            className={`gap-4 flex justify-end ${showCloseButton || handleConfirm ? "p-4" : ""}`}
          >
            {showCloseButton && (
              <button
                aria-label="Cancel"
                className="btn-secondary"
                onClick={close}
              >
                Cancel
              </button>
            )}
            {handleConfirm && (
              <button
                aria-label={actionText ?? "Confirm"}
                className={actionButtonClass}
                onClick={handleConfirm}
                disabled={confirmDisabled}
              >
                {actionText}
              </button>
            )}
          </footer>
        )}
      </section>
    </div>,
  );
}
