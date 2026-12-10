import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../../test/api";
import { renderWithProviders } from "../../test/render";
import { AppSidebar } from "./AppSidebar";

const { logout, openPreferences, theme, toggleDarkMode, trackEvent } =
  vi.hoisted(() => ({
    logout: vi.fn(() => Promise.resolve()),
    openPreferences: vi.fn(),
    theme: { darkMode: false },
    toggleDarkMode: vi.fn(),
    trackEvent: vi.fn(),
  }));

vi.mock("../../context/AuthContext", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../context/AuthContext")>()),
  useAuthContext: () => ({ logout, user: null, isAuthenticated: true }),
}));

vi.mock("../../features/users/ThemeContext", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../features/users/ThemeContext")
  >()),
  useTheme: () => ({ darkMode: theme.darkMode, toggleDarkMode }),
}));

vi.mock("../../context/CookieConsentContext", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../context/CookieConsentContext")
  >()),
  useCookieConsent: () => ({
    hasChosen: true,
    openPreferences,
    preferences: { analytics: false, version: 1 },
    acceptAll: vi.fn(),
  }),
}));

vi.mock("../../services/analytics", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../services/analytics")>()),
  trackEvent,
}));

const mock = mockApi();

beforeEach(() => {
  theme.darkMode = false;
});

const projects = [
  { id: 1, name: "Work", colour: "#2563eb", parentId: null, position: 0 },
  { id: 2, name: "Reports", colour: "#16a34a", parentId: 1, position: 0 },
];

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="location">{`${pathname}${search}`}</p>;
}

function where() {
  const text = screen.getByTestId("location").textContent ?? "";
  const [pathname, query = ""] = text.split("?");
  return { pathname, params: Object.fromEntries(new URLSearchParams(query)) };
}

async function setup(route: string) {
  mock.onGet("/projects").reply(200, { projects });
  renderWithProviders(
    <>
      <AppSidebar />
      <Where />
    </>,
    { route },
  );
  const nav = screen.getAllByRole("navigation", { name: "Main" })[0];
  await within(nav).findByRole("button", { name: "Work" });
  return nav;
}

const openDrawer = () =>
  screen
    .queryAllByRole("dialog")
    .find((element) => !element.closest("[inert]")) ?? null;

const reachableCloseButtons = () =>
  screen
    .queryAllByRole("button", { name: "Close menu" })
    .filter((button) => !button.closest("[inert]"));

describe("AppSidebar navigation", () => {
  it("lists the actions, destinations and footer links in order", async () => {
    const nav = await setup("/");

    expect(
      [...nav.querySelectorAll("a, button")].map((item) =>
        item.textContent?.trim(),
      ),
    ).toEqual([
      "Add task",
      "All tasks",
      "Inbox",
      "All projects",
      "Work",
      "Reports",
      "Stats",
      "Trash",
      "Settings",
      "Dark mode",
      "Log out",
      "About",
      "Contact",
      "Privacy",
      "Terms",
    ]);
  });

  it("links each destination to its page", async () => {
    const nav = await setup("/");

    const destinations = {
      "Add task": "/addtask",
      "All tasks": "/",
      Stats: "/stats",
      Trash: "/trash",
      Settings: "/settings",
      About: "/about",
      Contact: "/contact",
      Privacy: "/privacy",
      Terms: "/terms",
    };
    for (const [name, href] of Object.entries(destinations)) {
      expect(within(nav).getByRole("link", { name })).toHaveAttribute(
        "href",
        href,
      );
    }
  });

  it.each([
    ["/", "All tasks", "Stats"],
    ["/stats", "Stats", "All tasks"],
    ["/trash", "Trash", "Settings"],
  ])(
    "on %s marks %s as the current page and not %s",
    async (route, current, other) => {
      const nav = await setup(route);

      expect(within(nav).getByRole("link", { name: current })).toHaveAttribute(
        "aria-current",
        "page",
      );
      expect(
        within(nav).getByRole("link", { name: other }),
      ).not.toHaveAttribute("aria-current");
    },
  );

  it.each(["/?view=inbox", "/?project=1"])(
    "does not mark all tasks as the current page on %s",
    async (route) => {
      const nav = await setup(route);

      expect(
        within(nav).getByRole("link", { name: "All tasks" }),
      ).not.toHaveAttribute("aria-current");
    },
  );

  it("keeps all tasks current when only other filters or the layout are set", async () => {
    const nav = await setup("/?layout=calendar&label=2");

    expect(
      within(nav).getByRole("link", { name: "All tasks" }),
    ).toHaveAttribute("aria-current", "page");
  });

  it.each([
    ["/", "true"],
    ["/stats", "false"],
  ])("on %s sets all projects pressed to %s", async (route, pressed) => {
    const nav = await setup(route);

    expect(
      within(nav).getByRole("button", { name: "All projects" }),
    ).toHaveAttribute("aria-pressed", pressed);
  });

  it("marks the selected project and the inbox", async () => {
    const nav = await setup("/?project=1");
    expect(within(nav).getByRole("button", { name: "Work" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("marks the inbox when it is the open view", async () => {
    const nav = await setup("/?view=inbox");
    expect(within(nav).getByRole("button", { name: "Inbox" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("opens a project from another page", async () => {
    const nav = await setup("/stats");

    await userEvent.click(within(nav).getByRole("button", { name: "Work" }));

    expect(where()).toEqual({ pathname: "/", params: { project: "1" } });
    expect(trackEvent).toHaveBeenCalledWith("tasks_filtered", {
      filter: "project",
    });
  });

  it("opens the inbox from another page", async () => {
    const nav = await setup("/stats");

    await userEvent.click(within(nav).getByRole("button", { name: "Inbox" }));

    expect(where()).toEqual({ pathname: "/", params: { view: "inbox" } });
    expect(trackEvent).toHaveBeenCalledWith("tasks_view_selected", {
      view: "inbox",
    });
  });

  it("opens all projects from another page", async () => {
    const nav = await setup("/trash");

    await userEvent.click(
      within(nav).getByRole("button", { name: "All projects" }),
    );

    expect(where()).toEqual({ pathname: "/", params: {} });
  });

  it("keeps the other filters when the inbox is chosen on the tasks page", async () => {
    const nav = await setup("/?label=2&layout=calendar&project=1");

    await userEvent.click(within(nav).getByRole("button", { name: "Inbox" }));

    expect(where().params).toEqual({
      label: "2",
      layout: "calendar",
      view: "inbox",
    });
  });

  it("keeps the other filters and leaves the inbox when a project is chosen on the tasks page", async () => {
    const nav = await setup("/?view=inbox&label=2");

    await userEvent.click(within(nav).getByRole("button", { name: "Reports" }));

    expect(where().params).toEqual({ label: "2", project: "2" });
  });

  it("keeps the other filters when all projects is chosen on the tasks page", async () => {
    const nav = await setup("/?project=1&priority=1");

    await userEvent.click(
      within(nav).getByRole("button", { name: "All projects" }),
    );

    expect(where().params).toEqual({ priority: "1" });
  });
});

describe("AppSidebar account controls", () => {
  it("logs out", async () => {
    const nav = await setup("/");

    await userEvent.click(within(nav).getByRole("button", { name: "Log out" }));

    expect(logout).toHaveBeenCalledOnce();
  });

  it("toggles dark mode", async () => {
    const nav = await setup("/");

    await userEvent.click(
      within(nav).getByRole("button", { name: "Dark mode" }),
    );

    expect(toggleDarkMode).toHaveBeenCalledOnce();
  });

  it.each([false, true])(
    "exposes dark mode %s as the pressed state of its button",
    async (darkMode) => {
      theme.darkMode = darkMode;
      const nav = await setup("/");

      expect(
        within(nav).getByRole("button", { name: "Dark mode" }),
      ).toHaveAttribute("aria-pressed", String(darkMode));
    },
  );

  it("opens the cookie settings", async () => {
    await setup("/");

    await userEvent.click(
      screen.getByRole("button", { name: "Cookie settings" }),
    );

    expect(openPreferences).toHaveBeenCalledOnce();
  });
});

describe("AppSidebar drawer", () => {
  it("keeps the drawer out of reach until the menu is opened", async () => {
    await setup("/");

    expect(openDrawer()).toBeNull();
    expect(reachableCloseButtons()).toHaveLength(0);
    expect(
      screen.getByRole("button", { name: "Open menu" }),
    ).toBeInTheDocument();
  });

  it("opens with the same destinations and closes from the close button", async () => {
    await setup("/");

    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));

    const drawer = openDrawer();
    expect(drawer).not.toBeNull();
    const inDrawer = within(drawer as HTMLElement);
    expect(inDrawer.getByRole("link", { name: "Settings" })).toBeVisible();
    expect(inDrawer.getByRole("button", { name: "Log out" })).toBeVisible();

    await userEvent.click(inDrawer.getByRole("button", { name: "Close menu" }));

    expect(openDrawer()).toBeNull();
    expect(reachableCloseButtons()).toHaveLength(0);
  });

  it("closes on Escape", async () => {
    await setup("/");
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));

    await userEvent.keyboard("{Escape}");

    expect(openDrawer()).toBeNull();
  });

  it("closes when a link is followed", async () => {
    await setup("/");
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));

    await userEvent.click(
      within(openDrawer() as HTMLElement).getByRole("link", {
        name: "Settings",
      }),
    );

    expect(where().pathname).toBe("/settings");
    expect(openDrawer()).toBeNull();
  });

  it("closes when a project is chosen", async () => {
    await setup("/stats");
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));

    await userEvent.click(
      await within(openDrawer() as HTMLElement).findByRole("button", {
        name: "Work",
      }),
    );

    expect(where()).toEqual({ pathname: "/", params: { project: "1" } });
    expect(openDrawer()).toBeNull();
  });

  it("closes when the window widens to the desktop layout", async () => {
    const desktop = Object.assign(new EventTarget(), {
      matches: false,
      media: "",
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
    });
    const matchMedia = vi.spyOn(window, "matchMedia").mockReturnValue(desktop);
    await setup("/");
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));

    act(() => {
      desktop.dispatchEvent(
        Object.assign(new Event("change"), { matches: true }),
      );
    });

    expect(openDrawer()).toBeNull();
    expect(screen.getByTestId("location").closest("[inert]")).toBeNull();
    matchMedia.mockRestore();
  });

  it("makes the app behind it inert while open and restores it on close", async () => {
    await setup("/");
    const content = screen.getByTestId("location");
    const toasts = document.querySelector("[data-toast-region]");
    expect(content.closest("[inert]")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));

    expect(content.closest("[inert]")).not.toBeNull();
    expect(openDrawer()).not.toBeNull();
    expect(toasts?.closest("[inert]")).toBeNull();

    await userEvent.keyboard("{Escape}");

    expect(content.closest("[inert]")).toBeNull();
  });
});
