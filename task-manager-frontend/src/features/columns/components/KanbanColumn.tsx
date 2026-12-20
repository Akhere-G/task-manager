import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Settings } from "lucide-react";
import { useState } from "react";

import type { CategoryQuery } from "../../tasks/taskParams";
import { useCategoryTasks } from "../../tasks/hooks/useCategoryTasks";
import type { Task } from "../../tasks/types";
import { columnCategoryParams } from "../boardCache";
import {
  isProjectColumn,
  type BoardColumn,
  type BoardQuery,
  type ProjectColumn,
} from "../types";
import GroupActionsMenu from "../../tasks/components/GroupActionsMenu";
import useBulkResult from "../../tasks/hooks/useBulkResult";
import ColumnCards from "./ColumnCards";
import ColumnSettings from "./ColumnSettings";
import ColumnTitle from "./ColumnTitle";
import QuickAddCard from "./QuickAddCard";

export const columnDragId = (status: string) => `column-${status}`;

interface KanbanColumnProps extends BoardQuery {
  column: BoardColumn;
  projectId: number | null;
  /** The board as just dropped, shown until the server's answer is loaded. */
  droppedTasks?: Task[];
  /** Where this column's tasks can be moved in bulk. */
  moveChoices: string[];
  onDelete: (column: ProjectColumn) => void;
}

export default function KanbanColumn({
  column,
  projectId,
  filters,
  search,
  view,
  droppedTasks,
  moveChoices,
  onDelete,
}: KanbanColumnProps) {
  const [showSettings, setShowSettings] = useState(false);
  const projectColumn = isProjectColumn(column) ? column : null;
  const query: CategoryQuery = {
    filters,
    search,
    view,
    params: columnCategoryParams(projectId, column.name),
  };
  const feed = useCategoryTasks(query);
  const { banner, onResult } = useBulkResult();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: columnDragId(column.name),
    data: { type: "column", status: column.name },
    animateLayoutChanges: () => false,
    disabled: { draggable: projectColumn === null },
  });

  return (
    <section
      ref={setNodeRef}
      aria-label={column.name}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
      }}
      className={`flex max-h-[75vh] min-w-56 flex-1 flex-col gap-2 rounded-lg ${isDragging ? "opacity-50" : ""}`}
    >
      <header className="flex items-center gap-2 border-b pb-1.5">
        {projectColumn && (
          <button
            type="button"
            aria-label={`Drag column ${column.name}`}
            className="cursor-grab touch-none text-text-sub"
            {...attributes}
            {...listeners}
          >
            <GripVertical size={16} aria-hidden />
          </button>
        )}
        <span
          aria-hidden
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: column.colour }}
        />
        <ColumnTitle
          name={column.name}
          total={feed.total}
          totalMinutes={feed.totalMinutes}
        />
        {banner}
        <GroupActionsMenu
          name={column.name}
          count={feed.total}
          query={query}
          onResult={onResult}
          columnChoices={moveChoices}
        />
        {projectColumn && (
          <button
            type="button"
            aria-label={`Settings for ${column.name}`}
            aria-expanded={showSettings}
            onClick={() => setShowSettings((open) => !open)}
            className="text-text-sub hover:text-text-main"
          >
            <Settings size={16} aria-hidden />
          </button>
        )}
      </header>
      {projectColumn && showSettings && (
        <div>
          <ColumnSettings
            column={projectColumn}
            onDelete={() => onDelete(projectColumn)}
          />
        </div>
      )}
      <ColumnCards {...feed} tasks={droppedTasks ?? feed.tasks} />
      <div>
        <QuickAddCard projectId={projectId} status={column.name} />
      </div>
    </section>
  );
}
