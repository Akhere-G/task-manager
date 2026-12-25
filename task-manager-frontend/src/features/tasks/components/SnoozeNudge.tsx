import { AlarmClockPlus, Sparkles, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { ResponsiveDialog } from "../../../components/ui/ResponsiveDialog";
import type { Task } from "../types";
import { taskTargetId } from "../utils";

interface SnoozeNudgeProps {
  task: Task;
  close: () => void;
  onSnooze: () => void;
  onDelete: () => void;
}

export default function SnoozeNudge({
  task,
  close,
  onSnooze,
  onDelete,
}: SnoozeNudgeProps) {
  const navigate = useNavigate();
  const closeThen = (action: () => void) => () => {
    close();
    action();
  };

  return (
    <ResponsiveDialog
      title="This task has been snoozed many times"
      close={close}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="btn-secondary flex items-center gap-2"
            onClick={closeThen(onSnooze)}
          >
            <AlarmClockPlus aria-hidden size={16} />
            Snooze anyway
          </button>
          <button
            type="button"
            className="btn-failure flex items-center gap-2"
            onClick={closeThen(onDelete)}
          >
            <Trash2 aria-hidden size={16} />
            Delete
          </button>
          <button
            type="button"
            className="btn-primary flex items-center gap-2"
            onClick={() => navigate(`/breakdown/${taskTargetId(task)}`)}
          >
            <Sparkles aria-hidden size={16} />
            Break down
          </button>
        </div>
      }
    >
      <p>
        “{task.title}” has been snoozed {task.snoozeCount} times. Break it
        into smaller steps, or delete it if it no longer matters.
      </p>
    </ResponsiveDialog>
  );
}
