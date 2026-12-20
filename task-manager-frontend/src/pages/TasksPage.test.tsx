import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { mockApi } from "../test/api";
import { renderWithProviders } from "../test/render";
import TasksPage from "./TasksPage";

const mock = mockApi();

vi.setConfig({ testTimeout: 15_000 });

const work = {
  id: 3,
  name: "Work",
  colour: "#2563eb",
  parentId: null,
  position: 0,
};

const emptyPage = {
  tasks: [],
  totalTasks: 0,
  totalMinutes: 0,
  totalPages: 1,
  currentPage: 1,
};

function serve({
  total = 117,
  brief = "",
  failTotal = false,
}: { total?: number; brief?: string; failTotal?: boolean } = {}) {
  let isFailing = failTotal;
  mock.onGet(/\/tasks/).reply((config) => {
    const params = new URL(config.url ?? "", "http://api").searchParams;
    if (params.get("limit") !== "1") return [200, emptyPage];
    if (isFailing) {
      isFailing = false;
      return [500, { error: "Database is busy" }];
    }
    return [200, { ...emptyPage, totalTasks: total }];
  });
  mock.onGet("/projects").reply(200, { projects: [work] });
  mock.onGet("/labels").reply(200, { labels: [] });
  mock.onGet("/ai/daily-brief").reply(200, { brief });
}

function Location() {
  const { pathname, search } = useLocation();
  return <p data-testid="location">{`${pathname}${search}`}</p>;
}

const renderPage = (route = "/") =>
  renderWithProviders(
    <>
      <TasksPage />
      <Location />
    </>,
    { route },
  );

const location = () => screen.getByTestId("location").textContent ?? "";

describe("tasks toolbar", () => {
  it.each([
    ["/", "All tasks"],
    ["/?view=inbox", "Inbox"],
    ["/?project=3", "Work"],
  ])("titles %s as %s with the one page heading", async (route, title) => {
    serve();

    renderPage(route);

    expect(
      await screen.findByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("counts the tasks beside the title and has no subtitle", async () => {
    serve({ total: 117 });

    renderPage();

    expect(await screen.findByText("117")).toBeVisible();
    expect(
      screen.queryByText("Manage your daily goals."),
    ).not.toBeInTheDocument();
  });

  it("opens and closes the filters below the toolbar", async () => {
    serve();
    renderPage();
    const toggle = await screen.findByRole("button", { name: "Show filters" });

    await userEvent.click(toggle);
    expect(screen.getByRole("region", { name: "Task filters" })).toBeVisible();

    await userEvent.click(toggle);
    expect(
      screen.queryByRole("region", { name: "Task filters" }),
    ).not.toBeInTheDocument();
  });

  it("switches the layout through the view switch", async () => {
    serve();
    renderPage();

    await userEvent.click(
      await screen.findByRole("button", { name: "Matrix" }),
    );

    expect(location()).toContain("layout=matrix");
    expect(screen.getByRole("button", { name: "Matrix" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "List" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("offers the board inside a project and the inbox", async () => {
    serve();
    const { unmount } = renderPage("/");
    await screen.findByRole("button", { name: "List" });
    expect(
      screen.queryByRole("button", { name: "Board" }),
    ).not.toBeInTheDocument();
    unmount();

    const everything = renderPage("/?layout=kanban");
    expect(
      await screen.findByText("Select a project to see its board."),
    ).toBeVisible();
    everything.unmount();

    for (const route of ["/?project=3", "/?view=inbox"]) {
      const page = renderPage(route);
      expect(
        await screen.findByRole("button", { name: "Board" }),
      ).toBeVisible();
      page.unmount();
    }
  });

  it("offers the daily brief beside the view switch", async () => {
    serve({ brief: "Plan the week." });

    renderPage();

    expect(
      await screen.findByRole("button", { name: "Open daily brief" }),
    ).toBeVisible();
  });
});

describe("tasks page states", () => {
  it("invites adding a first task when there is nothing and no filter", async () => {
    serve({ total: 0 });
    renderPage();

    await userEvent.click(
      await screen.findByRole("button", { name: "Add task" }),
    );

    expect(location()).toBe("/addtask");
  });

  it("treats a project with no tasks and no filter as empty, not filtered", async () => {
    serve({ total: 0 });
    renderPage("/?project=3");

    expect(
      await screen.findByText("This project has no tasks yet."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Add task" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Clear filters" }),
    ).not.toBeInTheDocument();
  });

  it.each(["/?project=3&priority=1", "/?project=3&q=report"])(
    "still offers to clear the filters inside a project (%s)",
    async (route) => {
      serve({ total: 0 });
      renderPage(route);

      expect(
        await screen.findByRole("button", { name: "Clear filters" }),
      ).toBeVisible();
    },
  );

  it("offers to clear the filters that hide every task", async () => {
    serve({ total: 0 });
    renderPage("/?priority=1");

    await userEvent.click(
      await screen.findByRole("button", { name: "Clear filters" }),
    );

    await waitFor(() => expect(location()).not.toContain("priority"));
  });

  it("retries loading the tasks from the error state without reloading the page", async () => {
    serve({ total: 5, failTotal: true });
    renderPage();

    await userEvent.click(
      await screen.findByRole("button", { name: "Try again" }),
    );

    await waitFor(() =>
      expect(
        screen.queryByText("Something went wrong"),
      ).not.toBeInTheDocument(),
    );
    expect(await screen.findByText("5")).toBeVisible();
  });
});
