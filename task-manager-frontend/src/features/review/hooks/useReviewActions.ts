import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

import { useToast } from "../../../context/ToastContext";
import { trackEvent } from "../../../services/analytics";
import { getApiErrorMessage } from "../../../utils/errors";
import { taskService } from "../../tasks/api";
import { refreshTasksAndStats } from "../../tasks/hooks/refreshTasksAndStats";
import useBulkTaskActions from "../../tasks/hooks/useBulkTaskActions";
import { useUndoSnapshot } from "../../tasks/hooks/useUndoSnapshot";
import type { SnoozeChoice } from "../../tasks/snoozeChoices";
import type { Task } from "../../tasks/types";
import { snapshotTasks } from "../../tasks/undoSnapshot";

export type ScheduleChoice = "today" | "tomorrow" | "next_week";

const MAX_BULK_IDS = 100;

const idBatches = (tasks: Task[]) => {
  const batches: number[][] = [];
  for (let start = 0; start < tasks.length; start += MAX_BULK_IDS) {
    batches.push(
      tasks.slice(start, start + MAX_BULK_IDS).map((task) => task.id),
    );
  }
  return batches;
};

const tasksMessage = (count: number, done: string) =>
  `${count === 1 ? "Task" : "Tasks"} ${done}`;

export function useReviewActions() {
  const { showError, showMessage } = useToast();
  const { snooze, schedule: scheduleTasks, remove } = useBulkTaskActions();
  const undoMove = useUndoSnapshot("Could not undo the change");
  const queryClient = useQueryClient();
  const { mutate: restoreAll } = useMutation({
    mutationFn: (ids: number[]) => Promise.all(ids.map(taskService.restore)),
    onSuccess: () => trackEvent("task_restored"),
    onError: (error) => {
      showError(getApiErrorMessage(error, "Could not restore the tasks"));
    },
    onSettled: () => refreshTasksAndStats(queryClient),
  });

  const moveTasks = async (
    tasks: Task[],
    run: (ids: number[]) => Promise<unknown>,
    verb: string,
    done: string,
  ) => {
    const snapshots = snapshotTasks("snooze", tasks);
    try {
      for (const ids of idBatches(tasks)) {
        await run(ids);
      }
      showMessage(tasksMessage(tasks.length, done), {
        label: "Undo",
        onClick: () => undoMove(snapshots),
      });
    } catch (error) {
      showError(getApiErrorMessage(error, `Could not ${verb} the tasks`));
    }
  };

  const reschedule = (tasks: Task[], preset: SnoozeChoice, day: string) =>
    moveTasks(
      tasks,
      (ids) =>
        snooze.mutateAsync({ target: { ids }, preset, day: day || undefined }),
      "reschedule",
      "rescheduled",
    );

  const schedule = (tasks: Task[], choice: ScheduleChoice) =>
    moveTasks(
      tasks,
      (ids) =>
        scheduleTasks.mutateAsync(
          choice === "today"
            ? {
                target: { ids },
                preset: "date",
                day: format(new Date(), "yyyy-MM-dd"),
              }
            : { target: { ids }, preset: choice },
        ),
      "schedule",
      "scheduled",
    );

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

  return {
    reschedule,
    schedule,
    deleteAll,
    isPending: snooze.isPending || scheduleTasks.isPending || remove.isPending,
  };
}
