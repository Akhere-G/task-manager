import { AlertCircle } from "lucide-react";

import type { Task } from "../types";
import {
  formatDateRange,
  formatMinutes,
  isTaskOverdue,
  taskMinutes,
} from "../utils";

interface TaskTimeProps {
  task: Task;
  className?: string;
}

export default function TaskTime({
  task,
  className = "text-xs text-text-sub",
}: TaskTimeProps) {
  const minutes = taskMinutes(task);
  const isOverdue = isTaskOverdue(task);

  return (
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums ${className}`}
    >
      <time
        className={`inline-flex items-center gap-1 whitespace-nowrap ${isOverdue ? "text-failure" : ""}`}
      >
        {isOverdue && <AlertCircle role="img" aria-label="Overdue" size={14} />}
        {formatDateRange(task.startAt, task.endAt)}
      </time>
      {minutes > 0 && (
        <span className="font-normal text-text-sub">
          {formatMinutes(minutes)}
        </span>
      )}
    </div>
  );
}
