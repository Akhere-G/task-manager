import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../../context/ToastContext";
import { getApiErrorMessage } from "../../../utils/errors";
import { refreshTasksAndStats } from "../../tasks/hooks/refreshTasksAndStats";
import useBulkTaskActions from "../../tasks/hooks/useBulkTaskActions";
import useRestoreTask from "../../tasks/hooks/useRestoreTask";
import type { Task } from "../../tasks/types";
import { restoreTasks, snapshotTasks } from "../../tasks/undoSnapshot";

export function useReviewActions() {
  const queryClient = useQueryClient();
  const { showError, showMessage } = useToast();
  const { snooze, remove } = useBulkTaskActions();
  const { mutate: restore } = useRestoreTask();
  const { mutate: undoMove } = useMutation({
    mutationFn: restoreTasks,
    onError: (error) => {
      showError(getApiErrorMessage(error, "Could not undo the move"));
    },
    onSettled: () => refreshTasksAndStats(queryClient),
  });

  const moveToNextWeek = async (tasks: Task[]) => {
    const snapshots = snapshotTasks("snooze", tasks);
    try {
      await snooze.mutateAsync({
        target: { ids: tasks.map((task) => task.id) },
        preset: "next_week",
      });
      showMessage("Moved to next week", {
        label: "Undo",
        onClick: () => undoMove(snapshots),
      });
    } catch (error) {
      showError(getApiErrorMessage(error, "Could not move the tasks"));
    }
  };

  const deleteAll = async (tasks: Task[]) => {
    const ids = tasks.map((task) => task.id);
    try {
      await remove.mutateAsync({ ids });
      showMessage("Tasks deleted", {
        label: "Undo",
        onClick: () => ids.forEach((id) => restore(id)),
      });
    } catch (error) {
      showError(getApiErrorMessage(error, "Could not delete the tasks"));
    }
  };

  return { moveToNextWeek, deleteAll };
}
