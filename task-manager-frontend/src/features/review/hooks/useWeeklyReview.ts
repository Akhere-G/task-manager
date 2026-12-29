import { useQuery } from "@tanstack/react-query";
import { reviewService } from "../api";

export function useWeeklyReview() {
  return useQuery({
    queryKey: ["tasks", "review"],
    queryFn: reviewService.getWeeklyReview,
  });
}
