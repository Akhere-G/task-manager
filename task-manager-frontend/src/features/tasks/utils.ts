import {
  differenceInMinutes,
  format,
  isSameDay,
  isSameWeek,
  isSameYear,
  startOfMonth,
  endOfMonth,
  addDays,
  subDays,
  parseISO,
} from "date-fns";
import type { CSSProperties } from "react";
import { DEFAULT_PRIORITY, type Priority, type Task } from "./types";
import {
  DEFAULT_PROJECT_COLOUR,
  INBOX_NAME,
  type Project,
} from "../projects/types";
import { Views, type Event, type View } from "react-big-calendar";
import type { TaskView } from "./views";

export const formatDate = (dateStr?: string) => {
  const date = dateStr ? parseISO(dateStr) : new Date();
  return format(date, "yyyy-MM-dd");
};

export const NO_DATE_LABEL = "No date";

export const formatDateRange = (
  startAt: string | null,
  endAt: string | null,
) => {
  if (!startAt || !endAt) return NO_DATE_LABEL;
  const startDate = parseISO(startAt);
  const endDate = parseISO(endAt);
  const now = new Date();
  const sameDay = isSameDay(endDate, startDate);
  const sameYear = isSameYear(endDate, startDate);
  const isToday = isSameDay(startDate, now);

  const year = !isSameYear(startDate, now) || !sameYear ? " yy" : "";

  if (isToday && sameDay) {
    return `${format(startDate, "HH:mm")} - ${format(endDate, "HH:mm")}`;
  } else if (sameDay) {
    return `${format(startDate, `d LLL${year}, HH:mm`)} - ${format(endDate, "HH:mm")}`;
  } else if (sameYear) {
    return `${format(startDate, `d LLL${year}, HH:mm`)} - ${format(endDate, "d LLL, HH:mm")}`;
  } else {
    return `${format(startDate, `d LLL${year}, HH:mm`)} - ${format(endDate, "d LLL, yy HH:mm")}`;
  }
};

/** The span the calendar loads: the month around a date plus a week's overlap each side. */
export const calendarRange = (currentDate: string) => {
  const date = parseISO(currentDate);
  return {
    start: subDays(startOfMonth(date), 6),
    end: addDays(endOfMonth(date), 6),
  };
};

export const WEEK_OPTIONS = { weekStartsOn: 1 } as const;

export const minuteOfDay = (date: Date) => date.getHours() * 60 + date.getMinutes();

export function earliestStartInView(
  events: { start: Date; end: Date }[],
  view: View,
  currentDate: Date,
): Date | undefined {
  const isShown = (date: Date) =>
    view === Views.WEEK
      ? isSameWeek(date, currentDate, WEEK_OPTIONS)
      : isSameDay(date, currentDate);

  return events
    .filter(({ start, end }) => isShown(start) && isSameDay(start, end))
    .map(({ start }) => start)
    .sort((a, b) => minuteOfDay(a) - minuteOfDay(b))
    .at(0);
}

export const formatDateRelative = (date = "") => {
  const dateVal = parseISO(date);
  const today = new Date();
  const sameDay = isSameDay(dateVal, today);
  const sameYear = isSameYear(dateVal, today);

  if (sameDay) return format(dateVal, "HH:mm");
  if (sameYear) return format(dateVal, "dd MMM");
  return format(dateVal, "dd MMM yyyy");
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const daysUntilPurge = (purgeAt: string, now = new Date()) =>
  Math.max(
    0,
    Math.ceil((parseISO(purgeAt).getTime() - now.getTime()) / MS_PER_DAY),
  );

export const taskTargetId = (task: Task): number =>
  task.isGhost ? task.seriesId : task.id;

const clock = (date: Date) => format(date, "HH:mm");

const clockRange = ({ start, end }: { start: Date; end: Date }) =>
  `${clock(start)} – ${clock(end)}`;

export const calendarFormats = (isMobile: boolean) => ({
  dayFormat: (date: Date) =>
    isMobile ? format(date, "dd") : format(date, "EEE dd/MM"),
  timeGutterFormat: (date: Date) =>
    isMobile ? format(date, "HH") : clock(date),
  eventTimeRangeFormat: ({ start, end }: { start: Date; end: Date }) =>
    isMobile
      ? `${format(start, "H")} - ${format(end, "H")}`
      : clockRange({ start, end }),
  eventTimeRangeStartFormat: ({ start }: { start: Date }) =>
    `${clock(start)} – `,
  eventTimeRangeEndFormat: ({ end }: { end: Date }) => ` – ${clock(end)}`,
  selectRangeFormat: clockRange,
});

export function getDayClassName(date: Date, currentDate: Date): string {
  const isSelected = isSameDay(date, currentDate);
  const isToday = isSameDay(date, new Date());
  const isCurrentMonth = date.getMonth() === currentDate.getMonth();

  const classes = [
    "transition-all",
    "duration-150",
    "cursor-pointer",
    "relative",
  ];

  classes.push(isCurrentMonth ? "bg-surface" : "bg-surface-muted!");
  classes.push(
    isSelected ? "bg-brand/20! dark:!bg-brand/50" : "hover:bg-brand/20",
  );
  if (isToday) classes.push("!font-bold", "bg-blue-200! dark:bg-blue-600/50!");

  return classes.join(" ");
}

const SHORT_EVENT_MINUTES = 30;
const LIGHT_TINT_PERCENT = 22;
const DARK_TINT_PERCENT = 30;

export const isShortTask = (task: Task) =>
  taskMinutes(task) <= SHORT_EVENT_MINUTES;

export function getEventClassName(
  event: Event,
  isMobile: boolean,
  view: View,
): string {
  if (isMobile && view === Views.MONTH) {
    return "!bg-transparent !border-none !shadow-none !pointer-events-none";
  }

  const task = event.resource as Task;
  const status = task.isCompleted
    ? "!border-none !bg-surface-muted !text-text-sub !line-through"
    : "!border-0 !border-l-[3px]";
  const size = isShortTask(task)
    ? "!py-0 !leading-none [&_.rbc-event-label]:hidden"
    : "!py-1";

  return `!rounded-md !px-1.5 !text-xs !font-medium !shadow-none transition-colors ${size} ${status}`;
}

export function getEventStyle(
  event: Event,
  isMobile: boolean,
  view: View,
  darkMode: boolean,
  projects: Project[] = [],
): CSSProperties {
  if (isMobile && view === Views.MONTH) return {};

  const task = event.resource as Task;
  if (task.isCompleted) return {};

  const colour =
    projects.find((p) => p.id === task.projectId)?.colour ??
    DEFAULT_PROJECT_COLOUR;
  const tint = darkMode ? DARK_TINT_PERCENT : LIGHT_TINT_PERCENT;

  return {
    backgroundColor: `color-mix(in srgb, ${colour} ${tint}%, var(--color-surface))`,
    borderLeftColor: colour,
    color: "var(--color-text-main)",
  };
}

export function mapTasksToCalendarEvents(
  tasks: Task[],
  isMobile: boolean,
  view: View,
) {
  const dated = tasks.flatMap((task) =>
    task.startAt && task.endAt
      ? [{ task, startAt: task.startAt, endAt: task.endAt }]
      : [],
  );
  if (!isMobile || view !== Views.MONTH) {
    return dated.map(({ task, startAt, endAt }) => ({
      id: task.id,
      title: task.title || "(No Title)",
      start: parseISO(startAt),
      end: parseISO(endAt),
      allDay: false,
      resource: task,
    }));
  }

  const uniqueDayLookup: Record<string, number> = {};
  dated.forEach(({ startAt }) => {
    const date = format(parseISO(startAt), "yyyy-MM-dd");
    uniqueDayLookup[date] = (uniqueDayLookup[date] || 0) + 1;
  });

  return Object.entries(uniqueDayLookup).map(([dayStr, count]) => ({
    id: dayStr,
    title: "",
    start: parseISO(dayStr),
    end: parseISO(dayStr),
    allDay: true,
    resource: count,
  }));
}

export const playSound = async (src: string) => {
  const sound = new Audio(src);
  await sound.play();
};

/** Reads "1"–"4" or "P1"–"P4" from an imported CSV cell; anything else is P4. */
export function parsePriority(value: string | undefined): Priority {
  const match = /^p?([1-4])$/i.exec((value ?? "").trim());
  return match ? (Number(match[1]) as Priority) : DEFAULT_PRIORITY;
}

export const taskMinutes = ({
  startAt,
  endAt,
}: Pick<Task, "startAt" | "endAt">) =>
  startAt && endAt
    ? Math.max(differenceInMinutes(parseISO(endAt), parseISO(startAt)), 0)
    : 0;

export const formatMinutes = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
};

export const isTaskOverdue = (
  { isCompleted, endAt }: Pick<Task, "isCompleted" | "endAt">,
  now = new Date(),
) => !isCompleted && !!endAt && parseISO(endAt) < now;

export const formatTaskTotals = (total: number, totalMinutes: number) => {
  const tasks = `${total} ${total === 1 ? "task" : "tasks"}`;
  return totalMinutes > 0 ? `${tasks} · ${formatMinutes(totalMinutes)}` : tasks;
};

export const tasksTitle = (view: TaskView, projectName: string | null) =>
  projectName ?? (view === "inbox" ? INBOX_NAME : "All tasks");
