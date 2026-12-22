import { ResponsiveDialog } from "../../../components/ui";
import useGetTask from "../hooks/useGetTask";
import usePendingWrite from "../hooks/usePendingWrite";
import type { SnoozePreset, Task } from "../types";
import { taskTargetId } from "../utils";
import CompleteBox from "./CompleteBox";
import SubtaskChecklist from "./SubtaskChecklist";
import TaskActions from "./TaskActions";
import TaskSummary from "./TaskSummary";

interface TaskDetailsProps {
  task: Task;
  close: () => void;
  onDelete: (task: Task) => void;
  onEdit: (task: Task) => void;
  setIsCompleted: (
    id: number,
    isCompleted: boolean,
    task?: Task,
  ) => Promise<void>;
  snoozeTask: (task: Task, preset: SnoozePreset, day?: string) => void;
}

export default function TaskDetails({
  task,
  close,
  onDelete,
  onEdit,
  setIsCompleted,
  snoozeTask,
}: TaskDetailsProps) {
  const seriesTask = useGetTask(taskTargetId(task)).data;
  const { shown, isSaving } = usePendingWrite(
    taskTargetId(task),
    task.isGhost ? task : (seriesTask ?? task),
  );

  return (
    <ResponsiveDialog
      title={shown.title}
      close={close}
      showCloseButton={false}
      lead={
        <CompleteBox
          task={shown}
          disabled={isSaving}
          onToggle={() =>
            setIsCompleted(taskTargetId(shown), !shown.isCompleted, shown)
          }
        />
      }
      footer={
        <TaskActions
          task={shown}
          isSaving={isSaving}
          onDelete={onDelete}
          onEdit={onEdit}
          snoozeTask={snoozeTask}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <TaskSummary task={shown} fullDescription />
        <SubtaskChecklist
          parentId={seriesTask?.id ?? task.id}
          subtasks={seriesTask?.subtasks ?? []}
        />
      </div>
    </ResponsiveDialog>
  );
}
