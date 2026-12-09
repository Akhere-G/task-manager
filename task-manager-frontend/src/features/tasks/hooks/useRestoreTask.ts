import { useMutation, useQueryClient } from "@tanstack/react-query";
import { taskService } from "../api";
import { useToast } from "../../../context/ToastContext";
import { trackEvent } from "../../../services/analytics";
import { getApiErrorMessage } from "../../../utils/errors";

export default function useRestoreTask() {
  const queryClient = useQueryClient();
  const { showError } = useToast();
  return useMutation({
    mutationFn: (id: number) => taskService.restore(id),
    onSuccess: () => {
      trackEvent("task_restored");
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error, "Could not restore the task"));
    },
  });
}
