import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../../../test/api";
import { makeTask, renderWithProviders } from "../../../test/render";
import type { TaskFilters } from "../../tasks/taskParams";
import type { Task } from "../../tasks/types";
import type { ProjectColumn } from "../types";
import KanbanBoard from "./KanbanBoard";

const mock = mockApi();

const column = (id: number, name: string): ProjectColumn => ({
  id,
  projectId: 7,
  name,
  colour: "#64748b",
  position: id,
});

const columns = [
  column(1, "To Do"),
  column(2, "In Progress"),
  column(3, "Done"),
];

const filters: TaskFilters = {
  search: "",
  project: "7",
  label: "",
  priority: "",
  duration: "",
  isCompleted: "all",
  sortBy: "manual",
  order: "asc",
  currentDate: "",
};

const tasks = [
  makeTask({ id: 11, title: "Plan", projectId: 7, status: "To Do" }),
  makeTask({ id: 12, title: "Build", projectId: 7, status: "In Progress" }),
  makeTask({
    id: 13,
    title: "Ship",
    projectId: 7,
    status: "Done",
    isCompleted: true,
  }),
];

const PAGE_SIZE = 10;

/** Answers each column's request with its own page of `all`. */
function serveTasks(all: Task[]) {
  mock.onGet(/\/tasks/).reply((config) => {
    const params = new URL(config.url ?? "", "http://api").searchParams;
    const inColumn = all.filter((task) => task.status === params.get("status"));
    const page = Number(params.get("page"));
    return [
      200,
      {
        tasks: inColumn.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
        totalTasks: inColumn.length,
        totalMinutes: inColumn.length * 60,
        totalPages: Math.ceil(inColumn.length / PAGE_SIZE),
        currentPage: page,
      },
    ];
  });
}

const roadmap = {
  id: 7,
  name: "Roadmap",
  colour: "#2563eb",
  parentId: null,
  position: 0,
};

const board = (boardTasks: Task[] = tasks) => {
  mock.onGet("/projects/7/columns").reply(200, { columns });
  mock.onGet("/projects").reply(200, { projects: [roadmap] });
  mock.onGet("/labels").reply(200, { labels: [] });
  serveTasks(boardTasks);
  return renderWithProviders(
    <KanbanBoard projectId={7} filters={filters} search="" view="all" />,
    { route: "/?project=7" },
  );
};

afterEach(() => {
  vi.unstubAllGlobals();
});

const taskGets = () =>
  mock.history.get.filter((request) => request.url?.startsWith("/tasks"));

const region = (name: string) => screen.findByRole("region", { name });

describe("KanbanBoard", () => {
  it("shows each task of the project in its column", async () => {
    board();

    expect(
      await within(await region("To Do")).findByText("Plan"),
    ).toBeVisible();
    expect(
      await within(await region("In Progress")).findByText("Build"),
    ).toBeVisible();
    expect(await within(await region("Done")).findByText("Ship")).toBeVisible();
  });

  it("asks for ten tasks per column, not the whole board", async () => {
    board();

    await region("To Do");
    await waitFor(() => expect(taskGets()).toHaveLength(3));
    const taskRequests = taskGets().map(
      (request) => new URL(request.url ?? "", "http://api").searchParams,
    );
    taskRequests.forEach((params) => {
      expect(params.get("limit")).toBe("10");
      expect(params.get("project")).toBe("7");
    });
    expect(taskRequests.map((params) => params.get("status"))).toEqual(
      expect.arrayContaining(["To Do", "In Progress", "Done"]),
    );
  });

  it("totals a column and shows how many of its tasks are unloaded", async () => {
    board(
      Array.from({ length: 12 }, (_, index) =>
        makeTask({
          id: index + 1,
          title: `Card ${index + 1}`,
          projectId: 7,
        }),
      ),
    );

    const todo = await region("To Do");
    expect(await within(todo).findByText("12 tasks · 12h")).toBeVisible();
    expect(within(todo).getByText("Showing 10 of 12")).toBeVisible();
    expect(within(todo).getByText("Scroll for 2 more ↓")).toBeVisible();
    expect(within(todo).queryByText("Card 11")).not.toBeInTheDocument();
  });

  it("loads the next ten when a column is scrolled to its end", async () => {
    const reveals: (() => void)[] = [];
    class FakeObserver {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        reveals.push(() => callback([{ isIntersecting: true }]));
      }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    board(
      Array.from({ length: 12 }, (_, index) =>
        makeTask({
          id: index + 1,
          title: `Card ${index + 1}`,
          projectId: 7,
        }),
      ),
    );
    const todo = await region("To Do");
    await within(todo).findByText("Card 10");

    reveals.forEach((reveal) => reveal());

    expect(await within(todo).findByText("Card 12")).toBeVisible();
    expect(within(todo).getByText("Showing 12 of 12")).toBeVisible();
  });

  it.each(["To Do", "In Progress"])(
    "adds a task straight into %s",
    async (status) => {
      mock.onPost("/tasks").reply(201, {});
      board();

      const scope = await region(status);
      await userEvent.click(
        within(scope).getByRole("button", { name: "Add task" }),
      );
      await userEvent.type(
        within(scope).getByLabelText(`New task in ${status}`),
        "Write docs{Enter}",
      );

      await waitFor(() => expect(mock.history.post).toHaveLength(1));
      expect(JSON.parse(mock.history.post[0].data)).toMatchObject({
        title: "Write docs",
        projectId: 7,
        status,
      });
    },
  );

  const openSettings = async (name: string) => {
    const scope = await region(name);
    await userEvent.click(
      within(scope).getByRole("button", { name: `Settings for ${name}` }),
    );
    return within(scope);
  };

  it.each([
    { destination: undefined, sent: { moveToId: 1 } },
    { destination: "Move to Done", sent: { moveToId: 3 } },
    { destination: "Move to trash", sent: { trashTasks: true } },
  ])(
    "deleting a column sends $sent for its tasks",
    async ({ destination, sent }) => {
      mock.onDelete("/columns/2").reply(200, {});
      board();

      const settings = await openSettings("In Progress");
      await userEvent.click(
        settings.getByRole("button", { name: "Delete column" }),
      );
      const choice = screen.getByLabelText("Its tasks");
      expect(choice).toHaveDisplayValue("Move to To Do");
      if (destination) await userEvent.selectOptions(choice, destination);
      const [, confirm] = screen.getAllByRole("button", {
        name: "Delete column",
      });
      await userEvent.click(confirm);

      await waitFor(() => expect(mock.history.delete).toHaveLength(1));
      expect(JSON.parse(mock.history.delete[0].data)).toEqual(sent);
    },
  );

  it.each(["To Do", "Done"])(
    "offers only a colour in the settings of %s",
    async (name) => {
      board();

      const settings = await openSettings(name);

      expect(settings.getByLabelText("Colour")).toBeInTheDocument();
      expect(settings.queryByLabelText("Name")).not.toBeInTheDocument();
      expect(
        settings.queryByRole("button", { name: "Delete column" }),
      ).not.toBeInTheDocument();
    },
  );

  it("renames a column and reloads the tasks", async () => {
    mock.onPatch("/columns/2").reply(200, columns[1]);
    board();
    const settings = await openSettings("In Progress");
    await waitFor(() => expect(taskGets()).toHaveLength(3));

    const name = settings.getByLabelText("Name");
    await userEvent.clear(name);
    await userEvent.type(name, "Doing");
    await userEvent.tab();

    await waitFor(() => expect(taskGets().length).toBeGreaterThan(3));
    expect(JSON.parse(mock.history.patch[0].data)).toEqual({ name: "Doing" });
  });

  it("gives the inbox its three fixed columns", async () => {
    mock.onPost("/tasks").reply(201, {});
    mock.onGet("/labels").reply(200, { labels: [] });
    mock.onGet("/projects").reply(200, { projects: [] });
    serveTasks([makeTask({ id: 11, title: "Sort post", status: "Done" })]);
    renderWithProviders(
      <KanbanBoard
        projectId={null}
        filters={{ ...filters, project: "" }}
        search=""
        view="inbox"
      />,
      { route: "/?view=inbox" },
    );

    const done = await region("Done");
    expect(await within(done).findByText("Sort post")).toBeVisible();
    expect(screen.getAllByRole("region").map((r) => r.ariaLabel)).toEqual([
      "To Do",
      "In Progress",
      "Done",
    ]);
    expect(
      screen.queryByRole("button", {
        name: /^(Settings for|Drag column|Add column)/,
      }),
    ).not.toBeInTheDocument();
    taskGets().forEach((request) =>
      expect(request.url).toContain("view=inbox"),
    );

    const progress = await region("In Progress");
    await userEvent.click(
      within(progress).getByRole("button", { name: "Add task" }),
    );
    await userEvent.type(
      within(progress).getByLabelText("New task in In Progress"),
      "Reply{Enter}",
    );

    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(JSON.parse(mock.history.post[0].data)).toMatchObject({
      projectId: null,
      status: "In Progress",
    });
  });

  it("adds a column", async () => {
    mock.onPost("/projects/7/columns").reply(201, column(4, "Review"));
    board();

    await userEvent.type(
      await screen.findByLabelText("New column name"),
      "Review",
    );
    await userEvent.click(screen.getByRole("button", { name: "Add column" }));

    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ name: "Review" });
  });
});
