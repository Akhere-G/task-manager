import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { heldReply, mockApi } from "../test/api";
import { makeTask, renderWithProviders } from "../test/render";
import WeeklyReview from "./WeeklyReview";

const mock = mockApi();

const done = makeTask({ id: 1, title: "Shipped", isCompleted: true });
const late = makeTask({ id: 2, title: "Late report" });
const later = makeTask({
  id: 3,
  title: "Late weekly",
  isRepeating: true,
  repeatBy: "weekly",
  repeatDays: [0],
});
const undoFields = (id: number) => ({
  id,
  startAt: "2026-03-02T09:00:00Z",
  endAt: "2026-03-02T10:00:00Z",
  repeatDays: id === 3 ? [0] : null,
});
const slippedAll = Array.from({ length: 102 }, (_, index) =>
  undoFields(index === 0 ? 2 : index === 1 ? 3 : index + 100),
);
const next = makeTask({ id: 4, title: "Plan offsite" });
const old = makeTask({ id: 5, title: "Old idea", startAt: null, endAt: null });
const older = makeTask({
  id: 6,
  title: "Older idea",
  startAt: null,
  endAt: null,
});

const review = {
  success: true,
  completed: [done],
  completedTotal: 1,
  slipped: [late, later],
  slippedTotal: 102,
  slippedAll,
  upcoming: [next],
  upcomingTotal: 1,
  upcomingByDay: [
    { date: "2026-03-11", count: 1, totalMinutes: 90 },
    { date: "2026-03-12", count: 0, totalMinutes: 0 },
  ],
  staleInbox: [old, older],
  staleInboxTotal: 60,
};

const empty = {
  success: true,
  completed: [],
  completedTotal: 0,
  slipped: [],
  slippedTotal: 0,
  slippedAll: [],
  upcoming: [],
  upcomingTotal: 0,
  upcomingByDay: [],
  staleInbox: [],
  staleInboxTotal: 0,
};

async function setup(body: object = review) {
  mock.onGet("/projects").reply(200, { projects: [] });
  mock.onGet("/labels").reply(200, { labels: [] });
  mock.onGet("/review/weekly").reply(200, body);
  renderWithProviders(<WeeklyReview />);
  await screen.findByRole("region", { name: "Slipped" });
}

const section = (name: string) => within(screen.getByRole("region", { name }));

const sent = (requests: { url?: string; data?: string }[]) =>
  requests.map(({ url, data }) => [url, data && JSON.parse(data)]);

describe("Weekly review page", () => {
  it("shows the four sections with their tasks and counts", async () => {
    await setup();

    const expected = [
      ["Completed in the last 7 days", "1", "Shipped"],
      ["Slipped", "102", "Late report"],
      ["Next 7 days", "1", "Plan offsite"],
      ["Stale in the Inbox", "60", "Old idea"],
    ];
    for (const [name, total, title] of expected) {
      expect(
        section(name).getByRole("heading", { level: 2 }),
      ).toHaveTextContent(`${name}${total}`);
      expect(section(name).getByText(title)).toBeInTheDocument();
    }
    expect(
      section("Next 7 days").getByText("Wed 11 Mar · 1 task · 1h 30m"),
    ).toBeInTheDocument();
    expect(section("Next 7 days").queryByText(/Thu 12 Mar/)).toBeNull();
    expect(
      section("Stale in the Inbox").getByText("Showing 2 of 60"),
    ).toBeInTheDocument();
    expect(
      mock.history.get.find(({ url }) => url === "/review/weekly"),
    ).toMatchObject({ params: { zone: expect.any(String) } });
  });

  it("says so in one line when a section has nothing", async () => {
    await setup(empty);

    for (const line of [
      "Nothing completed",
      "Nothing slipped",
      "Nothing coming up",
      "Nothing stale",
    ]) {
      expect(screen.getByText(line)).toBeInTheDocument();
    }
    expect(
      screen.queryByRole("button", { name: "Move all to next week" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete all" })).toBeNull();
  });

  it("moves every slipped task to next week and undoes it", async () => {
    const held = heldReply(200, { updated: 100, matched: 100 });
    mock.onPost("/tasks/bulk-snooze").replyOnce(held.reply);
    mock.onPost("/tasks/bulk-snooze").reply(200, { updated: 2, matched: 2 });
    mock.onPatch(/\/tasks\/\d/).reply(200, {});
    await setup();

    const button = screen.getByRole("button", {
      name: "Move all to next week",
    });
    await userEvent.click(button);
    expect(button).toBeDisabled();
    held.release();
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() => expect(mock.history.patch).toHaveLength(102));

    const snoozes = mock.history.post.map(({ data }) => JSON.parse(data));
    expect(snoozes.map(({ ids }) => ids.length)).toEqual([100, 2]);
    expect(snoozes.flatMap(({ ids }) => ids)).toEqual(
      slippedAll.map(({ id }) => id),
    );
    expect(snoozes.every(({ preset }) => preset === "next_week")).toBe(true);
    expect(sent(mock.history.patch)).toEqual(
      slippedAll.map(({ id, ...fields }) => [`/tasks/${id}`, fields]),
    );
  });

  it("deletes the stale tasks and restores each on undo", async () => {
    mock.onPost("/tasks/bulk-delete").reply(200, { updated: 2, matched: 2 });
    mock.onPost(/\/tasks\/\d\/restore/).reply(200, {});
    await setup();

    await userEvent.click(screen.getByRole("button", { name: "Delete 2" }));
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));

    await waitFor(() => expect(mock.history.post).toHaveLength(3));
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ ids: [5, 6] });
    expect(mock.history.post.slice(1).map(({ url }) => url)).toEqual([
      "/tasks/5/restore",
      "/tasks/6/restore",
    ]);
  });

  it("offers to delete all when every stale task is listed", async () => {
    await setup({ ...review, staleInboxTotal: 2 });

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

  it("summarises the week only when asked, with its actions", async () => {
    const held = heldReply(200, {
      summary: "A steady week.",
      actions: [{ kind: "focus", label: "Focus on report", taskIds: [2] }],
    });
    mock.onPost("/ai/weekly-review").reply(held.reply);
    await setup();
    expect(mock.history.post).toHaveLength(0);

    const button = screen.getByRole("button", { name: "Summarise my week" });
    await userEvent.click(button);
    expect(button).toBeDisabled();
    held.release();

    expect(await screen.findByText("A steady week.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Focus on report" }),
    ).toBeInTheDocument();
    expect(mock.history.post[0].params).toEqual({ zone: expect.any(String) });
  });
});
