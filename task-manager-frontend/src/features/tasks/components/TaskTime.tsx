import { AlertCircle } from "lucide-react";

import type { Task } from "../types";
import {
  formatDateRange,
  formatMinutes,
  isTaskOverdue,
  taskMinutes,
} from "../utils";

export default function TaskTime({ task }: { task: Task }) {
  const minutes = taskMinutes(task);
  const isOverdue = isTaskOverdue(task);

  return (
    <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums">
      {minutes > 0 && (
        <span className="text-text-sub">{formatMinutes(minutes)}</span>
      )}
      <time
        className={`inline-flex items-center gap-1 whitespace-nowrap ${isOverdue ? "text-failure" : "text-text-sub"}`}
      >
        {isOverdue && <AlertCircle role="img" aria-label="Overdue" size={14} />}
        {formatDateRange(task.startAt, task.endAt)}
      </time>
    </div>
  );
}
