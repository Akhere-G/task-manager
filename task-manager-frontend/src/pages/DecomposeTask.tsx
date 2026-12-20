import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Sparkles, Plus, Loader2, Move } from "lucide-react";
import TaskCard from "../features/tasks/components/TaskCard";
import {
  BUILTIN_STATUS,
  type CreateTaskInput,
  type Subtask,
  type Task,
} from "../features/tasks/types";
import useGetTask from "../features/tasks/hooks/useGetTask";
import axios from "axios";
import {
  ErrorState,
  InlineError,
  LoadingState,
  PageHeader,
} from "../components/ui";
import { formatDateRange } from "../features/tasks/utils";
import EditTaskDialog from "../features/tasks/components/EditTaskDialog";
import { PopupModes, useTaskContext } from "../context/TaskContext";
import useReplaceSubtasks from "../features/tasks/hooks/useReplaceSubtasks";
import { aiService } from "../features/ai/api";
import { getErrorType, trackEvent } from "../services/analytics";

const toStagedTask = (task: CreateTaskInput, id: number): Task => ({
  ...task,
  columnId: task.columnId ?? null,
  labelIds: task.labelIds ?? [],
  reminders: task.reminders ?? [],
  id,
  parentId: null,
  position: id,
  subtaskCount: 0,
  subtaskCompletedCount: 0,
  status: task.status ?? BUILTIN_STATUS.toDo,
  isCompleted: false,
  createdAt: "",
  completedAt: null,
  seriesId: id,
  isGhost: false,
});

const stagedFromSubtask = (subtask: Subtask, parent: Task): Task =>
  toStagedTask(
    {
      title: subtask.title,
      description: subtask.description,
      priority: subtask.priority,
      projectId: parent.projectId,
      labelIds: parent.labelIds,
      startAt: parent.startAt,
      endAt: parent.endAt,
    },
    subtask.id,
  );

const nextStagedId = (tasks: Task[]) =>
  Math.max(0, ...tasks.map((task) => task.id)) + 1;

function subtaskErrorText(err: unknown) {
  const errors = axios.isAxiosError(err)
    ? err.response?.data?.errors?.subtasks
    : null;
  if (!errors || typeof errors !== "object") {
    return "Could not save the subtasks.";
  }
  return Object.entries(errors as Record<string, Record<string, string[]>>)
    .map(
      ([index, fields]) =>
        `Subtask ${Number(index) + 1}: ${Object.values(fields).flat().join(", ")}`,
    )
    .join("\n");
}

export default function DecomposeTask() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const { mutateAsync: replaceSubtasks } = useReplaceSubtasks(Number(taskId));

  const {
    data: parentTask,
    isLoading: loadingParent,
    isFetching: fetchingParent,
    isError: isGetParentError,
  } = useGetTask(Number(taskId));

  const savedSteps = parentTask
    ? (parentTask.subtasks ?? []).map((subtask) =>
        stagedFromSubtask(subtask, parentTask),
      )
    : [];
  const [editedSteps, setStagedTasks] = useState<Task[] | null>(null);
  const stagedTasks = editedSteps ?? savedSteps;
  const [isDecomposing, setIsDecomposing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bulkAddErrors, setBulkAddErrors] = useState("");
  const [decomposeError, setDecomposeErrors] = useState("");

  const { selectedTask, closePopup, popupMode } = useTaskContext();

  async function handleDecompose() {
    if (!parentTask) return;
    setIsDecomposing(true);
    trackEvent("ai_task_breakdown_requested");
    try {
      const { tasks } = await aiService.decomposeTask(
        parentTask,
        (parentTask.subtasks ?? []).map(({ title, description }) => ({
          title,
          description,
        })),
      );
      trackEvent("ai_task_breakdown_succeeded", {
        subtask_count: tasks.length,
      });
      setStagedTasks(tasks.map((task, index) => toStagedTask(task, index + 1)));
      setDecomposeErrors("");
    } catch (err) {
      console.error("Failed to decompose task", err);
      trackEvent("ai_task_breakdown_failed", { error_type: getErrorType(err) });

      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        const limitMessage =
          status === 429 || status === 503 ? err.response?.data?.error : null;
        setDecomposeErrors(
          limitMessage || "Something went wrong. Please try again.",
        );
      }
    } finally {
      setIsDecomposing(false);
    }
  }

  const handleDeleteStaged = (id: number) => {
    setStagedTasks(stagedTasks.filter((task) => task.id !== id));
  };

  const handleEdit = async (updatedTask: CreateTaskInput) => {
    const id = selectedTask?.id;
    const updated = stagedTasks.map((task) =>
      task.id === id ? { ...task, ...updatedTask } : task,
    );

    setStagedTasks(updated);
    closePopup();
  };

  const handleAdd = () => {
    if (!parentTask) return;
    setStagedTasks([
      ...stagedTasks,
      toStagedTask(
        {
          title: `Task #${stagedTasks.length + 1}`,
          projectId: parentTask.projectId,
          labelIds: parentTask.labelIds,
          priority: parentTask.priority,
          description: "",
          startAt: parentTask.startAt,
          endAt: parentTask.endAt,
        },
        nextStagedId(stagedTasks),
      ),
    ]);
  };

  const handleClear = () => setStagedTasks([]);

  async function handleConfirmAll() {
    if (stagedTasks.length === 0) return;
    setIsSubmitting(true);
    try {
      await replaceSubtasks(
        stagedTasks.map(({ title, description, priority }) => ({
          title,
          description,
          priority,
        })),
      );
      trackEvent("ai_task_breakdown_applied", {
        subtask_count: stagedTasks.length,
      });
      trackEvent("task_created", {
        source: "breakdown",
        count: stagedTasks.length,
      });
      navigate(`/?task=${parentTask?.id}`);
    } catch (err) {
      console.error("Subtask creation failed", err);
      setBulkAddErrors(subtaskErrorText(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  const hasStaged = stagedTasks.length > 0;
  const isBusy = isDecomposing || fetchingParent;

  if (loadingParent) return <LoadingState />;

  if (isGetParentError) return <ErrorState error="This task doesn't exist." />;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title="Break down task" />

      {parentTask && (
        <div className="flex flex-col gap-1 border-b border-border pb-4">
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-semibold">{parentTask.title}</span>
            <span className="text-sm text-text-sub">
              {formatDateRange(parentTask.startAt, parentTask.endAt)}
            </span>
          </p>
          {parentTask.description && (
            <p className="whitespace-pre-wrap text-sm text-text-sub">
              {parentTask.description}
            </p>
          )}
        </div>
      )}

      {!hasStaged ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <p className="font-semibold">No subtasks yet</p>
          <p className="text-sm text-text-sub">
            Generate steps with AI, or add them yourself.
          </p>
          <button
            type="button"
            onClick={handleDecompose}
            disabled={isBusy}
            className="btn-primary flex items-center gap-2"
          >
            {isDecomposing ? (
              <>
                <Loader2
                  className="animate-spin"
                  size={16}
                  aria-hidden="true"
                />
                Analysing...
              </>
            ) : (
              <>
                <Sparkles size={16} aria-hidden="true" />
                Generate subtasks
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-text-sub">
            {stagedTasks.length}{" "}
            {stagedTasks.length === 1 ? "subtask" : "subtasks"}. Saving replaces
            the existing subtasks.
          </p>
          <button
            type="button"
            aria-label="Regenerate sub tasks"
            onClick={handleDecompose}
            disabled={isBusy}
            className="btn-ghost flex items-center gap-1 text-sm"
          >
            <Sparkles size={14} aria-hidden="true" /> Regenerate
          </button>
        </div>
      )}

      {decomposeError && <InlineError>{decomposeError}</InlineError>}
      {bulkAddErrors && (
        <InlineError>
          <span className="whitespace-pre-wrap">{bulkAddErrors}</span>
        </InlineError>
      )}
      {parentTask && stagedTasks.length > 0 && (
        <TaskList
          stagedTasks={stagedTasks}
          setStagedTasks={setStagedTasks}
          handleDeleteStaged={handleDeleteStaged}
        />
      )}
      <AddTaskFooter
        handleAdd={handleAdd}
        handleClear={handleClear}
        handleConfirmAll={handleConfirmAll}
        isSubmitting={isSubmitting}
        length={stagedTasks.length}
      />
      {popupMode === PopupModes.Edit && selectedTask && (
        <EditTaskDialog
          task={selectedTask}
          onSubmit={handleEdit}
          close={closePopup}
        />
      )}
    </div>
  );
}

interface TaskListProps {
  stagedTasks: Task[];
  setStagedTasks: (tasks: Task[]) => void;
  handleDeleteStaged: (id: number) => void;
}

function TaskList({
  stagedTasks,
  setStagedTasks,
  handleDeleteStaged,
}: TaskListProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {stagedTasks.map((task, i) => (
        <div
          className="relative"
          key={task.id}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData("task", i.toString());
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            const j = Number(e.dataTransfer.getData("task"));
            const tasks = [...stagedTasks];

            const temp = tasks[i];
            tasks[i] = tasks[j];
            tasks[j] = temp;
            setStagedTasks(tasks);
          }}
        >
          <TaskCard
            {...task}
            titleIcon={<Move width={20} height={20} />}
            showOpen={false}
            showSetIsComplete={false}
            showPomodoro={false}
            showDecompose={false}
            showSnooze={false}
            onDelete={(task) => handleDeleteStaged(task.id)}
          />
        </div>
      ))}
    </div>
  );
}
interface AddTaskFooterProps {
  handleAdd: () => void;
  handleClear: () => void;
  handleConfirmAll: () => void;
  isSubmitting: boolean;
  length: number;
}
function AddTaskFooter({
  handleAdd,
  handleClear,
  handleConfirmAll,
  isSubmitting,
  length,
}: AddTaskFooterProps) {
  const isDisabled = isSubmitting || length === 0;
  return (
    <footer className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
      <button
        type="button"
        className="btn-secondary flex items-center gap-2"
        onClick={handleAdd}
        disabled={isSubmitting}
      >
        <Plus size={16} aria-hidden="true" /> Add subtask
      </button>
      <button
        type="button"
        onClick={handleClear}
        className="btn-ghost"
        disabled={isDisabled}
      >
        Clear all
      </button>
      <button
        type="button"
        onClick={handleConfirmAll}
        className="btn-primary flex items-center gap-2"
        disabled={isDisabled}
      >
        {isSubmitting && (
          <Loader2 className="animate-spin" size={16} aria-hidden="true" />
        )}
        Save {length} {length === 1 ? "subtask" : "subtasks"}
      </button>
    </footer>
  );
}
