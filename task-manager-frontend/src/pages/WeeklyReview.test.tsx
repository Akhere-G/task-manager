import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { format } from "date-fns";
import { describe, expect, it } from "vitest";
import type { ReviewSectionName } from "../features/review/api";
import type { Task } from "../features/tasks/types";
import { heldReply, mockApi } from "../test/api";
import { makeTask, renderWithProviders } from "../test/render";
import WeeklyReview from "./WeeklyReview";

const mock = mockApi();

const done = makeTask({ id: 1, title: "Shipped", isCompleted: true });
const late = makeTask({ id: 2, title: "Late report" });
const lateWeekly = makeTask({
  id: 3,
  title: "Late weekly",
  isRepeating: true,
  repeatBy: "weekly",
  repeatDays: [0],
});
const next = makeTask({
  id: 4,
  title: "Plan offsite",
  startAt: "2026-03-11T09:00:00Z",
  endAt: "2026-03-11T10:30:00Z",
});
const old = makeTask({ id: 5, title: "Old idea", startAt: null, endAt: null });
const older = makeTask({
  id: 6,
  title: "Older idea",
  startAt: null,
  endAt: null,
});

type Sections = Record<ReviewSectionName, { tasks: Task[]; total: number }>;

const review: Sections = {
  completed: { tasks: [done], total: 1 },
  slipped: { tasks: [late, lateWeekly], total: 2 },
  upcoming: { tasks: [next], total: 1 },
  stale: { tasks: [old, older], total: 60 },
};

const nothing: Sections = {
  completed: { tasks: [], total: 0 },
  slipped: { tasks: [], total: 0 },
  upcoming: { tasks: [], total: 0 },
  stale: { tasks: [], total: 0 },
};

async function setup(sections: Sections = review) {
  mock.onGet("/projects").reply(200, { projects: [] });
  mock.onGet("/labels").reply(200, { labels: [] });
  mock
    .onGet("/review/weekly/upcoming-days")
    .reply(200, [{ date: "2026-03-11", count: 1, totalMinutes: 90 }]);
  for (const [name, { tasks, total }] of Object.entries(sections)) {
    mock.onGet(`/review/weekly/${name}`).reply(200, {
      tasks,
      totalTasks: total,
      totalMinutes: 0,
      totalPages: total > tasks.length ? 2 : 1,
      currentPage: 1,
    });
  }
  renderWithProviders(<WeeklyReview />);
  await screen.findByText(
    sections.slipped.total ? "Late report" : "Nothing slipped",
  );
}

const section = (name: string) => within(screen.getByRole("region", { name }));

const dialog = () => within(screen.getByRole("dialog"));

const posted = (url: string) =>
  mock.history.post
    .filter((request) => request.url === url)
    .map(({ data }) => JSON.parse(data));

describe("Weekly review page", () => {
  it("lists each section a page at a time, with upcoming tasks by day", async () => {
    await setup();

    for (const [name, title] of [
      ["Completed in the last 7 days", "Shipped"],
      ["Slipped", "Late report"],
      ["Next 7 days", "Plan offsite"],
      ["Stale in the Inbox", "Old idea"],
    ]) {
      expect(section(name).getByText(title)).toBeInTheDocument();
    }
    expect(
      screen.getByRole("region", { name: "Wednesday 11 March" }),
    ).toHaveTextContent("1 task · 1h 30m");
    expect(
      section("Stale in the Inbox").getByText(
        "Showing 2 of 60 in Stale in the Inbox",
      ),
    ).toBeInTheDocument();
    expect(
      mock.history.get.find(({ url }) => url === "/review/weekly/stale"),
    ).toMatchObject({ params: { zone: expect.any(String), page: 1 } });
  });

  it("says so in one line when a section has nothing, with no actions", async () => {
    await setup(nothing);

    for (const line of [
      "Nothing completed",
      "Nothing slipped",
      "Nothing coming up",
      "Nothing stale",
    ]) {
      expect(screen.getByText(line)).toBeInTheDocument();
    }
    for (const action of ["Reschedule", "Schedule", "Delete all"]) {
      expect(screen.queryByRole("button", { name: action })).toBeNull();
    }
  });

  it("reschedules the chosen slipped tasks and undoes it", async () => {
    const held = heldReply(200, { updated: 1, matched: 1 });
    mock.onPost("/tasks/bulk-snooze").reply(held.reply);
    mock.onPatch(/\/tasks\/\d/).reply(200, {});
    await setup();

    await userEvent.click(screen.getByRole("button", { name: "Reschedule" }));
    await userEvent.click(
      dialog().getByRole("checkbox", { name: "Include Late weekly" }),
    );
    await userEvent.click(dialog().getByRole("button", { name: "Next week" }));
    const confirm = dialog().getByRole("button", { name: "Reschedule" });
    await userEvent.click(confirm);
    expect(confirm).toBeDisabled();
    held.release();
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));

    expect(posted("/tasks/bulk-snooze")).toEqual([
      expect.objectContaining({ ids: [2], preset: "next_week" }),
    ]);
    await waitFor(() => expect(mock.history.patch).toHaveLength(1));
    expect(mock.history.patch[0].url).toBe("/tasks/2");
  });

  it("schedules stale tasks for today and undoes it back to undated", async () => {
    mock.onPost("/tasks/bulk-schedule").reply(200, { updated: 2, matched: 2 });
    mock.onPatch(/\/tasks\/\d/).reply(200, {});
    await setup();

    await userEvent.click(screen.getByRole("button", { name: "Schedule" }));
    await userEvent.click(dialog().getByRole("button", { name: "Today" }));
    await userEvent.click(
      dialog().getByRole("button", { name: "Schedule 2 tasks" }),
    );
    expect(await screen.findByText("Tasks scheduled")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));

    expect(posted("/tasks/bulk-schedule")).toEqual([
      expect.objectContaining({
        ids: [5, 6],
        preset: "date",
        day: format(new Date(), "yyyy-MM-dd"),
      }),
    ]);
    await waitFor(() => expect(mock.history.patch).toHaveLength(2));
    for (const { data } of mock.history.patch) {
      expect(JSON.parse(data)).toEqual({ startAt: null, endAt: null });
    }
  });

  it("deletes the loaded stale tasks and restores each on undo", async () => {
    mock.onPost("/tasks/bulk-delete").reply(200, { updated: 2, matched: 2 });
    mock.onPost(/\/tasks\/\d\/restore/).reply(200, {});
    await setup();

    await userEvent.click(screen.getByRole("button", { name: "Delete 2" }));
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));

    expect(posted("/tasks/bulk-delete")).toEqual([{ ids: [5, 6] }]);
    await waitFor(() =>
      expect(
        mock.history.post.filter(({ url }) => url?.endsWith("/restore")),
      ).toHaveLength(2),
    );
  });

  it("offers to delete all when every stale task is loaded", async () => {
    await setup({ ...review, stale: { tasks: [old, older], total: 2 } });

    expect(
      screen.getByRole("button", { name: "Delete all" }),
    ).toBeInTheDocument();
  });

  it("shows an error with no undo when a section action fails", async () => {
    mock.onPost("/tasks/bulk-delete").reply(500);
    await setup();

    await userEvent.click(screen.getByRole("button", { name: "Delete 2" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not delete the tasks",
    );
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("confirms a summary action with its tasks and chosen snooze", async () => {
    const held = heldReply(200, {
      summary: "A steady week.",
      actions: [
        {
          kind: "snooze",
          label: "Push the report",
          taskIds: [2],
          preset: "tomorrow",
        },
      ],
    });
    mock.onPost("/ai/weekly-review").reply(held.reply);
    mock.onGet("tasks/2").reply(200, late);
    mock.onPost("/tasks/bulk-snooze").reply(200, { updated: 1, matched: 1 });
    await setup();
    expect(mock.history.post).toHaveLength(0);

    const summarise = screen.getByRole("button", { name: "Summarise my week" });
    await userEvent.click(summarise);
    expect(summarise).toBeDisabled();
    held.release();
    await userEvent.click(
      await screen.findByRole("button", { name: "Push the report" }),
    );

    expect(await dialog().findByText("Late report")).toBeInTheDocument();
    expect(dialog().getByRole("button", { name: "Tomorrow" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(
      dialog().getByRole("button", { name: "This weekend" }),
    );
    await userEvent.click(dialog().getByRole("button", { name: "Snooze" }));

    expect(await screen.findByText("Task snoozed")).toBeInTheDocument();
    expect(posted("/tasks/bulk-snooze")).toEqual([
      expect.objectContaining({ ids: [2], preset: "weekend" }),
    ]);
    expect(
      screen.queryByRole("button", { name: "Push the report" }),
    ).toBeNull();
  });
});
