import { useTaskFeed } from "../../tasks/hooks/useTaskFeed";
import { reviewService, type ReviewSectionName } from "../api";

export const useReviewSection = (section: ReviewSectionName) =>
  useTaskFeed({
    queryKey: ["tasks", "review", section],
    fetchPage: (page) => reviewService.getSection(section, page),
  });

export type ReviewFeed = ReturnType<typeof useReviewSection>;
