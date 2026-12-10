import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  sidebarFootClass,
  sidebarItemClass,
  sidebarPrimaryClass,
} from "./sidebarItemClass";

interface SidebarLinkProps {
  to: string;
  children: ReactNode;
  icon?: LucideIcon;
  variant?: "item" | "foot" | "primary";
  onNavigate?: () => void;
  current?: boolean;
}

export function SidebarLink({
  to,
  children,
  icon: Icon,
  variant = "item",
  onNavigate,
  current: currentOverride,
}: SidebarLinkProps) {
  const { pathname } = useLocation();
  const current = currentOverride ?? pathname === to;
  const className =
    variant === "primary"
      ? sidebarPrimaryClass
      : variant === "foot"
        ? sidebarFootClass(current)
        : sidebarItemClass(current);

  return (
    <Link
      to={to}
      aria-current={current ? "page" : undefined}
      onClick={onNavigate}
      className={className}
    >
      {Icon && <Icon size={20} aria-hidden />}
      {children}
    </Link>
  );
}
