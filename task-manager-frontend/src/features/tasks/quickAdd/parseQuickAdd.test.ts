import { describe, expect, it } from "vitest";
import { parseQuickAdd, type QuickAddResult } from "./parseQuickAdd";

const now = new Date(2026, 11, 29, 10, 0);
const projects = [
  { id: 1, name: "Finance" },
  { id: 2, name: "Side Projects" },
];

const at = (month: number, day: number, hour: number, minute = 0) =>
  new Date(month === 11 ? 2026 : 2027, month, day, hour, minute);

interface Case {
  name: string;
  input: string;
  expected: Partial<QuickAddResult>;
}

const cases: Case[] = [
  {
    name: "parses date, time, priority, project and label",
    input: "Pay rent tomorrow 9am p2 #finance @bills",
    expected: {
      title: "Pay rent",
      priority: 2,
      projectId: 1,
      labelNames: ["bills"],
      startAt: at(11, 30, 9),
      endAt: at(11, 30, 9, 30),
    },
  },
  {
    name: "parses a past time as tomorrow",
    input: "call mum 8am",
    expected: { title: "call mum", startAt: at(11, 30, 8) },
  },
  {
    name: "parses a later time as today",
    input: "call mum 2pm",
    expected: { startAt: at(11, 29, 14), endAt: at(11, 29, 14, 30) },
  },
  {
    name: "parses a named month and a duration",
    input: "dentist 12 jan 14:30 for 1h",
    expected: {
      title: "dentist",
      startAt: at(0, 12, 14, 30),
      endAt: at(0, 12, 15, 30),
    },
  },
  {
    name: "parses a UK numeric date",
    input: "review 12/1",
    expected: {
      title: "review",
      startAt: at(0, 12, 9),
      endAt: at(0, 12, 9, 30),
    },
  },
  {
    name: "keeps an unknown hash word",
    input: "Fix bug #123",
    expected: { title: "Fix bug #123", projectId: null },
  },
  {
    name: "matches a project name without spaces",
    input: "plan #sideprojects friday",
    expected: { title: "plan", projectId: 2, startAt: at(0, 1, 9) },
  },
  {
    name: "starts a weekday repeat on the next of those days",
    input: "gym every mon and thu 7am",
    expected: {
      title: "gym",
      repeat: { repeatBy: "weekly", repeatInterval: 1, repeatDays: [0, 3] },
      startAt: at(11, 31, 7),
    },
  },
  {
    name: "parses a repeat interval",
    input: "water plants every 2 weeks",
    expected: {
      title: "water plants",
      repeat: { repeatBy: "weekly", repeatInterval: 2, repeatDays: null },
      startAt: at(11, 29, 9),
    },
  },
  {
    name: "parses a monthly repeat",
    input: "pay card monthly",
    expected: {
      title: "pay card",
      repeat: { repeatBy: "monthly", repeatInterval: 1, repeatDays: null },
    },
  },
  {
    name: "leaves plain text undated",
    input: "just a note",
    expected: {
      title: "just a note",
      priority: 4,
      projectId: null,
      labelNames: [],
      startAt: null,
      endAt: null,
      repeat: null,
    },
  },
  {
    name: "keeps an impossible date and reads hours with minutes",
    input: "workshop 31/2 tomorrow for 1h30",
    expected: {
      title: "workshop 31/2",
      startAt: at(11, 30, 9),
      endAt: at(11, 30, 10, 30),
    },
  },
  {
    name: "keeps everyday words that abbreviate weekdays",
    input: "buy sun cream",
    expected: {
      title: "buy sun cream",
      startAt: null,
    },
  },
  {
    name: "reads the date after an everyday word",
    input: "buy sun cream tomorrow",
    expected: {
      title: "buy sun cream",
      startAt: at(11, 30, 9),
    },
  },
  {
    name: "leaves no space before stranded punctuation",
    input: "call mum tomorrow.",
    expected: {
      title: "call mum.",
    },
  },
  {
    name: "drops a trailing separator",
    input: "call mum, tomorrow",
    expected: {
      title: "call mum",
    },
  },
  {
    name: "parses a daily repeat",
    input: "stretch daily",
    expected: {
      title: "stretch",
      repeat: { repeatBy: "daily", repeatInterval: 1, repeatDays: null },
    },
  },
  {
    name: "parses a yearly repeat",
    input: "renew passport yearly",
    expected: {
      title: "renew passport",
      repeat: { repeatBy: "yearly", repeatInterval: 1, repeatDays: null },
    },
  },
  {
    name: "parses an every week repeat",
    input: "review every week",
    expected: {
      title: "review",
      repeat: { repeatBy: "weekly", repeatInterval: 1, repeatDays: null },
    },
  },
  {
    name: "parses a listed weekday repeat",
    input: "run every tue, thu & sat",
    expected: {
      title: "run",
      repeat: { repeatBy: "weekly", repeatInterval: 1, repeatDays: [1, 3, 5] },
    },
  },
  {
    name: "keeps a leading repeat word in the title",
    input: "Daily standup notes",
    expected: { title: "Daily standup notes", startAt: null, repeat: null },
  },
  {
    name: "keeps a middle repeat word in the title",
    input: "Write weekly report",
    expected: { title: "Write weekly report", startAt: null, repeat: null },
  },
  {
    name: "keeps a duration with nothing to schedule",
    input: "Practice piano for 30m",
    expected: { title: "Practice piano for 30m", startAt: null, repeat: null },
  },
  {
    name: "reads a spaced duration",
    input: "revise tomorrow for 1h 30m",
    expected: { title: "revise", endAt: at(11, 30, 10, 30) },
  },
  {
    name: "reads an explicit interval of one",
    input: "backup every 1 day",
    expected: {
      title: "backup",
      repeat: { repeatBy: "daily", repeatInterval: 1, repeatDays: null },
    },
  },
  {
    name: "reads a spaced meridiem",
    input: "call mum 5 pm",
    expected: { title: "call mum", startAt: at(11, 29, 17) },
  },
  {
    name: "reads a repeat word before a label",
    input: "pay card monthly @bills",
    expected: {
      title: "pay card",
      repeat: { repeatBy: "monthly", repeatInterval: 1, repeatDays: null },
    },
  },
  {
    name: "reads a repeat word before a time",
    input: "gym daily 7am",
    expected: {
      title: "gym",
      repeat: { repeatBy: "daily", repeatInterval: 1, repeatDays: null },
    },
  },
];

describe("parseQuickAdd", () => {
  it.each(cases)("$name", ({ input, expected }) => {
    expect(parseQuickAdd(input, now, projects)).toMatchObject(expected);
  });
});
