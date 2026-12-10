import { ChevronDown, ChevronUp, Repeat } from "lucide-react";
import { useState } from "react";

import LabelChips from "../../labels/LabelChips";
import ProjectLabel from "../../projects/ProjectLabel";
import { describeRecurrence } from "../recurrence";
import type { Task } from "../types";
import { formatDateRelative } from "../utils";
import PriorityFlag from "./PriorityFlag";
import TaskTime from "./TaskTime";

const PREVIEW_LENGTH = 100;

interface TaskSummaryProps {
  task: Task;
  fullDescription?: boolean;
}

export default function TaskSummary({
  task,
  fullDescription = false,
}: TaskSummaryProps) {
  const [showMore, setShowMore] = useState(false);
  const description = task.description ?? "";
  const characters = Array.from(description);
  const isLong = characters.length > PREVIEW_LENGTH;
  const shownDescription =
    isLong && !showMore && !fullDescription
      ? `${characters.slice(0, PREVIEW_LENGTH).join("")}...`
      : description;
  const ShowMoreIcon = showMore ? ChevronUp : ChevronDown;

  return (
    <div className="flex flex-col gap-2">
      <TaskTime
        task={task}
        className="text-base font-semibold text-text-main"
      />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-sub">
        <ProjectLabel projectId={task.projectId} />
        <LabelChips labelIds={task.labelIds} />
        <PriorityFlag priority={task.priority} />
      </div>
      {task.isRepeating && (
        <p className="flex items-center gap-1.5 text-sm text-text-sub">
          <Repeat aria-hidden size={14} />
          {describeRecurrence(task)}
          {task.repeatUntil && (
            <span> until {formatDateRelative(task.repeatUntil)}</span>
          )}
        </p>
      )}
      {description && (
        <div className="flex flex-col">
          <p className="m-0 whitespace-pre-line wrap-break-word text-sm text-text-main">
            {shownDescription}
          </p>
          {isLong && !fullDescription && (
            <button
              type="button"
              aria-label={showMore ? "Show Less" : "Show More"}
              className="cursor-pointer self-end rounded-md hover:bg-surface-muted"
              onClick={() => setShowMore((prev) => !prev)}
            >
              <ShowMoreIcon aria-hidden size={16} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
