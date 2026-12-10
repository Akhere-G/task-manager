import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { mockApi } from "../../../test/api";
import { makeTask, renderWithProviders } from "../../../test/render";
import type { Subtask } from "../types";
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
    mock.onGet("tasks/1").reply(200, makeTask({ id: 1, title: "Write report" }));
    mock.onGet("/projects").reply(200, { projects: [] });
    mock.onGet("/labels").reply(200, { labels: [] });
    mock.onDelete("/tasks/1").reply(200, {});
    mock.onPost("/tasks/1/restore").reply(200, {});
    renderWithProviders(<TaskPopups />, { route: "/?task=1" });

    await userEvent.click(
      await screen.findByRole("button", { name: "Delete task: Write report" }),
    );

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
