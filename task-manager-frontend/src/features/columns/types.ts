import type { TaskFilters } from "../tasks/taskParams";
import type { TaskView } from "../tasks/views";

export interface ProjectColumn {
  id: number;
  projectId: number;
  name: string;
  colour: string;
  position: number;
}

export type ColumnInput = Pick<ProjectColumn, "name"> &
  Partial<Pick<ProjectColumn, "colour">>;

export type DeleteChoice = { moveToId: number } | { trashTasks: true };

export interface BoardMoveInput {
  status: string;
  afterId: number | null;
  beforeId: number | null;
}

export const DEFAULT_COLUMN_COLOUR = "#64748b";

/** What a board's columns share when they load their own tasks. */
export interface BoardQuery {
  filters: TaskFilters;
  search: string;
  view: TaskView;
}
