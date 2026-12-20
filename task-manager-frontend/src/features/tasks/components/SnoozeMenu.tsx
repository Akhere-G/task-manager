import { AlarmClockPlus } from "lucide-react";

import { ResponsiveMenu } from "../../../components/ui/ResponsiveMenu";
import type { SnoozePreset, Task } from "../types";
import SnoozeOptions from "./SnoozeOptions";

interface SnoozeMenuProps {
  task?: Task;
  label?: string;
  actionText?: string;
  triggerClassName?: string;
  disabled?: boolean;
  onSnooze: (preset: SnoozePreset, day?: string) => void;
}

const ICON_TRIGGER =
  "cursor-pointer rounded-md p-1.5 text-text-sub transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50";

export default function SnoozeMenu({
  task,
  label,
  onSnooze,
  actionText = "",
  triggerClassName = ICON_TRIGGER,
  disabled,
}: SnoozeMenuProps) {
  return (
    <ResponsiveMenu
      label={label ?? `Snooze task: ${task?.title}`}
      placement="above"
      disabled={disabled}
      triggerClassName={triggerClassName}
      trigger={
        <span className="flex items-center gap-2 text-sm">
          <AlarmClockPlus aria-hidden size={16} />
          {actionText && <span>{actionText}</span>}
        </span>
      }
    >
      {(close) => (
        <SnoozeOptions
          hasNextOccurrence={Boolean(task?.repeatBy)}
          onChoose={(preset, day) => {
            close();
            onSnooze(preset, day);
          }}
        />
      )}
    </ResponsiveMenu>
  );
}
