import type { TaskFilters } from "../tasks/taskParams";
import { BUILTIN_STATUS } from "../tasks/types";
import type { TaskView } from "../tasks/views";

export interface BoardColumn {
  id: number | null;
  name: string;
  colour: string;
}

export interface ProjectColumn extends BoardColumn {
  id: number;
  projectId: number;
  position: number;
}

export const isProjectColumn = (column: BoardColumn): column is ProjectColumn =>
  column.id !== null;

export type ColumnInput = Pick<ProjectColumn, "name"> &
  Partial<Pick<ProjectColumn, "colour">>;

export type DeleteChoice = { moveToId: number } | { trashTasks: true };

export interface BoardMoveInput {
  status: string;
  afterId: number | null;
  beforeId: number | null;
}

export const DEFAULT_COLUMN_COLOUR = "#64748b";

export const INBOX_COLUMNS: readonly BoardColumn[] = [
  { id: null, name: BUILTIN_STATUS.toDo, colour: DEFAULT_COLUMN_COLOUR },
  { id: null, name: BUILTIN_STATUS.inProgress, colour: "#3b82f6" },
  { id: null, name: BUILTIN_STATUS.done, colour: "#10b981" },
];

/** What a board's columns share when they load their own tasks. */
export interface BoardQuery {
  filters: TaskFilters;
  search: string;
  view: TaskView;
}
