import { ChevronDown, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import { formatMinutes } from "../utils";

interface TaskGroupHeaderProps {
  title: string;
  count: number;
  totalMinutes: number;
  isUrgent?: boolean;
  isOpen: boolean;
  onToggle: () => void;
  actions?: ReactNode;
}

export default function TaskGroupHeader({
  title,
  count,
  totalMinutes,
  isUrgent = false,
  isOpen,
  onToggle,
  actions,
}: TaskGroupHeaderProps) {
  const Chevron = isOpen ? ChevronDown : ChevronRight;
  const tone = isUrgent ? "text-failure" : "text-text-main";

  return (
    <div className="flex items-center justify-between gap-3 border-b border-border pb-1.5 pt-4">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-label={`${title}, ${count} tasks`}
        className={`flex cursor-pointer items-center gap-2 text-sm font-semibold ${tone}`}
      >
        <Chevron aria-hidden size={16} />
        {title}
        <span className="font-normal text-text-sub tabular-nums">{count}</span>
      </button>
      <div className="flex items-center gap-2">
        {totalMinutes > 0 && (
          <span className="text-xs text-text-sub tabular-nums">
            {formatMinutes(totalMinutes)} scheduled
          </span>
        )}
        {actions}
      </div>
    </div>
  );
}
