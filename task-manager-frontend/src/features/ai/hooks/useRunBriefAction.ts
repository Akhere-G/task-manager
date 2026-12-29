import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../../context/ToastContext";
import { getApiErrorMessage } from "../../../utils/errors";
import { taskService } from "../../tasks/api";
import { refreshTasksAndStats } from "../../tasks/hooks/refreshTasksAndStats";
import { getBrowserTimeZone } from "../../tasks/recurrence";
import { restoreTasks, snapshotTasks } from "../../tasks/undoSnapshot";
import type { BriefAction } from "../briefActions";

type RunnableAction = Extract<BriefAction, { kind: "snooze" | "priority" }>;

const applyAction = (action: RunnableAction) => {
  const target = { ids: action.taskIds };
  return action.kind === "snooze"
    ? taskService.bulkSnooze(target, {
        preset: action.preset,
        zoneName: getBrowserTimeZone() ?? "UTC",
      })
    : taskService.bulkPriority(target, action.priority);
};

export default function useRunBriefAction() {
  const queryClient = useQueryClient();
  const { showError, showMessage } = useToast();
  const refresh = () => refreshTasksAndStats(queryClient);

  const { mutate: undo } = useMutation({
    mutationFn: restoreTasks,
    onError: (error) => {
      showError(getApiErrorMessage(error, "Could not undo the action"));
    },
    onSettled: refresh,
  });

  const { mutateAsync, isPending } = useMutation({
    mutationFn: async (action: RunnableAction) => {
      const tasks = await Promise.all(action.taskIds.map(taskService.getById));
      await applyAction(action);
      return snapshotTasks(action.kind, tasks);
    },
    onSuccess: (snapshots, action) => {
      showMessage(`${action.label} done`, {
        label: "Undo",
        onClick: () => undo(snapshots),
      });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error, "Could not run the action"));
    },
    onSettled: refresh,
  });

  const run = (action: RunnableAction): Promise<boolean> =>
    mutateAsync(action).then(
      () => true,
      () => false,
    );

  return { run, isPending };
}
