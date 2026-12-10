const interactive =
  "text-text-sub hover:bg-surface-muted hover:text-text-main transition-colors";

export const sidebarItemClass = (current = false) =>
  `flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left text-sm ${
    current ? "bg-surface-muted font-medium text-text-main" : interactive
  }`;

export const sidebarFootClass = (current = false) =>
  `rounded-md px-1 text-xs hover:text-text-main hover:underline ${
    current ? "font-medium text-text-main" : "text-text-sub"
  }`;

export const sidebarPrimaryClass =
  "btn-primary flex w-full items-center justify-center gap-2 text-sm font-medium";
