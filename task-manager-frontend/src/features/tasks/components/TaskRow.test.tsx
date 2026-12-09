import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { useTaskContext } from "../../../context/TaskContext";
import { mockApi } from "../../../test/api";
import { makeGhost, makeTask, renderWithProviders } from "../../../test/render";
import type { Task } from "../types";
import TaskRow from "./TaskRow";

const mock = mockApi();

function Pathname() {
  return <p data-testid="pathname">{useLocation().pathname}</p>;
}

function PopupState() {
  const { popupMode, selectedTask } = useTaskContext();
  return (
    <p data-testid="popup">
      {popupMode}:{selectedTask?.title ?? "none"}:{String(selectedTask?.id)}
    </p>
  );
}

function renderRow(task: Task) {
  return renderWithProviders(
    <>
      <TaskRow task={task} />
      <PopupState />
      <Pathname />
    </>,
  );
}

describe("TaskRow", () => {
  it("opens edit for the task", async () => {
    renderRow(makeTask({ id: 4, title: "Plan trip" }));

    await userEvent.click(
      screen.getByRole("button", { name: "Edit task: Plan trip" }),
    );

    expect(screen.getByTestId("popup")).toHaveTextContent("Edit:Plan trip");
  });

  it("starts and breaks down the task", async () => {
    renderRow(makeTask({ id: 4, title: "Plan trip" }));

    await userEvent.click(
      screen.getByRole("button", { name: "Start task: Plan trip" }),
    );
    expect(screen.getByTestId("pathname")).toHaveTextContent("/pomodoro/4");

    await userEvent.click(
      screen.getByRole("button", { name: "Break down task: Plan trip" }),
    );
    expect(screen.getByTestId("pathname")).toHaveTextContent("/breakdown/4");
  });

  it("deletes the task without asking and restores it from Undo", async () => {
    mock.onDelete("/tasks/4").reply(200, {});
    mock.onPost("/tasks/4/restore").reply(200, {});
    renderRow(makeTask({ id: 4, title: "Plan trip" }));

    await userEvent.click(
      screen.getByRole("button", { name: "Delete task: Plan trip" }),
    );

    await waitFor(() => expect(mock.history.delete).toHaveLength(1), {
      timeout: 1000,
    });
    expect(mock.history.delete[0].url).toBe("/tasks/4");
    expect(await screen.findByText("Task deleted")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("popup")).toHaveTextContent("Closed:none");
    expect(mock.history.post).toHaveLength(0);

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));

    await waitFor(() =>
      expect(mock.history.post.map((request) => request.url)).toEqual([
        "/tasks/4/restore",
      ]),
    );
  });

  it("deletes and restores a repeating occurrence through its series", async () => {
    mock.onDelete("/tasks/5").reply(200, {});
    mock.onPost("/tasks/5/restore").reply(200, {});
    renderRow(makeGhost(5, "20260303", { title: "Water plants" }));

    await userEvent.click(
      screen.getByRole("button", { name: "Delete task: Water plants" }),
    );
    await waitFor(() => expect(mock.history.delete).toHaveLength(1), {
      timeout: 1000,
    });
    expect(mock.history.delete[0].url).toBe("/tasks/5");
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));

    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(mock.history.post[0].url).toBe("/tasks/5/restore");
  });

  it("edits a repeating occurrence through its series", async () => {
    renderRow(makeGhost(5, "20260303", { title: "Water plants" }));

    await userEvent.click(
      screen.getByRole("button", { name: "Edit task: Water plants" }),
    );

    expect(screen.getByTestId("popup")).toHaveTextContent(
      "Edit:Water plants:5",
    );
  });

  it("does not open the overview from the complete button", async () => {
    renderRow(makeTask({ title: "Plan trip" }));

    await userEvent.click(
      screen.getByRole("button", { name: "Mark task as completed" }),
    );

    expect(screen.getByTestId("popup")).toHaveTextContent("Closed:none");
  });

  it("offers no start, break down or snooze for a finished task", () => {
    renderRow(makeTask({ title: "Plan trip", isCompleted: true }));

    expect(
      screen.queryByRole("button", { name: "Start task: Plan trip" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Snooze task: Plan trip" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Mark task as pending" }),
    ).toBeInTheDocument();
  });

  it("shows the duration and the date range of the task", () => {
    renderRow(
      makeTask({
        startAt: "2099-03-02T09:00:00Z",
        endAt: "2099-03-02T10:30:00Z",
      }),
    );

    expect(screen.getByText("1h 30m")).toBeInTheDocument();
    expect(screen.getByText(/09:00.+10:30/)).toBeInTheDocument();
  });

  it("shows the project, subtask count and description under the title", async () => {
    mock.onGet("/projects").reply(200, {
      projects: [
        { id: 2, name: "Holidays", colour: "#2563eb", parentId: null, position: 0 },
      ],
    });
    renderRow(
      makeTask({
        projectId: 2,
        description: "Book the venue",
        subtaskCount: 3,
        subtaskCompletedCount: 1,
      }),
    );

    expect(await screen.findByText("Holidays")).toBeInTheDocument();
    expect(screen.getByText(/Book the venue/)).toBeInTheDocument();
    expect(screen.getByText("1/3")).toBeInTheDocument();
  });

  it.each([1, 2, 3])("flags a P%i task by its priority", (priority) => {
    renderRow(makeTask({ priority: priority as 1 | 2 | 3 }));

    expect(
      screen.getByRole("img", { name: `Priority ${priority}` }),
    ).toBeInTheDocument();
  });

  it("shows nothing for a P4 task", () => {
    renderRow(makeTask({ priority: 4 }));

    expect(screen.queryByRole("img", { name: /Priority/ })).toBeNull();
    expect(screen.queryByText("P4")).toBeNull();
  });

  describe("overdue marker", () => {
    const overdueCue = () =>
      screen.queryByRole("img", { name: "Overdue" }) ??
      screen.queryByText("Overdue");

    it("marks an unfinished task that ended in the past", () => {
      renderRow(makeTask({ endAt: "2020-01-01T10:00:00Z" }));

      expect(overdueCue()).toBeInTheDocument();
    });

    it.each([
      ["a task that has not ended", { endAt: "2099-01-01T10:00:00Z" }],
      [
        "a finished task",
        { endAt: "2020-01-01T10:00:00Z", isCompleted: true },
      ],
    ])("does not mark %s", (_, overrides) => {
      renderRow(makeTask(overrides));

      expect(overdueCue()).toBeNull();
    });
  });
});
