import apiClient from "../../services/api";
import type { BriefAction } from "../ai/briefActions";
import { getBrowserTimeZone } from "../tasks/recurrence";
import type { Task } from "../tasks/types";

export interface ReviewDay {
  date: string;
  count: number;
  totalMinutes: number;
}

export type SlippedTask = Pick<Task, "id" | "startAt" | "endAt" | "repeatDays">;

export interface WeeklyReview {
  completed: Task[];
  completedTotal: number;
  slipped: Task[];
  slippedTotal: number;
  slippedAll: SlippedTask[];
  upcoming: Task[];
  upcomingTotal: number;
  upcomingByDay: ReviewDay[];
  staleInbox: Task[];
  staleInboxTotal: number;
}

export interface WeekSummaryResult {
  summary: string;
  actions: BriefAction[];
}

const zoneParams = () => ({ zone: getBrowserTimeZone() ?? "UTC" });

export const reviewService = {
  getWeeklyReview: async (): Promise<WeeklyReview> => {
    const response = await apiClient.get<WeeklyReview>("/review/weekly", {
      params: zoneParams(),
    });
    return response.data;
  },
  summariseWeek: async (): Promise<WeekSummaryResult> => {
    const response = await apiClient.post<WeekSummaryResult>(
      "/ai/weekly-review",
      undefined,
      { params: zoneParams() },
    );
    return response.data;
  },
};
