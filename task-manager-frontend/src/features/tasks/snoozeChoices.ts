export const SNOOZE_DAY_CHOICES = [
  { value: "tomorrow", name: "Tomorrow" },
  { value: "weekend", name: "This weekend" },
  { value: "next_week", name: "Next week" },
] as const;

export const SNOOZE_CHOICES = [
  ...SNOOZE_DAY_CHOICES,
  { value: "date", name: "Pick date" },
] as const;

export type SnoozeChoice = (typeof SNOOZE_CHOICES)[number]["value"];
