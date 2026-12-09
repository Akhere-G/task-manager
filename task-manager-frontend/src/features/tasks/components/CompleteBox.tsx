import { priorityRingClasses } from "../constants";
import type { Task } from "../types";

interface CompleteBoxProps {
  task: Pick<Task, "isCompleted" | "priority">;
  disabled?: boolean;
  label?: string;
  onToggle: () => void;
}

export default function CompleteBox({
  task,
  disabled = false,
  label,
  onToggle,
}: CompleteBoxProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      title={task.isCompleted ? "Mark as pending" : "Mark as complete"}
      aria-label={
        label ??
        (task.isCompleted ? "Mark task as pending" : "Mark task as completed")
      }
      className={`h-5 w-5 shrink-0 cursor-pointer rounded-md border-2 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${task.isCompleted ? "border-success bg-success" : priorityRingClasses[task.priority]}`}
    />
  );
}
