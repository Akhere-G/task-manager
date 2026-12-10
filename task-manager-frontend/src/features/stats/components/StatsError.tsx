import { useQueryClient } from "@tanstack/react-query";
import { ErrorState } from "../../../components/ui";
import { statsQueryKeys } from "../constants";

export default function StatsError() {
  const queryClient = useQueryClient();

  return (
    <ErrorState
      error="Could not load data"
      onRetry={() => queryClient.refetchQueries({ queryKey: statsQueryKeys })}
    />
  );
}
