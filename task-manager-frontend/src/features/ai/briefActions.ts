import type { Priority } from "../tasks/types";

export type BriefAction =
  | {
      kind: "snooze";
      label: string;
      taskIds: number[];
      preset: "tomorrow" | "next_week";
    }
  | { kind: "priority"; label: string; taskIds: number[]; priority: Priority }
  | { kind: "breakdown" | "focus"; label: string; taskIds: [number] };
