import {
  CalendarDays,
  Columns3,
  LayoutGrid,
  List,
  type LucideIcon,
} from "lucide-react";
import type { TaskLayout } from "../views";

interface LayoutToggleProps {
  layout: TaskLayout;
  hasProject: boolean;
  onSelect: (layout: TaskLayout) => void;
}

const OPTIONS: { value: TaskLayout; label: string; Icon: LucideIcon }[] = [
  { value: "list", label: "List", Icon: List },
  { value: "calendar", label: "Calendar", Icon: CalendarDays },
  { value: "matrix", label: "Matrix", Icon: LayoutGrid },
];

const BOARD_OPTION = { value: "kanban", label: "Board", Icon: Columns3 } as const;

export default function LayoutToggle({
  layout,
  hasProject,
  onSelect,
}: LayoutToggleProps) {
  const options = hasProject ? [...OPTIONS, BOARD_OPTION] : OPTIONS;

  return (
    <div
      role="group"
      aria-label="Layout"
      className="flex gap-0.5 rounded-md border border-border bg-surface p-0.5"
    >
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={layout === value}
          onClick={() => onSelect(value)}
          className={`flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-sm ${layout === value ? "bg-brand text-text-inverse" : "text-text-main hover:bg-surface-muted"}`}
        >
          <Icon size={16} aria-hidden />
          {label}
        </button>
      ))}
    </div>
  );
}
