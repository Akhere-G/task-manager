import { useQuery, useQueryClient } from "@tanstack/react-query";
import { aiService, type DailyBrief } from "../api";
import type { BriefAction } from "../briefActions";

const queryKey = ["dailyBrief"];
const ONE_HOUR = 1000 * 60 * 60;

export default function useGetDailyBrief() {
  return useQuery({
    queryKey,
    queryFn: aiService.getDailyBrief,
    staleTime: ONE_HOUR,
    gcTime: ONE_HOUR,
    retry: 1,
  });
}

export function useRemoveBriefAction() {
  const queryClient = useQueryClient();

  return (done: BriefAction) => {
    queryClient.setQueryData<DailyBrief>(
      queryKey,
      (cached) =>
        cached && {
          ...cached,
          actions: cached.actions.filter(({ label }) => label !== done.label),
        },
      { updatedAt: queryClient.getQueryState(queryKey)?.dataUpdatedAt },
    );
  };
}
