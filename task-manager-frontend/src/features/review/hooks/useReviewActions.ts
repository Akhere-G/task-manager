import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../../context/ToastContext";
import { trackEvent } from "../../../services/analytics";
import { getApiErrorMessage } from "../../../utils/errors";
import { taskService } from "../../tasks/api";
import { refreshTasksAndStats } from "../../tasks/hooks/refreshTasksAndStats";
import useBulkTaskActions from "../../tasks/hooks/useBulkTaskActions";
import { useUndoSnapshot } from "../../tasks/hooks/useUndoSnapshot";
import type { Task } from "../../tasks/types";
import { snapshotTasks } from "../../tasks/undoSnapshot";
import type { SlippedTask } from "../api";

const MAX_BULK_IDS = 100;

export function useReviewActions() {
  const { showError, showMessage } = useToast();
  const { snooze, remove } = useBulkTaskActions();
  const undoMove = useUndoSnapshot("Could not undo the move");
  const queryClient = useQueryClient();
  const { mutate: restoreAll } = useMutation({
    mutationFn: (ids: number[]) => Promise.all(ids.map(taskService.restore)),
    onSuccess: () => trackEvent("task_restored"),
    onError: (error) => {
      showError(getApiErrorMessage(error, "Could not restore the tasks"));
    },
    onSettled: () => refreshTasksAndStats(queryClient),
  });

  const moveToNextWeek = async (tasks: SlippedTask[]) => {
    const snapshots = snapshotTasks("snooze", tasks);
    const ids = tasks.map((task) => task.id);
    try {
      for (let start = 0; start < ids.length; start += MAX_BULK_IDS) {
        await snooze.mutateAsync({
          target: { ids: ids.slice(start, start + MAX_BULK_IDS) },
          preset: "next_week",
        });
      }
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
        onClick: () => restoreAll(ids),
      });
    } catch (error) {
      showError(getApiErrorMessage(error, "Could not delete the tasks"));
    }
  };

  return { moveToNextWeek, deleteAll };
}
