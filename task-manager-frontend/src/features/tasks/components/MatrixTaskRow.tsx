import { GripVertical, Repeat } from "lucide-react";

import { PopupModes, useTaskContext } from "../../../context/TaskContext";
import ProjectLabel from "../../projects/ProjectLabel";
import { priorityRingClasses } from "../constants";
import { SelectBox } from "./SelectBox";
import usePendingWrite from "../hooks/usePendingWrite";
import useSetIsCompleted from "../hooks/useSetIsCompleted";
import { describeRecurrence } from "../recurrence";
import type { Task } from "../types";
import { taskTargetId } from "../utils";
import SavingSpinner from "./SavingSpinner";
import TaskTime from "./TaskTime";

interface MatrixTaskRowProps {
  task: Task;
  onDragTask: (task: Task | null) => void;
  setIsCompleted: (id: number, isCompleted: boolean, task?: Task) => void;
  isSaving?: boolean;
  onOpen: (task: Task) => void;
}

export function MatrixTaskRow({
  task,
  onDragTask,
  setIsCompleted,
  isSaving = false,
  onOpen,
}: MatrixTaskRowProps) {
  const complete = () => {
    setIsCompleted(taskTargetId(task), !task.isCompleted, task);
  };

  return (
    <article
      draggable={!isSaving}
      onDragStart={() => onDragTask(task)}
      onDragEnd={() => onDragTask(null)}
      className={`group flex cursor-grab items-center gap-2 border-b border-border px-2 py-2 hover:bg-surface-muted/60 focus-within:bg-surface-muted/60 ${task.isCompleted ? "opacity-60" : ""}`}
    >
      <GripVertical
        aria-hidden
        size={14}
        className="shrink-0 text-text-sub/50 group-hover:text-text-sub"
      />
      <SelectBox task={task} />
      <button
        type="button"
        onClick={complete}
        disabled={isSaving}
        aria-label={
          task.isCompleted ? "Mark task as pending" : "Mark task as completed"
        }
        title={task.isCompleted ? "Mark as pending" : "Mark as complete"}
        className={`h-4.5 w-4.5 shrink-0 cursor-pointer rounded-md border-2 disabled:cursor-not-allowed disabled:opacity-50 ${task.isCompleted ? "border-success bg-success" : priorityRingClasses[task.priority]}`}
      />
      <div className="flex min-w-0 flex-1 items-baseline gap-2">
        <button
          type="button"
          aria-label={`Open task: ${task.title}`}
          onClick={() => onOpen(task)}
          className={`flex min-w-0 shrink-0 max-w-[70%] cursor-pointer items-center gap-1.5 text-left text-sm font-medium hover:underline ${task.isCompleted ? "line-through" : ""}`}
        >
          <span className="truncate">{task.title}</span>
          {task.isRepeating && (
            <Repeat aria-hidden size={12} className="shrink-0 text-text-sub">
              <title>{describeRecurrence(task)}</title>
            </Repeat>
          )}
        </button>
        <span className="flex min-w-0 items-center gap-1 text-xs text-text-sub">
          <ProjectLabel projectId={task.projectId} />
          {task.description && (
            <span className="truncate">· {task.description}</span>
          )}
        </span>
      </div>
      {isSaving && <SavingSpinner className="text-text-sub" />}
      <TaskTime task={task} />
    </article>
  );
}

export default function MatrixTaskRowConnected(
  props: Pick<MatrixTaskRowProps, "task" | "onDragTask">,
) {
  const { openPopup } = useTaskContext();
  const { setIsCompleted } = useSetIsCompleted();
  const { shown, isSaving, isRemoved } = usePendingWrite(
    taskTargetId(props.task),
    props.task,
  );
  if (isRemoved) return null;

  return (
    <MatrixTaskRow
      {...props}
      task={shown}
      setIsCompleted={setIsCompleted}
      isSaving={isSaving}
      onOpen={() => openPopup(props.task, PopupModes.View)}
    />
  );
}
