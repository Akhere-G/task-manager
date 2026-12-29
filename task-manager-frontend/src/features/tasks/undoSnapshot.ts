import { taskService } from "./api";
import type { Task } from "./types";

export type UndoableChange = "snooze" | "priority";

export type TaskSnapshot = { id: number; fields: Partial<Task> };

const previousFields = (change: UndoableChange, task: Task): Partial<Task> =>
  change === "snooze"
    ? {
        startAt: task.startAt,
        endAt: task.endAt,
        repeatDays: task.repeatDays,
      }
    : { priority: task.priority };

export const snapshotTasks = (
  change: UndoableChange,
  tasks: Task[],
): TaskSnapshot[] =>
  tasks.map((task) => ({ id: task.id, fields: previousFields(change, task) }));

export const restoreTasks = (snapshots: TaskSnapshot[]) =>
  Promise.all(
    snapshots.map(({ id, fields }) => taskService.update(id, fields)),
  );
