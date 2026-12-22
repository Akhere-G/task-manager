import { useState, type ReactNode } from "react";

import { useIsMobile } from "../../hooks/useBreakpoint";
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from "./drawer";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

interface ResponsiveMenuProps {
  label: string;
  triggerClassName: string;
  trigger: ReactNode;
  placement?: "above" | "below";
  disabled?: boolean;
  children: (close: () => void) => ReactNode;
}

export function ResponsiveMenu({
  label,
  triggerClassName,
  trigger,
  placement = "below",
  disabled = false,
  children,
}: ResponsiveMenuProps) {
  const isMobile = useIsMobile();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  const triggerProps = {
    type: "button",
    "aria-haspopup": "menu",
    "aria-label": label,
    title: label,
    disabled,
    className: triggerClassName,
    children: trigger,
  } as const;

  if (isMobile) {
    return (
      <Drawer open={isOpen} onOpenChange={setIsOpen} showSwipeHandle>
        <DrawerTrigger {...triggerProps} />
        <DrawerContent>
          <DrawerTitle className="px-5 py-2 wrap-break-word">{label}</DrawerTitle>
          <div
            role="menu"
            aria-label={label}
            className="flex min-h-0 flex-col gap-1 overflow-y-auto p-2"
          >
            {children(close)}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger {...triggerProps} />
      <PopoverContent
        role="menu"
        aria-label={label}
        side={placement === "above" ? "top" : "bottom"}
        align="end"
        className="max-h-(--available-height) w-56 gap-1 overflow-y-auto rounded-md p-2 shadow-lg"
      >
        {children(close)}
      </PopoverContent>
    </Popover>
  );
}
