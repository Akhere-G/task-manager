import { CalendarDays, Repeat } from "lucide-react";
import ProjectLabel from "../../projects/ProjectLabel";
import { hasParsedParts, type QuickAddResult } from "../quickAdd/parseQuickAdd";
import { describeRecurrence } from "../recurrence";
import { DEFAULT_PRIORITY } from "../types";
import { formatDateRange } from "../utils";
import PriorityBadge from "./PriorityBadge";

interface QuickAddPreviewProps {
  result: QuickAddResult;
}

const chipClass =
  "flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-text-sub";

export function QuickAddPreview({ result }: QuickAddPreviewProps) {
  if (!hasParsedParts(result)) return null;
  const { startAt, endAt, priority, projectId, labelNames, repeat } = result;
  return (
    <ul
      className="flex flex-wrap items-center gap-2"
      aria-label="Parsed details"
    >
      {startAt && endAt && (
        <li className={chipClass}>
          <CalendarDays aria-hidden size={12} />
          {formatDateRange(startAt.toISOString(), endAt.toISOString())}
        </li>
      )}
      {priority !== DEFAULT_PRIORITY && (
        <li>
          <PriorityBadge priority={priority} />
        </li>
      )}
      {projectId !== null && (
        <li className={chipClass}>
          <ProjectLabel projectId={projectId} />
        </li>
      )}
      {labelNames.map((name) => (
        <li key={name} className={chipClass}>
          @{name}
        </li>
      ))}
      {repeat && (
        <li className={chipClass}>
          <Repeat aria-hidden size={12} />
          {describeRecurrence(repeat)}
        </li>
      )}
    </ul>
  );
}
