import { useRef, useState, type ReactNode } from "react";

import { useIsMobile } from "../../hooks/useBreakpoint";
import { Dialog, DialogContent, DialogTitle } from "./dialog";
import { Drawer, DrawerContent, DrawerTitle } from "./drawer";

interface ResponsiveDialogProps {
  title: string;
  close: () => void;
  handleConfirm?: () => void;
  confirmDisabled?: boolean;
  children: ReactNode;
  lead?: ReactNode;
  footer?: ReactNode;
  showCloseButton?: boolean;
  actionText?: string;
  actionButtonVariant?: "primary" | "secondary" | "failure";
}

const isFromToast = ({ target }: Event) =>
  target instanceof Element && target.closest("[data-toast-region]") !== null;

export function ResponsiveDialog({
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
}: ResponsiveDialogProps) {
  const isMobile = useIsMobile();
  const [isDrawer] = useState(isMobile);
  const popup = useRef<HTMLDivElement>(null);
  const [Root, Content, Title] = isDrawer
    ? ([Drawer, DrawerContent, DrawerTitle] as const)
    : ([Dialog, DialogContent, DialogTitle] as const);

  const dismiss = (open: boolean, { event }: { event: Event }) => {
    if (!open && !isFromToast(event)) close();
  };

  return (
    <Root open onOpenChange={dismiss} {...(isDrawer && { showSwipeHandle: true })}>
      <Content ref={popup} initialFocus={popup}>
        <header className="flex items-center gap-3 border-b p-4">
          {lead}
          <Title className="min-w-0 flex-1 text-left wrap-break-word">
            {title}
          </Title>
          <button
            type="button"
            className="btn-ghost text-xl"
            aria-label="close"
            onClick={close}
          >
            &times;
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto p-4">{children}</div>
        {footer ? (
          <footer className="border-t border-border bg-surface p-4">
            {footer}
          </footer>
        ) : (
          <footer
            className={`flex justify-end gap-4 ${showCloseButton || handleConfirm ? "p-4" : ""}`}
          >
            {showCloseButton && (
              <button
                type="button"
                aria-label="Cancel"
                className="btn-secondary"
                onClick={close}
              >
                Cancel
              </button>
            )}
            {handleConfirm && (
              <button
                type="button"
                aria-label={actionText}
                className={`btn-${actionButtonVariant}`}
                onClick={handleConfirm}
                disabled={confirmDisabled}
              >
                {actionText}
              </button>
            )}
          </footer>
        )}
      </Content>
    </Root>
  );
}
