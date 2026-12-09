import type { SnoozePreset, Task } from "../types";
import { PopupModes, useTaskContext } from "../../../context/TaskContext";
import { taskTargetId } from "../utils";
import usePendingWrite from "../hooks/usePendingWrite";
import useDeleteTask from "../hooks/useDeleteTask";
import useSetIsCompleted from "../hooks/useSetIsCompleted";
import useSnoozeTask from "../hooks/useSnoozeTask";
import CompleteBox from "./CompleteBox";
import SavingSpinner from "./SavingSpinner";
import SubtaskCount from "./SubtaskCount";
import TaskActions from "./TaskActions";
import TaskSummary from "./TaskSummary";

interface TaskCardProps extends Task {
  titleIcon?: React.ReactNode;
  setIsCompleted: (id: number, isComplete: boolean, task?: Task) => void;
  isSaving?: boolean;
  onDelete: (task: Task) => void;
  onEdit: (task: Task) => void;
  onOpen: (task: Task) => void;
  showOpen?: boolean;
  showDelete?: boolean;
  showEdit?: boolean;
  showPomodoro?: boolean;
  showSetIsComplete?: boolean;
  showDecompose?: boolean;
  fullDescription?: boolean;
  showSnooze?: boolean;
  snoozeTask: (task: Task, preset: SnoozePreset, day?: string) => void;
}

function TaskCard({
  titleIcon,
  setIsCompleted,
  isSaving = false,
  onDelete,
  onEdit,
  onOpen,
  showOpen = true,
  showDelete = true,
  showEdit = true,
  showPomodoro = true,
  showSetIsComplete = true,
  showDecompose = true,
  fullDescription = false,
  showSnooze = true,
  snoozeTask,
  ...task
}: TaskCardProps) {
  return (
    <article
      className={`flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface ${task.isCompleted ? "opacity-60" : ""}`}
    >
      <header className="flex items-center gap-3 border-b border-border p-3">
        {showSetIsComplete && (
          <CompleteBox
            task={task}
            disabled={isSaving}
            onToggle={() =>
              setIsCompleted(taskTargetId(task), !task.isCompleted, task)
            }
          />
        )}
        <h3
          className={`flex min-w-0 flex-1 items-center gap-2 font-semibold wrap-break-word ${task.isCompleted ? "text-text-sub line-through" : "text-text-main"}`}
        >
          {titleIcon}
          {showOpen ? (
            <button
              type="button"
              aria-label={`Open task: ${task.title}`}
              onClick={() => onOpen(task)}
              className="cursor-pointer text-left hover:underline"
            >
              {task.title}
            </button>
          ) : (
            <span>{task.title}</span>
          )}
        </h3>
        {isSaving && <SavingSpinner className="text-text-sub" />}
      </header>

      <div className="flex grow flex-col gap-2 p-3">
        <TaskSummary task={task} fullDescription={fullDescription} />
        <SubtaskCount
          done={task.subtaskCompletedCount}
          total={task.subtaskCount}
        />
      </div>

      <TaskActions
        task={task}
        isSaving={isSaving}
        showDelete={showDelete}
        showEdit={showEdit}
        showPomodoro={showPomodoro}
        showDecompose={showDecompose}
        showSnooze={showSnooze}
        onDelete={onDelete}
        onEdit={onEdit}
        snoozeTask={snoozeTask}
        className="border-t border-border p-3"
      />
    </article>
  );
}

interface TaskCardConnectedProps extends Task {
  titleIcon?: React.ReactNode;
  setIsCompleted?: (id: number, isCompleted: boolean, task?: Task) => void;
  onDelete?: (task: Task) => void;
  onEdit?: (task: Task) => void;
  showOpen?: boolean;
  showDelete?: boolean;
  showEdit?: boolean;
  showPomodoro?: boolean;
  showSetIsComplete?: boolean;
  showDecompose?: boolean;
  showSnooze?: boolean;
  fullDescription?: boolean;
}
export default function TaskCardConnected(props: TaskCardConnectedProps) {
  const { openPopup, closePopup } = useTaskContext();
  const { setIsCompleted } = useSetIsCompleted();
  const deleteTask = useDeleteTask();
  const { mutate: snooze } = useSnoozeTask({ onSnooze: closePopup });
  const { shown, isSaving, isRemoved } = usePendingWrite(
    taskTargetId(props),
    props,
  );
  if (isRemoved) return null;

  return (
    <TaskCard
      setIsCompleted={setIsCompleted}
      isSaving={isSaving}
      onDelete={deleteTask}
      onEdit={(task) => openPopup(task, PopupModes.Edit)}
      onOpen={() => openPopup(props, PopupModes.View)}
      snoozeTask={(task, preset, day) => snooze({ task, preset, day })}
      {...shown}
    />
  );
}
