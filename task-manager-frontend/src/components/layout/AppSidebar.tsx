import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { makeOthersInert } from "../ui/inert";
import { SidebarPanel } from "./SidebarPanel";

export function AppSidebar() {
  const [open, setOpen] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const button = openButton.current;
    const restoreOthers = makeOthersInert(drawer.current);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      desktop.removeEventListener("change", closeOnDesktop);
      restoreOthers();
      button?.focus();
    };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-surface px-3 py-2 md:hidden">
        <button
          ref={openButton}
          type="button"
          aria-label="Open menu"
          onClick={() => setOpen(true)}
          className="rounded-md p-1 text-text-main hover:bg-surface-muted"
        >
          <Menu size={20} aria-hidden />
        </button>
        <span className="text-lg font-semibold text-brand">
          Task<span className="text-text-main">Flow</span>
        </span>
      </header>

      <aside className="hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-surface md:sticky md:top-0 md:flex">
        <SidebarPanel />
      </aside>

      {open &&
        createPortal(
          <div ref={drawer} className="md:hidden">
            <div
              aria-hidden
              className="fixed inset-0 z-60 bg-black/40"
              onClick={close}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="fixed inset-y-0 left-0 z-70 flex w-72 flex-col border-r border-border bg-surface"
            >
              <button
                type="button"
                aria-label="Close menu"
                autoFocus
                onClick={close}
                className="absolute right-3 top-3 rounded-md p-1 text-text-main hover:bg-surface-muted"
              >
                <X size={20} aria-hidden />
              </button>
              <SidebarPanel onNavigate={close} />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
