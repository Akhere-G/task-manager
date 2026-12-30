import apiClient from "../../services/api";
import type { BriefAction } from "../ai/briefActions";
import type { GetTaskResult } from "../tasks/api";
import { getZoneName } from "../tasks/recurrence";

export type ReviewSectionName = "completed" | "slipped" | "upcoming" | "stale";

export interface ReviewDay {
  date: string;
  count: number;
  totalMinutes: number;
}

export interface WeekSummaryResult {
  summary: string;
  actions: BriefAction[];
}

export const REVIEW_PAGE_SIZE = 10;

const zoneParams = () => ({ zone: getZoneName() });

export const reviewService = {
  getSection: async (
    section: ReviewSectionName,
    page: number,
  ): Promise<GetTaskResult> => {
    const response = await apiClient.get<GetTaskResult>(
      `/review/weekly/${section}`,
      { params: { ...zoneParams(), page, limit: REVIEW_PAGE_SIZE } },
    );
    return response.data;
  },
  getUpcomingDays: async (): Promise<ReviewDay[]> => {
    const response = await apiClient.get<ReviewDay[]>(
      "/review/weekly/upcoming-days",
      { params: zoneParams() },
    );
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
