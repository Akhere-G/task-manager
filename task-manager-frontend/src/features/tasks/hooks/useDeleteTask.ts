import { useMutation, useQueryClient } from "@tanstack/react-query";
import { taskService } from "../api";
import { useToast } from "../../../context/ToastContext";
import { trackEvent } from "../../../services/analytics";
import { getApiErrorMessage } from "../../../utils/errors";
import type { Task } from "../types";
import { taskWrite, type TaskWrite } from "./usePendingWrite";
import { refreshTasksAndStats } from "./refreshTasksAndStats";
import useRestoreTask from "./useRestoreTask";

type DeleteWrite = TaskWrite & { task: Task };

export default function useDeleteTask() {
  const queryClient = useQueryClient();
  const { showError, showMessage } = useToast();
  const { mutate: restore } = useRestoreTask();
  const refresh = () => refreshTasksAndStats(queryClient);

  const { mutate } = useMutation({
    ...taskWrite,
    mutationFn: ({ id }: DeleteWrite) => taskService.delete(id),
    onSuccess: (_, { id, task }) => {
      trackEvent("task_deleted", {
        has_project: task.projectId !== null,
        is_repeating: Boolean(task.repeatBy),
      });
      showMessage("Task deleted", {
        label: "Undo",
        onClick: () => restore(id),
      });
      return refresh();
    },
    onError: (error) => {
      showError(getApiErrorMessage(error, "Could not delete the task"));
      void refresh();
    },
  });

  return (task: Task) => mutate({ id: task.id, preview: null, task });
}
