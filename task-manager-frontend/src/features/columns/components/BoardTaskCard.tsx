import { Repeat } from "lucide-react";
import { useSearchParams } from "react-router-dom";

import { PopupModes, useTaskContext } from "../../../context/TaskContext";
import LabelChips from "../../labels/LabelChips";
import ProjectLabel from "../../projects/ProjectLabel";
import CompleteBox from "../../tasks/components/CompleteBox";
import PriorityBadge from "../../tasks/components/PriorityBadge";
import { SelectBox } from "../../tasks/components/SelectBox";
import SubtaskCount from "../../tasks/components/SubtaskCount";
import SavingSpinner from "../../tasks/components/SavingSpinner";
import TaskTime from "../../tasks/components/TaskTime";
import usePendingWrite from "../../tasks/hooks/usePendingWrite";
import useSetIsCompleted from "../../tasks/hooks/useSetIsCompleted";
import { describeRecurrence } from "../../tasks/recurrence";
import type { Task } from "../../tasks/types";
import { taskTargetId } from "../../tasks/utils";

interface BoardTaskCardProps {
  task: Task;
  showProject: boolean;
  setIsCompleted: (id: number, isCompleted: boolean, task?: Task) => void;
  isSaving?: boolean;
  onOpen: (task: Task) => void;
}

export function BoardTaskCard({
  task,
  showProject,
  setIsCompleted,
  isSaving = false,
  onOpen,
}: BoardTaskCardProps) {
  return (
    <article
      className={`flex flex-col gap-1.5 rounded-lg border border-border bg-surface p-2.5 ${task.isCompleted ? "opacity-60" : ""}`}
    >
      <div className="flex items-start gap-2">
        <SelectBox task={task} />
        <CompleteBox
          task={task}
          disabled={isSaving}
          label={`Complete task ${task.title}`}
          onToggle={() =>
            setIsCompleted(taskTargetId(task), !task.isCompleted, task)
          }
        />
        <button
          type="button"
          aria-label={`Open task: ${task.title}`}
          onClick={() => onOpen(task)}
          className={`min-w-0 flex-1 cursor-pointer text-left text-sm font-medium wrap-break-word hover:underline ${task.isCompleted ? "line-through" : ""}`}
        >
          {task.title}
        </button>
        {isSaving && <SavingSpinner className="text-text-sub" />}
        <PriorityBadge priority={task.priority} />
      </div>

      <div className="flex flex-col gap-1.5 pl-6.5">
        {task.startAt && (
          <TaskTime
            task={task}
            className="justify-between text-xs text-text-sub"
          />
        )}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-sub">
          {showProject && <ProjectLabel projectId={task.projectId} />}
          {task.isRepeating && (
            <Repeat aria-hidden size={12}>
              <title>{describeRecurrence(task)}</title>
            </Repeat>
          )}
          <SubtaskCount
            done={task.subtaskCompletedCount}
            total={task.subtaskCount}
          />
        </div>
        <LabelChips labelIds={task.labelIds} />
      </div>
    </article>
  );
}

export default function BoardTaskCardConnected({ task }: { task: Task }) {
  const { openPopup } = useTaskContext();
  const { setIsCompleted } = useSetIsCompleted();
  const [searchParams] = useSearchParams();
  const { shown, isSaving, isRemoved } = usePendingWrite(
    taskTargetId(task),
    task,
  );
  if (isRemoved) return null;

  return (
    <BoardTaskCard
      task={shown}
      showProject={task.projectId !== Number(searchParams.get("project"))}
      setIsCompleted={setIsCompleted}
      isSaving={isSaving}
      onOpen={() => openPopup(task, PopupModes.View)}
    />
  );
}
