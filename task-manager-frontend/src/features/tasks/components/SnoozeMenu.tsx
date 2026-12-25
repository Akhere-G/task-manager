import { useState } from "react";
import { AlarmClockPlus } from "lucide-react";

import { ResponsiveMenu } from "../../../components/ui/ResponsiveMenu";
import { SNOOZE_NUDGE_AT } from "../constants";
import type { SnoozePreset, Task } from "../types";
import SnoozeNudge from "./SnoozeNudge";
import SnoozeOptions from "./SnoozeOptions";

interface SnoozeMenuProps {
  task?: Task;
  label?: string;
  actionText?: string;
  triggerClassName?: string;
  disabled?: boolean;
  onSnooze: (preset: SnoozePreset, day?: string) => void;
  onDelete?: () => void;
}

interface SnoozeChoice {
  preset: SnoozePreset;
  day?: string;
}

const ICON_TRIGGER =
  "cursor-pointer rounded-md p-1.5 text-text-sub transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50";

export default function SnoozeMenu({
  task,
  label,
  onSnooze,
  onDelete,
  actionText = "",
  triggerClassName = ICON_TRIGGER,
  disabled,
}: SnoozeMenuProps) {
  const [held, setHeld] = useState<SnoozeChoice | null>(null);
  const nudges = (task?.snoozeCount ?? 0) >= SNOOZE_NUDGE_AT;

  return (
    <>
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
              if (nudges && onDelete) setHeld({ preset, day });
              else onSnooze(preset, day);
            }}
          />
        )}
      </ResponsiveMenu>
      {task && onDelete && held && (
        <SnoozeNudge
          task={task}
          close={() => setHeld(null)}
          onSnooze={() => onSnooze(held.preset, held.day)}
          onDelete={onDelete}
        />
      )}
    </>
  );
}
