import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../../context/ToastContext";
import { getApiErrorMessage } from "../../../utils/errors";
import { restoreTasks } from "../undoSnapshot";
import { refreshTasksAndStats } from "./refreshTasksAndStats";

export function useUndoSnapshot(errorMessage: string) {
  const queryClient = useQueryClient();
  const { showError } = useToast();
  const { mutate } = useMutation({
    mutationFn: restoreTasks,
    onError: (error) => {
      showError(getApiErrorMessage(error, errorMessage));
    },
    onSettled: () => refreshTasksAndStats(queryClient),
  });
  return mutate;
}
