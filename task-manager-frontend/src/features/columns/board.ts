import { arrayMove } from "@dnd-kit/sortable";
import { BUILTIN_STATUS, type Task } from "../tasks/types";
import type { BoardMoveInput } from "./types";

/** A column's name, which is the status of its tasks. */
export type ColumnKey = string;
export type TasksByColumn = Map<ColumnKey, Task[]>;

export type DropTarget =
  { type: "task"; taskId: number } | { type: "column"; status: ColumnKey };

export interface BoardDrop {
  columns: TasksByColumn;
  move: BoardMoveInput;
}

/** The board after dropping `taskId` on `target`, and the neighbours to send. */
export function dropTask(
  groups: TasksByColumn,
  taskId: number,
  target: DropTarget,
): BoardDrop | null {
  const fromKey = findColumnOf(groups, taskId);
  const toKey =
    target.type === "column"
      ? target.status
      : findColumnOf(groups, target.taskId);
  if (fromKey === undefined || toKey === undefined) return null;

  const source = groups.get(fromKey) ?? [];
  const from = source.findIndex((task) => task.id === taskId);
  const moved = source[from];
  if (!moved) return null;

  const destination = groups.get(toKey) ?? [];
  const over =
    target.type === "column"
      ? destination.length
      : destination.findIndex((task) => task.id === target.taskId);
  const sameColumn = fromKey === toKey;
  if (
    sameColumn &&
    (target.type === "task" ? from === over : from === over - 1)
  )
    return null;

  const next = sameColumn
    ? arrayMove(destination, from, target.type === "column" ? over - 1 : over)
    : [...destination.slice(0, over), moved, ...destination.slice(over)];
  const index = next.findIndex((task) => task.id === taskId);

  const columns = new Map(groups);
  if (!sameColumn) {
    columns.set(
      fromKey,
      source.filter((task) => task.id !== taskId),
    );
  }
  columns.set(toKey, next);
  return {
    columns,
    move: {
      status: toKey,
      afterId: next[index - 1]?.id ?? null,
      beforeId: next[index + 1]?.id ?? null,
    },
  };
}

function findColumnOf(groups: TasksByColumn, taskId: number) {
  for (const [key, tasks] of groups) {
    if (tasks.some((task) => task.id === taskId)) return key;
  }
  return undefined;
}

/** What a drop does to a task locally, before the server answers. */
export const applyStatus = (task: Task, status: string): Task => ({
  ...task,
  status,
  isCompleted: status === BUILTIN_STATUS.done,
});
