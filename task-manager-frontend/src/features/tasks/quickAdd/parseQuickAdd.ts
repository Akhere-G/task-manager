import { addDays, addMinutes, isBefore, set, startOfDay } from "date-fns";
import { DEFAULT_PRIORITY, type Priority } from "../types";
import { takeDate, takeDuration, takeTime, type TimeOfDay } from "./dateTokens";
import { takeRepeat, type RepeatRule } from "./repeatTokens";
import { takeToken, tokenPattern } from "./tokens";

export interface ProjectRef {
  id: number;
  name: string;
}

export interface QuickAddResult {
  title: string;
  priority: Priority;
  projectId: number | null;
  labelNames: string[];
  startAt: Date | null;
  endAt: Date | null;
  repeat: RepeatRule | null;
}

const PRIORITIES: Priority[] = [1, 2, 3, 4];
const DEFAULT_START: TimeOfDay = { hours: 9, minutes: 0 };
const DEFAULT_MINUTES = 30;

const PRIORITY = tokenPattern("p([1-4])");
const LABEL = tokenPattern("@([\\p{L}\\p{N}_-]+)");
const PROJECT = tokenPattern("#([\\p{L}\\p{N}_&/-]+)");

const projectKey = (name: string) => name.replace(/\s+/g, "").toLowerCase();

function takeLabels(text: string) {
  const labelNames: string[] = [];
  let rest = text;
  for (;;) {
    const label = takeToken(rest, LABEL, ([, name]) => name ?? null);
    if (label.value === null) return { labelNames, rest };
    if (!labelNames.includes(label.value)) labelNames.push(label.value);
    rest = label.rest;
  }
}

function findStart(
  date: Date | null,
  time: TimeOfDay | null,
  repeat: RepeatRule | null,
  now: Date,
): Date | null {
  if (!date && !time && !repeat) return null;
  const onDay = (day: Date) => set(day, time ?? DEFAULT_START);
  if (date) return onDay(date);

  const today = startOfDay(now);
  const upcoming = Array.from({ length: 8 }, (_, offset) =>
    addDays(today, offset),
  ).find((day) => {
    const mondayBased = (day.getDay() + 6) % 7;
    const isRepeatDay = repeat?.repeatDays?.includes(mondayBased) ?? true;
    const hasPassed = time !== null && isBefore(onDay(day), now);
    return isRepeatDay && !hasPassed;
  });
  return upcoming ? onDay(upcoming) : null;
}

const tidyTitle = (text: string) =>
  text
    .replace(/\s+/g, " ")
    .replace(/ ([,.;!?]+)(?!\S)/g, "$1")
    .replace(/^[ ,;]+|[ ,;]+$/g, "");

export function parseQuickAdd(
  text: string,
  now: Date,
  projects: ProjectRef[],
): QuickAddResult {
  const earlyRepeat = takeRepeat(text);
  const date = takeDate(earlyRepeat.rest, now);
  const time = takeTime(date.rest);
  const priority = takeToken(
    time.rest,
    PRIORITY,
    ([, level]) => PRIORITIES.find((value) => value === Number(level)) ?? null,
  );
  const labels = takeLabels(priority.rest);
  const project = takeToken(
    labels.rest,
    PROJECT,
    ([, word = ""]) =>
      projects.find(({ name }) => projectKey(name) === word.toLowerCase()) ??
      null,
  );

  const duration = takeDuration(project.rest);
  const repeat = earlyRepeat.value
    ? { value: earlyRepeat.value, rest: duration.rest }
    : takeRepeat(duration.rest);
  const isScheduled = Boolean(date.value || time.value || repeat.value);
  const minutes = isScheduled ? duration.value : null;

  const startAt = findStart(date.value, time.value, repeat.value, now);

  return {
    title: tidyTitle(isScheduled ? repeat.rest : project.rest),
    priority: priority.value ?? DEFAULT_PRIORITY,
    projectId: project.value?.id ?? null,
    labelNames: labels.labelNames,
    startAt,
    endAt: startAt && addMinutes(startAt, minutes ?? DEFAULT_MINUTES),
    repeat: repeat.value,
  };
}

export const hasParsedParts = (result: QuickAddResult) =>
  result.startAt !== null ||
  result.priority !== DEFAULT_PRIORITY ||
  result.projectId !== null ||
  result.labelNames.length > 0 ||
  result.repeat !== null;
