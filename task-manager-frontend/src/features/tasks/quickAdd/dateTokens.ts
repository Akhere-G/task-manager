import { addDays, isBefore, nextDay, startOfDay, type Day } from "date-fns";
import { takeToken, tokenPattern, type Extraction } from "./tokens";

export interface TimeOfDay {
  hours: number;
  minutes: number;
}

export const WEEKDAY_SOURCE =
  "mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?";

const FULL_WEEKDAY_SOURCE =
  "monday|tuesday|wednesday|thursday|friday|saturday|sunday";

const WEEKDAY_PREFIXES = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

const MONDAY_FIRST_DAYS: Day[] = [1, 2, 3, 4, 5, 6, 0];

const MONTH_PREFIXES = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

const MONTH_SOURCE =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

const DURATION = tokenPattern(
  "for\\s+(?:(\\d+)h(?:(\\d{1,2})m?|\\s+(\\d{1,2})m)?|(\\d+)m)",
);

const DATE = tokenPattern(
  `(today|tomorrow)|(${FULL_WEEKDAY_SOURCE})|(\\d{1,2})/(\\d{1,2})|(\\d{1,2})\\s+(${MONTH_SOURCE})`,
);

const TIME = tokenPattern(
  "(1[0-2]|0?[1-9])(?::([0-5]\\d))?\\s*(am|pm)|([01]?\\d|2[0-3]):([0-5]\\d)",
);

export function weekdayIndex(word: string): number {
  return WEEKDAY_PREFIXES.indexOf(word.slice(0, 3).toLowerCase());
}

function upcomingDate(day: number, month: number, now: Date): Date | null {
  for (const year of [now.getFullYear(), now.getFullYear() + 1]) {
    const date = new Date(year, month, day);
    const exists = date.getMonth() === month && date.getDate() === day;
    if (exists && !isBefore(date, startOfDay(now))) return date;
  }
  return null;
}

export function takeDuration(text: string): Extraction<number> {
  return takeToken(
    text,
    DURATION,
    ([, hours = "0", joined, spaced, minutes = "0"]) =>
      Number(hours) * 60 + Number(joined ?? spaced ?? minutes),
  );
}

export function takeDate(text: string, now: Date): Extraction<Date> {
  return takeToken(
    text,
    DATE,
    ([, relative, weekday, day, month, namedDay, monthName]) => {
      if (relative) {
        const offset = relative.toLowerCase() === "tomorrow" ? 1 : 0;
        return addDays(startOfDay(now), offset);
      }
      if (weekday) {
        const weekdayNumber = MONDAY_FIRST_DAYS[weekdayIndex(weekday)];
        return nextDay(startOfDay(now), weekdayNumber);
      }
      if (monthName) {
        const prefix = monthName.slice(0, 3).toLowerCase();
        return upcomingDate(
          Number(namedDay),
          MONTH_PREFIXES.indexOf(prefix),
          now,
        );
      }
      return upcomingDate(Number(day), Number(month) - 1, now);
    },
  );
}

export function takeTime(text: string): Extraction<TimeOfDay> {
  return takeToken(
    text,
    TIME,
    ([, hour12, minute12 = "0", meridiem, hour24, minute24]) =>
      meridiem
        ? {
            hours:
              (Number(hour12) % 12) +
              (meridiem.toLowerCase() === "pm" ? 12 : 0),
            minutes: Number(minute12),
          }
        : { hours: Number(hour24), minutes: Number(minute24) },
  );
}
