import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../../context/ToastContext";
import { getApiErrorMessage } from "../../../utils/errors";
import { taskService } from "../../tasks/api";
import { refreshTasksAndStats } from "../../tasks/hooks/refreshTasksAndStats";
import { useUndoSnapshot } from "../../tasks/hooks/useUndoSnapshot";
import { getZoneName } from "../../tasks/recurrence";
import type { SnoozeChoice } from "../../tasks/snoozeChoices";
import { snapshotTasks } from "../../tasks/undoSnapshot";
import type { BriefAction } from "../briefActions";

export type RunnableAction = Extract<
  BriefAction,
  { kind: "snooze" | "priority" }
>;

export interface SnoozeOverride {
  preset: SnoozeChoice;
  day?: string;
}

interface RunRequest {
  action: RunnableAction;
  snooze?: SnoozeOverride;
}

const applyAction = ({ action, snooze }: RunRequest) => {
  const target = { ids: action.taskIds };
  return action.kind === "snooze"
    ? taskService.bulkSnooze(target, {
        preset: snooze?.preset ?? action.preset,
        day: snooze?.day,
        zoneName: getZoneName(),
      })
    : taskService.bulkPriority(target, action.priority);
};

const doneMessage = ({ action, snooze }: RunRequest) =>
  snooze
    ? `${action.taskIds.length === 1 ? "Task" : "Tasks"} snoozed`
    : `${action.label} done`;

export function useRunBriefAction() {
  const queryClient = useQueryClient();
  const { showError, showMessage } = useToast();
  const refresh = () => refreshTasksAndStats(queryClient);
  const undo = useUndoSnapshot("Could not undo the action");

  const { mutateAsync, isPending } = useMutation({
    mutationFn: async (request: RunRequest) => {
      const { action } = request;
      const tasks = await Promise.all(action.taskIds.map(taskService.getById));
      await applyAction(request);
      return snapshotTasks(action.kind, tasks);
    },
    onSuccess: (snapshots, request) => {
      showMessage(doneMessage(request), {
        label: "Undo",
        onClick: () => undo(snapshots),
      });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error, "Could not run the action"));
    },
    onSettled: refresh,
  });

  const run = (
    action: RunnableAction,
    snooze?: SnoozeOverride,
  ): Promise<boolean> =>
    mutateAsync({ action, snooze }).then(
      () => true,
      () => false,
    );

  return { run, isPending };
}
