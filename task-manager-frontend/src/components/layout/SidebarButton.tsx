import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { sidebarItemClass } from "./sidebarItemClass";

interface SidebarButtonProps {
  children: ReactNode;
  icon: LucideIcon;
  onClick: () => void;
  pressed?: boolean;
}

export function SidebarButton({
  children,
  icon: Icon,
  onClick,
  pressed,
}: SidebarButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={sidebarItemClass()}
    >
      <Icon size={20} aria-hidden />
      {children}
    </button>
  );
}
