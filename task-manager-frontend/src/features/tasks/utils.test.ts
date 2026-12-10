import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Views } from "react-big-calendar";
import { makeTask } from "../../test/render";
import {
  calendarRange,
  daysUntilPurge,
  earliestStartInView,
  formatDateRange,
  getEventStyle,
  taskTargetId,
  mapTasksToCalendarEvents,
  parsePriority,
  tasksTitle,
} from "./utils";

// Wednesday 11 March 2026, midday UTC (vitest.config.ts pins TZ to UTC).
const NOW = new Date("2026-03-11T12:00:00Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("taskTargetId", () => {
  it("edits the series for a ghost and the task itself otherwise", () => {
    expect(taskTargetId(makeTask({ id: 7, seriesId: 3, isGhost: true }))).toBe(
      3,
    );
    expect(taskTargetId(makeTask({ id: 7, seriesId: 3 }))).toBe(7);
  });
});

describe("calendarRange", () => {
  it("pads the month so the edge weeks are filled", () => {
    const { start, end } = calendarRange("2026-03-20");

    expect(start.toISOString()).toBe("2026-02-23T00:00:00.000Z");
    expect(end.toISOString()).toBe("2026-04-06T23:59:59.999Z");
  });
});

describe("undated tasks", () => {
  it("are labelled and kept off the calendar", () => {
    const undated = makeTask({ id: 2, startAt: null, endAt: null });
    expect(formatDateRange(null, null)).toBe("No date");
    expect(
      mapTasksToCalendarEvents(
        [undated, makeTask({ id: 3 })],
        false,
        Views.WEEK,
      ).map((event) => event.id),
    ).toEqual([3]);
    expect(mapTasksToCalendarEvents([undated], true, Views.MONTH)).toEqual([]);
  });
});

describe("formatDateRange", () => {
  it("shows only times for a task today", () => {
    expect(
      formatDateRange("2026-03-11T09:00:00Z", "2026-03-11T10:30:00Z"),
    ).toBe("09:00 - 10:30");
  });

  it("adds the year for a task in another year", () => {
    expect(
      formatDateRange("2027-01-05T09:00:00Z", "2027-01-05T10:00:00Z"),
    ).toBe("5 Jan 27, 09:00 - 10:00");
  });
});

describe("mapTasksToCalendarEvents", () => {
  const tasks = [
    makeTask({
      id: 1,
      startAt: "2026-03-11T09:00:00Z",
      endAt: "2026-03-11T10:00:00Z",
    }),
    makeTask({
      id: 2,
      startAt: "2026-03-11T14:00:00Z",
      endAt: "2026-03-11T15:00:00Z",
    }),
    makeTask({
      id: 3,
      title: "",
      startAt: "2026-03-12T09:00:00Z",
      endAt: "2026-03-12T10:00:00Z",
    }),
  ];

  it("makes one timed event per task, keeping the task for drag and drop", () => {
    const events = mapTasksToCalendarEvents(tasks, false, Views.WEEK);

    expect(events.map((event) => event.resource)).toEqual(tasks);
    expect(events[2].title).toBe("(No Title)");
    expect(events[0].start).toEqual(new Date("2026-03-11T09:00:00Z"));
  });

  it("collapses a mobile month view into one counted event per day", () => {
    const events = mapTasksToCalendarEvents(tasks, true, Views.MONTH);

    expect(events.map((event) => [event.id, event.resource])).toEqual([
      ["2026-03-11", 2],
      ["2026-03-12", 1],
    ]);
  });
});

describe("getEventStyle", () => {
  const paleProject = {
    id: 7,
    name: "Roadmap",
    colour: "#fde68a",
    parentId: null,
    position: 0,
  };

  it("never sets white text on an event in a light theme", () => {
    const [event] = mapTasksToCalendarEvents(
      [makeTask({ projectId: 7 })],
      false,
      Views.WEEK,
    );

    const style = getEventStyle(event, false, Views.WEEK, false, [paleProject]);

    expect(style.color).not.toMatch(/^(#fff(fff)?|white)$/i);
  });
});

describe("earliestStartInView", () => {
  const event = (start: string, end: string) => ({
    start: new Date(start),
    end: new Date(end),
  });
  const events = [
    event("2026-03-09T14:00:00Z", "2026-03-09T15:00:00Z"),
    event("2026-03-12T08:30:00Z", "2026-03-12T09:00:00Z"),
    event("2026-03-10T06:00:00Z", "2026-03-11T07:00:00Z"),
    event("2026-03-02T05:00:00Z", "2026-03-02T06:00:00Z"),
  ];

  it("takes the earliest time of day among the timed events on screen", () => {
    expect(earliestStartInView(events, Views.WEEK, NOW)).toEqual(
      events[1].start,
    );
    expect(
      earliestStartInView(events, Views.DAY, new Date("2026-03-09T00:00:00Z")),
    ).toEqual(events[0].start);
  });
});

describe("parsePriority", () => {
  it.each([
    ["1", 1],
    ["P2", 2],
    [" p3 ", 3],
    ["4", 4],
  ])("reads %j as P%i", (cell, expected) => {
    expect(parsePriority(cell)).toBe(expected);
  });

  it.each(["", "0", "5", "high", "P12", undefined])(
    "treats %j as P4",
    (cell) => {
      expect(parsePriority(cell)).toBe(4);
    },
  );
});

describe("daysUntilPurge", () => {
  it.each([
    ["2026-04-10T12:00:00Z", 30],
    ["2026-03-12T12:00:00Z", 1],
    ["2026-03-11T13:00:00Z", 1],
    ["2026-03-11T12:00:00Z", 0],
    ["2026-03-01T12:00:00Z", 0],
  ])("counts %s as %i day(s) left", (purgeAt, expected) => {
    expect(daysUntilPurge(purgeAt)).toBe(expected);
  });
});

describe("tasksTitle", () => {
  it.each([
    ["all", null, "All tasks"],
    ["inbox", null, "Inbox"],
    ["all", "Work", "Work"],
  ] as const)(
    "titles the %s view with project %s as %s",
    (view, projectName, title) => {
      expect(tasksTitle(view, projectName)).toBe(title);
    },
  );
});
