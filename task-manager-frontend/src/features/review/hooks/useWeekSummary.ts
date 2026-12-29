import { useMutation } from "@tanstack/react-query";
import { reviewService } from "../api";

export function useWeekSummary() {
  return useMutation({ mutationFn: reviewService.summariseWeek });
}
