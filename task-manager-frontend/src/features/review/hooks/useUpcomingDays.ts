import { useQuery } from "@tanstack/react-query";
import { reviewService } from "../api";

export function useUpcomingDays() {
  return useQuery({
    queryKey: ["tasks", "review", "upcoming-days"],
    queryFn: reviewService.getUpcomingDays,
  });
}
