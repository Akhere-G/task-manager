import { Pencil, Play, Sparkles, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

import type { SnoozePreset, Task } from "../types";
import { taskTargetId } from "../utils";
import SnoozeMenu from "./SnoozeMenu";

interface TaskActionsProps {
  task: Task;
  isSaving?: boolean;
  showDelete?: boolean;
  showEdit?: boolean;
  showPomodoro?: boolean;
  showDecompose?: boolean;
  showSnooze?: boolean;
  onDelete: (task: Task) => void;
  onEdit: (task: Task) => void;
  snoozeTask: (task: Task, preset: SnoozePreset, day?: string) => void;
  className?: string;
}

const buttonClass = "btn-ghost flex items-center gap-1.5 text-sm";

export default function TaskActions({
  task,
  isSaving = false,
  showDelete = true,
  showEdit = true,
  showPomodoro = true,
  showDecompose = true,
  showSnooze = true,
  onDelete,
  onEdit,
  snoozeTask,
  className = "",
}: TaskActionsProps) {
  const navigate = useNavigate();
  const taskId = taskTargetId(task);
  const seriesTask = task.isGhost ? { ...task, id: task.seriesId } : task;
  const isOpen = !task.isCompleted;
  const canStart = isOpen && showPomodoro;
  const canBreakDown = isOpen && showDecompose;
  const canSnooze = isOpen && showSnooze;

  if (!showDelete && !showEdit && !canStart && !canBreakDown && !canSnooze) {
    return null;
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {showDelete && (
        <button
          type="button"
          onClick={() => onDelete(seriesTask)}
          disabled={isSaving}
          className={`${buttonClass} text-failure enabled:hover:bg-failure/10`}
        >
          <Trash2 aria-hidden size={16} />
          Delete
        </button>
      )}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {canSnooze && (
          <SnoozeMenu
            task={task}
            label="Snooze"
            actionText="Snooze"
            triggerClassName="btn-ghost"
            disabled={isSaving}
            onSnooze={(preset, day) => snoozeTask(task, preset, day)}
          />
        )}
        {canBreakDown && (
          <button
            type="button"
            onClick={() => navigate(`/breakdown/${taskId}`)}
            className={buttonClass}
          >
            <Sparkles aria-hidden size={16} />
            Break down
          </button>
        )}
        {showEdit && (
          <button
            type="button"
            onClick={() => onEdit(seriesTask)}
            disabled={isSaving}
            className="btn-secondary flex items-center gap-1.5 text-sm"
          >
            <Pencil aria-hidden size={16} />
            Edit
          </button>
        )}
        {canStart && (
          <button
            type="button"
            onClick={() => navigate(`/pomodoro/${taskId}`)}
            className="btn-primary flex items-center gap-1.5 text-sm"
          >
            <Play aria-hidden size={16} />
            Start focus
          </button>
        )}
      </div>
    </div>
  );
}
