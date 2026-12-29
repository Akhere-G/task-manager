import type { RepeatFrequency } from "../types";
import { WEEKDAY_SOURCE, weekdayIndex } from "./dateTokens";
import { takeToken, tokenPattern, type Extraction } from "./tokens";

export interface RepeatRule {
  repeatBy: RepeatFrequency;
  repeatInterval: number;
  repeatDays: number[] | null;
}

const SEPARATOR_SOURCE = "\\s*[,&]\\s*|\\s+and\\s+";

const LAST_WORD_SOURCE = "(?=[\\s,.;!?]*$)";

const frequencySource = (word: string, unit: string) =>
  `(${word}${LAST_WORD_SOURCE}|every\\s+(?:1\\s+)?${unit})`;

const REPEAT = tokenPattern(
  [
    frequencySource("daily", "day"),
    frequencySource("weekly", "week"),
    frequencySource("monthly", "month"),
    frequencySource("yearly", "year"),
    "every\\s+([1-9]\\d*)\\s+weeks",
    `every\\s+((?:${WEEKDAY_SOURCE})(?:(?:${SEPARATOR_SOURCE})(?:${WEEKDAY_SOURCE}))*)`,
  ].join("|"),
);

function rule(
  repeatBy: RepeatFrequency,
  repeatInterval = 1,
  repeatDays: number[] | null = null,
): RepeatRule {
  return { repeatBy, repeatInterval, repeatDays };
}

function weekdays(list: string): number[] {
  const words = list.match(new RegExp(WEEKDAY_SOURCE, "gi")) ?? [];
  return [...new Set(words.map(weekdayIndex))].sort((a, b) => a - b);
}

export function takeRepeat(text: string): Extraction<RepeatRule> {
  return takeToken(
    text,
    REPEAT,
    ([, daily, weekly, monthly, yearly, interval, days]) => {
      if (daily) return rule("daily");
      if (weekly) return rule("weekly");
      if (monthly) return rule("monthly");
      if (yearly) return rule("yearly");
      if (interval) return rule("weekly", Number(interval));
      return rule("weekly", 1, weekdays(days ?? ""));
    },
  );
}
