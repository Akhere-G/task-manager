import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { heldReply, mockApi } from "../../../test/api";
import { comesBefore, lowestCommonAncestor } from "../../../test/dom";
import { makeTask, renderWithProviders } from "../../../test/render";
import type { Subtask, Task } from "../types";
import TaskPopups from "./TaskPopups";

const mock = mockApi();

const subtask: Subtask = {
  id: 2,
  parentId: 1,
  position: 0,
  title: "Draft outline",
  description: null,
  priority: 4,
  isCompleted: false,
  completedAt: null,
};

function Search() {
  return <p data-testid="search">{useLocation().search}</p>;
}

function Location() {
  return <p data-testid="path">{useLocation().pathname}</p>;
}

const work = {
  id: 3,
  name: "Work",
  colour: "#2563eb",
  parentId: null,
  position: 0,
};

const urgent = { id: 5, name: "Urgent", colour: "#ef4444" };

function serveTask(overrides: Partial<Task>) {
  mock.onGet("tasks/1").reply(200, {
    ...makeTask({ id: 1, title: "Write report", ...overrides }),
    subtasks: [subtask],
  });
  mock.onGet("/projects").reply(200, { projects: [work] });
  mock.onGet("/labels").reply(200, { labels: [urgent] });
}

describe("task details", () => {
  it("opens the task named in the URL with its subtasks", async () => {
    mock.onGet("tasks/1").reply(200, {
      ...makeTask({ id: 1, title: "Write report", subtaskCount: 1 }),
      subtasks: [subtask],
    });
    mock.onGet("/projects").reply(200, { projects: [] });
    mock.onGet("/labels").reply(200, { labels: [] });

    renderWithProviders(
      <>
        <TaskPopups />
        <Search />
      </>,
      { route: "/?task=1" },
    );

    expect(await screen.findByText("Write report")).toBeInTheDocument();
    expect(
      await screen.findByRole("checkbox", { name: "Draft outline" }),
    ).toBeInTheDocument();
  });

  it("drops the task from the URL when it does not exist", async () => {
    mock.onGet("tasks/9").reply(404, { error: "Not found" });

    renderWithProviders(
      <>
        <TaskPopups />
        <Search />
      </>,
      { route: "/?task=9&sort_by=title" },
    );

    await screen.findByTestId("search");
    await expect
      .poll(() => screen.getByTestId("search").textContent)
      .toBe("?sort_by=title");
  });

  it("deletes the task from its details without asking and restores it from Undo", async () => {
    serveTask({});
    mock.onDelete("/tasks/1").reply(200, {});
    mock.onPost("/tasks/1/restore").reply(200, {});
    renderWithProviders(<TaskPopups />, { route: "/?task=1" });
    await screen.findAllByText("Write report");

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(mock.history.delete).toHaveLength(1), {
      timeout: 1000,
    });
    expect(await screen.findByText("Task deleted")).toBeVisible();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));

    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(mock.history.post[0].url).toBe("/tasks/1/restore");
  });
});

describe("task details dialog", () => {
  const upcoming = {
    startAt: "2099-03-02T09:00:00Z",
    endAt: "2099-03-02T10:30:00Z",
  };

  async function openDetails(overrides: Partial<Task> = {}) {
    serveTask({ ...upcoming, ...overrides });
    renderWithProviders(
      <>
        <TaskPopups />
        <Location />
      </>,
      { route: "/?task=1" },
    );
    const dialog = within(await screen.findByRole("dialog"));
    await dialog.findAllByText(overrides.title ?? "Write report");
    return dialog;
  }

  it("reads top to bottom as title, time and duration, project and labels, repeat, description, subtasks", async () => {
    const dialog = await openDetails({
      title: "Quarterly numbers",
      projectId: 3,
      labelIds: [5],
      isRepeating: true,
      repeatBy: "daily",
      description: "Collect the figures for the board pack",
      subtaskCount: 2,
      subtaskCompletedCount: 1,
    });
    await dialog.findByRole("checkbox", { name: "Draft outline" });

    const title = dialog.getAllByText("Quarterly numbers")[0];
    const range = dialog.getByText(/09:00 - 10:30/);
    const duration = dialog.getByText(/1h 30m/);
    const project = dialog.getByText("Work");
    const label = dialog.getByText("Urgent");
    const repeat = dialog.getByText(/Daily/);
    const description = dialog.getByText(
      "Collect the figures for the board pack",
    );
    const subtasks = dialog.getByRole("heading", { name: "Subtasks" });

    const inOrder = [
      title,
      range,
      duration,
      project,
      label,
      repeat,
      description,
      subtasks,
    ];
    inOrder.slice(1).forEach((element, index) => {
      expect(comesBefore(inOrder[index], element)).toBe(true);
    });
    expect(lowestCommonAncestor(range, duration)).not.toHaveTextContent(
      "Quarterly numbers",
    );
    expect(lowestCommonAncestor(project, label)).not.toHaveTextContent(
      "Collect the figures",
    );
    expect(dialog.getByRole("progressbar")).toBeInTheDocument();
    expect(dialog.getByRole("textbox", { name: "New subtask" })).toBeVisible();
  });

  it("names no field, showing the priority only as a flag", async () => {
    const dialog = await openDetails({ projectId: 3, priority: 1 });
    await dialog.findByText("Work");

    expect(dialog.queryByText(/^(Project|When|Priority)$/i)).toBeNull();
    expect(dialog.getByRole("img", { name: "Priority 1" })).toBeInTheDocument();
    expect(dialog.queryByText("P1")).toBeNull();
  });

  it("shows no priority for the default priority", async () => {
    const dialog = await openDetails({ priority: 4 });
    await dialog.findByText(/09:00 - 10:30/);

    expect(dialog.queryByRole("img", { name: /Priority/ })).toBeNull();
    expect(dialog.queryByText("P4")).toBeNull();
  });

  it("marks a task past its end as overdue", async () => {
    const dialog = await openDetails({
      startAt: "2020-03-02T09:00:00Z",
      endAt: "2020-03-02T10:30:00Z",
    });

    expect(dialog.getByRole("img", { name: "Overdue" })).toBeVisible();
  });

  it("does not mark an upcoming task as overdue", async () => {
    const dialog = await openDetails();
    await dialog.findByText(/09:00 - 10:30/);

    expect(dialog.queryByRole("img", { name: "Overdue" })).toBeNull();
  });

  it("ends in labelled actions", async () => {
    const dialog = await openDetails();

    for (const name of ["Delete", "Break down", "Edit", "Start focus"]) {
      expect(dialog.getByRole("button", { name })).toBeVisible();
    }
    expect(dialog.getByRole("button", { name: /^Snooze/ })).toBeVisible();
  });

  it.each([
    ["Start focus", "/pomodoro/1"],
    ["Break down", "/breakdown/1"],
  ])("goes to %s", async (name, path) => {
    const dialog = await openDetails();

    await userEvent.click(dialog.getByRole("button", { name }));

    expect(screen.getByTestId("path")).toHaveTextContent(path);
  });

  it("snoozes from the footer, locks the actions while saving and closes once saved", async () => {
    const snooze = heldReply();
    mock.onPost("/tasks/1/snooze").reply(snooze.reply);
    const dialog = await openDetails();

    await userEvent.click(dialog.getByRole("button", { name: /^Snooze/ }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Tomorrow" }));

    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(mock.history.post[0].url).toBe("/tasks/1/snooze");
    await waitFor(() =>
      expect(dialog.getByRole("button", { name: "Delete" })).toBeDisabled(),
    );
    expect(dialog.getByRole("button", { name: "Edit" })).toBeDisabled();
    expect(dialog.getByRole("button", { name: /^Snooze/ })).toBeDisabled();
    expect(
      dialog.getByRole("button", { name: "Mark task as completed" }),
    ).toBeDisabled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    snooze.release();

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("completes from the checkbox, keeping the dialog until the task is saved", async () => {
    const save = heldReply();
    mock.onPatch("/tasks/1").reply(save.reply);
    const dialog = await openDetails();

    await userEvent.click(
      dialog.getByRole("button", { name: "Mark task as completed" }),
    );

    await waitFor(() => expect(mock.history.patch).toHaveLength(1));
    expect(JSON.parse(mock.history.patch[0].data)).toMatchObject({
      isCompleted: true,
    });
    await waitFor(() =>
      expect(dialog.getByRole("button", { name: "Delete" })).toBeDisabled(),
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    save.release();

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("stays open when completing fails", async () => {
    mock.onPatch("/tasks/1").reply(500, { error: "boom" });
    const dialog = await openDetails();

    await userEvent.click(
      dialog.getByRole("button", { name: "Mark task as completed" }),
    );

    expect(await screen.findByText("Could not complete the task")).toBeVisible();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("edit task dialog", () => {
  async function openEditor() {
    serveTask({ title: "Write report", projectId: 3 });
    renderWithProviders(<TaskPopups />, { route: "/?task=1" });
    await screen.findAllByText("Write report");
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    return within(await screen.findByRole("dialog", { name: "Edit task" }));
  }

  it("opens from Edit with a plain title and Save changes", async () => {
    const dialog = await openEditor();

    expect(
      await dialog.findByRole("button", { name: "Save changes" }),
    ).toBeVisible();
    expect(dialog.getByRole("button", { name: /^cancel$/i })).toBeVisible();
    expect(dialog.getByLabelText("Title")).toHaveValue("Write report");
  });

  it("saves the changes and closes", async () => {
    mock.onPatch("/tasks/1").reply(200, {});
    const dialog = await openEditor();

    await userEvent.type(await dialog.findByLabelText("Title"), " v2");
    await userEvent.click(dialog.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(mock.history.patch).toHaveLength(1));
    expect(JSON.parse(mock.history.patch[0].data)).toMatchObject({
      title: "Write report v2",
    });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("closes on Cancel without saving", async () => {
    const dialog = await openEditor();

    await userEvent.click(await dialog.findByRole("button", { name: /^cancel$/i }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(mock.history.patch).toHaveLength(0);
  });
});
