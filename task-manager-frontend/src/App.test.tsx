import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Suspense } from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { renderWithProviders } from "./test/render";
import { mockApi } from "./test/api";

vi.mock("./features/notifications/components/NotificationsPrompt", () => ({
  default: () => null,
}));

// The real tasks page pulls in the calendar and charts, which makes these routing tests depend
// on machine speed. The stand-in still fetches tasks through the real service and auth client.
vi.mock("./pages/TasksPage", async () => {
  const { useQuery } = await import("@tanstack/react-query");
  const { taskService } = await import("./features/tasks/api");
  return {
    default: function TasksPage() {
      useQuery({ queryKey: ["tasks"], queryFn: () => taskService.getAll() });
      return <h1>Your tasks</h1>;
    },
  };
});

const user = {
  id: 1,
  firstName: "Test",
  lastName: "User",
  email: "user@example.com",
  isDemo: false,
};

const TASKS = /^\/tasks(\?.*)?$/;
const taskRequests = () =>
  mock.history.get.filter((r) => r.url?.startsWith("/tasks"));

const mock = mockApi();

// App loads its pages lazily. Importing them once up front keeps the tests below about routing
// rather than about how quickly a cold module graph loads on a busy machine.
beforeAll(async () => {
  await Promise.all([
    import("./pages/Register"),
    import("./pages/Login"),
    import("./pages/About"),
    import("./pages/Pomodoro"),
    import("./pages/Settings"),
    import("./pages/Stats"),
    import("./pages/TasksPage"),
    import("./pages/AddTask"),
  ]);
}, 120_000);

beforeEach(() => {
  mock
    .onGet(TASKS)
    .reply(200, { tasks: [], totalTasks: 0, totalPages: 1, currentPage: 1 });
  mock.onGet("/ai/daily-brief").reply(200, { brief: "" });
  mock.onGet("/stats/dashboard").reply(200, {});
  mock.onGet("/projects").reply(200, { projects: [] });
});

function renderApp(path: string) {
  return renderWithProviders(
    <Suspense fallback={<p>loading…</p>}>
      <App />
    </Suspense>,
    { route: path, withAuth: true },
  );
}

describe("retired pages", () => {
  it.each([
    ["/calendar", "view=month"],
    ["/inbox", "view=inbox"],
  ])("%s redirects to the matching view of the tasks page", async (path) => {
    mock.onGet("/auth/me").reply(200, { user });

    renderApp(path);

    expect(
      await screen.findByRole("heading", { name: "Your tasks" }),
    ).toBeInTheDocument();
  });
});

describe("route protection", () => {
  it.each(["/", "/stats", "/addtask", "/pomodoro/1", "/settings"])(
    "sends a signed-out visitor from %s to the login page",
    async (path) => {
      mock.onGet("/auth/me").reply(401);

      renderApp(path);

      expect(
        await screen.findByRole("heading", { name: "Log in" }),
      ).toBeInTheDocument();
      expect(taskRequests()).toHaveLength(0);
    },
  );

  it("sends a signed-in user away from the login page", async () => {
    mock.onGet("/auth/me").reply(200, { user });

    renderApp("/login");

    expect(
      await screen.findByRole("heading", { name: "Your tasks" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Log in" }),
    ).not.toBeInTheDocument();
  });

  it("lets anyone read the public pages", async () => {
    mock.onGet("/auth/me").reply(401);

    renderApp("/about");

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Plan your tasks around the time you have",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Log in" }),
    ).not.toBeInTheDocument();
  });

  it("shows a not-found page with a way back to the tasks", async () => {
    mock.onGet("/auth/me").reply(401);

    renderApp("/no/such/page");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeInTheDocument();
    expect(screen.getByText("That address doesn't exist.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to tasks" })).toHaveAttribute(
      "href",
      "/",
    );
  });
});

describe("navigation", () => {
  it("gives a signed-in user the sidebar instead of the top navigation", async () => {
    mock.onGet("/auth/me").reply(200, { user });

    renderApp("/");

    const sidebar = (
      await screen.findAllByRole("navigation", { name: "Main" })
    )[0];
    expect(
      within(sidebar).getByRole("link", { name: "Add task" }),
    ).toBeInTheDocument();
    expect(
      within(sidebar).getByRole("button", { name: "Log out" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Open menu" }),
    ).toBeInTheDocument();
    for (const name of ["Create account", "Log in", "Try demo", "Tasks"]) {
      expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
    }
    expect(
      screen.queryByRole("button", { name: "Account Menu" }),
    ).not.toBeInTheDocument();
  });

  it("keeps the sidebar on the pages of a signed-in user", async () => {
    mock.onGet("/auth/me").reply(200, { user });

    renderApp("/about");

    const sidebar = (
      await screen.findAllByRole("navigation", { name: "Main" })
    )[0];
    expect(
      within(sidebar).getByRole("link", { name: "About" }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("gives a signed-out visitor the header with the account links", async () => {
    mock.onGet("/auth/me").reply(401);

    renderApp("/about");

    const header = await screen.findByRole("banner");
    for (const name of [
      "About",
      "Contact",
      "Create account",
      "Log in",
      "Try demo",
    ]) {
      expect(within(header).getByRole("link", { name })).toBeInTheDocument();
    }
    for (const name of ["Register", "Login"]) {
      expect(
        within(header).queryByRole("link", { name }),
      ).not.toBeInTheDocument();
    }
    expect(
      screen.queryByRole("navigation", { name: "Main" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Open menu" }),
    ).not.toBeInTheDocument();
  });
});

describe("signing in", () => {
  async function submitLogin(email: string, password: string) {
    await userEvent.type(await screen.findByLabelText("Email"), email);
    await userEvent.type(screen.getByLabelText("Password"), password);
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
  }

  it("takes the user to their tasks after a successful login", async () => {
    mock.onGet("/auth/me").reply(401);
    mock.onPost("/auth/login").reply(200, { user, message: "ok" });

    renderApp("/login");
    await submitLogin("user@example.com", "Sturdy-pass9");

    expect(
      await screen.findByRole("heading", { name: "Your tasks" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(taskRequests().length).toBeGreaterThan(0));
    const loginRequest = mock.history.post.find(
      (request) => request.url === "/auth/login",
    );
    expect(JSON.parse(loginRequest?.data)).toEqual({
      email: "user@example.com",
      password: "Sturdy-pass9",
    });
    expect(
      screen.queryByRole("heading", { name: "Log in" }),
    ).not.toBeInTheDocument();
  });

  it("asks for the missing fields when an untouched form is submitted", async () => {
    mock.onGet("/auth/me").reply(401);

    renderApp("/login");
    await userEvent.click(
      await screen.findByRole("button", { name: "Log in" }),
    );

    expect(await screen.findByText("Email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
    expect(
      mock.history.post.some((request) => request.url === "/auth/login"),
    ).toBe(false);
  });

  it("shows the server's message for wrong credentials and stays on the page", async () => {
    mock.onGet("/auth/me").reply(401);
    mock
      .onPost("/auth/login")
      .reply(400, { errors: { general: "Invalid credentials." } });

    renderApp("/login");
    await submitLogin("user@example.com", "wrong-pass1");

    expect(await screen.findByText("Invalid credentials.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Log in" })).toBeInTheDocument();
  });

  it("shows a friendly message when the server is unavailable", async () => {
    mock.onGet("/auth/me").reply(401);
    mock.onPost("/auth/login").reply(500);

    renderApp("/login");
    await submitLogin("user@example.com", "Sturdy-pass9");

    expect(
      await screen.findByText("Something went wrong. Please try again."),
    ).toBeInTheDocument();
  });
});

describe("a session that expires while using the app", () => {
  it("returns the user to the login page when the refresh token is also rejected", async () => {
    mock.onGet("/auth/me").reply(200, { user });
    mock.onGet(TASKS).reply(401);
    mock.onPost("/auth/refresh").reply(401);

    renderApp("/");

    expect(
      await screen.findByRole("heading", { name: "Log in" }),
    ).toBeInTheDocument();
  });
});
