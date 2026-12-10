import { useState } from "react";
import ProjectLabel from "../../projects/ProjectLabel";
import LabelChips from "../../labels/LabelChips";
import SubtaskCount from "./SubtaskCount";
import type { SnoozePreset, Task } from "../types";
import {
  Trash2,
  CheckCircle,
  Clock,
  AlertCircle,
  Pencil,
  ChevronDown,
  ChevronUp,
  Play,
  Sparkles,
  Repeat,
} from "lucide-react";
import { PopupModes, useTaskContext } from "../../../context/TaskContext";
import { useNavigate } from "react-router-dom";
import { formatDateRange, formatDateRelative, taskTargetId } from "../utils";
import usePendingWrite from "../hooks/usePendingWrite";
import useDeleteTask from "../hooks/useDeleteTask";
import useSetIsCompleted from "../hooks/useSetIsCompleted";
import useSnoozeTask from "../hooks/useSnoozeTask";
import SnoozeMenu from "./SnoozeMenu";
import { describeRecurrence } from "../recurrence";
import PriorityFlag from "./PriorityFlag";
import SavingSpinner from "./SavingSpinner";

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
  const {
    seriesId,
    isGhost,
    title,
    projectId,
    labelIds,
    priority,
    description,
    isCompleted,
    startAt,
    endAt,
    isRepeating,
    repeatUntil,
  } = task;
  const repeatLabel = describeRecurrence(task);
  const [showMore, setShowMore] = useState(false);
  const navigate = useNavigate();

  const isOverdue = !isCompleted && !!endAt && new Date(endAt) < new Date();

  const desc = description || "";
  const maxDescriptionLength = 100;
  const isLongDesc = desc.length > maxDescriptionLength;
  const formattedDescription =
    isLongDesc && !showMore && !fullDescription
      ? desc.substring(0, 100) + "..."
      : desc;
  const ShowMoreIcon = showMore ? ChevronUp : ChevronDown;

  const dateStr = formatDateRange(startAt, endAt);

  return (
    <article
      className={`
      relative flex flex-col h-full shadow-sm rounded-md border transition-all duration-150 bg-surface overflow-hidden
      border-surface
      ${isCompleted ? "opacity-60" : ""}
    `}
    >
      <header
        className={`p-3 flex gap-4 items-center ${isCompleted ? "bg-surface-muted" : "bg-brand text-text-inverse"}`}
      >
        {showSetIsComplete && (
          <button
            onClick={() => {
              setIsCompleted(taskTargetId(task), !isCompleted, task);
            }}
            disabled={isSaving}
            title={isCompleted ? "Mark as pending" : "Mark as complete"}
            aria-label={
              isCompleted ? "Mark task as pending" : "Mark task as completed"
            }
            className="p-1.5 bg-surface rounded-full transition-colors group cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle
              aria-hidden="true"
              className={`w-5 h-5 transition-all group-hover:scale-110 
                ${isCompleted ? "text-success group-hover:text-text-sub fill-success/20 group-hover:fill-transparent" : "text-text-sub group-hover:text-success"}`}
            />
          </button>
        )}
        <h3
          className={`flex gap-2 font-semibold truncate text-text-inverse ${isCompleted ? "line-through opacity-80 text-text-main" : ""}`}
        >
          {titleIcon}
          {showOpen ? (
            <button
              type="button"
              aria-label={`Open task: ${title}`}
              onClick={() => onOpen(task)}
              className="truncate text-left cursor-pointer hover:underline"
            >
              {title}
            </button>
          ) : (
            <span className="truncate">{title}</span>
          )}
        </h3>
        {isSaving && <SavingSpinner className="ml-auto" />}
      </header>

      <div className="p-3  grow space-y-2  flex flex-col">
        <div className="flex justify-between items-start">
          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-brand">
            <PriorityFlag priority={priority} size={12} />
            <ProjectLabel projectId={projectId} />
          </span>
          {isOverdue && <AlertCircle className="mr-1.5 w-4 h-4 text-failure" />}
        </div>
        <LabelChips labelIds={labelIds} />
        <SubtaskCount
          done={task.subtaskCompletedCount}
          total={task.subtaskCount}
        />
        <div className="flex flex-col">
          <p className="text-sm text-text-main leading-relaxed m-0 whitespace-pre-line wrap-break-word">
            {formattedDescription}
          </p>
          {isLongDesc && !fullDescription && (
            <button
              aria-label={showMore ? "Show Less" : "Show More"}
              className="rounded-md hover:bg-surface-muted transition-colors group cursor-pointer self-end"
              onClick={() => setShowMore((prev) => !prev)}
            >
              <ShowMoreIcon
                aria-hidden="true"
                className="w-5 h-5 group-hover:scale-110 transition-all"
              />
            </button>
          )}
        </div>

        <div className="flex gap-2 mt-auto">
          {isRepeating && (
            <div className="flex gap-2 items-center text-xs text-text-sub ">
              <Repeat className="w-4 h-4" />
              <p className="uppercase tracking-wide ">
                {repeatLabel}
                {repeatUntil && (
                  <span> until {formatDateRelative(repeatUntil)}</span>
                )}
              </p>
            </div>
          )}
          <div className="flex items-center gap-2 text-text-sub tracking-wide pr-1.25">
            <Clock className="w-4 h-4" />
            <time
              className={`text-xs font-medium ${isOverdue ? "text-failure font-bold" : ""}`}
            >
              {dateStr}
            </time>
          </div>
        </div>
      </div>

      <footer className="p-3 pt-2 mt-auto border-t border-slate-100 dark:border-slate-800 bg-surface-muted items-end rounded-b-md flex justify-between gap-0.5 flex-col xl:flex-row">
        <div className="flex gap-1">
          {showDelete && (
            <button
              onClick={() =>
                onDelete(isGhost ? { ...task, id: seriesId } : task)
              }
              disabled={isSaving}
              title="Delete Task"
              aria-label={`Delete task: ${title}`}
              className="p-1.5 rounded-md hover:bg-failure/10 transition-colors group cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2
                aria-hidden="true"
                className="w-5 h-5 text-failure/70 group-hover:text-failure group-hover:scale-110 transition-all"
              />
            </button>
          )}

          {showEdit && (
            <button
              onClick={() => onEdit(isGhost ? { ...task, id: seriesId } : task)}
              disabled={isSaving}
              title="Edit Task"
              aria-label={`Edit task: ${title}`}
              className="p-1.5 rounded-md hover:bg-info/10 transition-colors group cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Pencil
                aria-hidden="true"
                className="w-5 h-5 text-info/70 group-hover:text-info group-hover:scale-110 transition-all"
              />
            </button>
          )}
          {!isCompleted && showPomodoro && (
            <button
              onClick={() => navigate(`/pomodoro/${taskTargetId(task)}`)}
              title="Start Task"
              aria-label={`Start task: ${title}`}
              className="p-1.5 rounded-md hover:bg-success/10 transition-colors group cursor-pointer"
            >
              <Play
                aria-hidden="true"
                className="w-5 h-5 text-success/70 group-hover:text-success group-hover:scale-110 transition-all"
              />
            </button>
          )}

          {!isCompleted && showDecompose && (
            <button
              onClick={() => navigate(`/breakdown/${taskTargetId(task)}`)}
              title="Break down Task"
              aria-label={`Break down task: ${title}`}
              className="p-1.5 rounded-md hover:bg-brand/10 transition-colors group cursor-pointer"
            >
              <Sparkles
                aria-hidden="true"
                className="w-5 h-5 text-brand/70 group-hover:text-brand group-hover:scale-110 transition-all"
              />
            </button>
          )}
          {!isCompleted && showSnooze && (
            <SnoozeMenu
              task={task}
              disabled={isSaving}
              onSnooze={(preset, day) => snoozeTask(task, preset, day)}
            />
          )}
        </div>
      </footer>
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
