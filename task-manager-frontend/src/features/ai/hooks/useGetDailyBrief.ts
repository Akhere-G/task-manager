import { useQuery } from "@tanstack/react-query";
import { aiService } from "../api";

export default function useGetDailyBrief() {
  return useQuery({
    queryKey: ["dailyBrief"],
    queryFn: aiService.getDailyBrief,
    staleTime: 1000 * 60 * 60,
    retry: 1,
  });
}
