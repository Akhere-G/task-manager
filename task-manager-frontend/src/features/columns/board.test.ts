import { describe, expect, it } from "vitest";
import { makeTask } from "../../test/render";
import type { Task } from "../tasks/types";
import {
  applyStatus,
  dropTask,
  type ColumnKey,
  type TasksByColumn,
} from "./board";

const statuses = ["To Do", "Review"];
const tasks = [
  makeTask({ id: 1, status: "To Do" }),
  makeTask({ id: 2, status: "To Do" }),
  makeTask({ id: 3, status: "Review" }),
];

const ids = (list: { id: number }[] | undefined) => list?.map((t) => t.id);

const groupByStatus = (boardTasks: Task[]): TasksByColumn =>
  new Map<ColumnKey, Task[]>(
    statuses.map((status) => [
      status,
      boardTasks.filter((task) => task.status === status),
    ]),
  );

describe("dropTask", () => {
  const groups = groupByStatus(tasks);
  const onTask = (taskId: number) => ({ type: "task", taskId }) as const;
  const onColumn = (status: string) => ({ type: "column", status }) as const;

  it("moves a task before a task of another column", () => {
    const result = dropTask(groups, 1, onTask(3));

    expect(ids(result?.columns.get("To Do"))).toEqual([2]);
    expect(ids(result?.columns.get("Review"))).toEqual([1, 3]);
    expect(result?.move).toEqual({
      status: "Review",
      afterId: null,
      beforeId: 3,
    });
  });

  it("appends to a column when dropped on the column itself", () => {
    const result = dropTask(groups, 1, onColumn("Review"));

    expect(ids(result?.columns.get("Review"))).toEqual([3, 1]);
    expect(result?.move).toEqual({
      status: "Review",
      afterId: 3,
      beforeId: null,
    });
  });

  it("reorders inside a column", () => {
    const result = dropTask(groups, 1, onTask(2));

    expect(ids(result?.columns.get("To Do"))).toEqual([2, 1]);
    expect(result?.move).toEqual({
      status: "To Do",
      afterId: 2,
      beforeId: null,
    });
  });

  it("drops into an empty column with no neighbours", () => {
    const board = groupByStatus([tasks[0]]);

    expect(dropTask(board, 1, onColumn("Review"))?.move).toEqual({
      status: "Review",
      afterId: null,
      beforeId: null,
    });
  });

  it("does nothing when a task is dropped on itself or its own column's end", () => {
    expect(dropTask(groups, 1, onTask(1))).toBeNull();
    expect(dropTask(groups, 2, onColumn("To Do"))).toBeNull();
  });
});

describe("applyStatus", () => {
  const task = makeTask({ id: 1 });

  it("completes a task only when it becomes Done", () => {
    expect(applyStatus(task, "Done")).toMatchObject({
      status: "Done",
      isCompleted: true,
    });
    expect(applyStatus({ ...task, isCompleted: true }, "Review")).toMatchObject(
      { status: "Review", isCompleted: false },
    );
  });
});
