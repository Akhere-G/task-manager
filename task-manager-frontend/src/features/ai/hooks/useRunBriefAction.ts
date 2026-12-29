import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../../context/ToastContext";
import { getApiErrorMessage } from "../../../utils/errors";
import { taskService } from "../../tasks/api";
import { refreshTasksAndStats } from "../../tasks/hooks/refreshTasksAndStats";
import { getBrowserTimeZone } from "../../tasks/recurrence";
import type { Task } from "../../tasks/types";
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

const previousFields = (action: RunnableAction, task: Task) =>
  action.kind === "snooze"
    ? {
        startAt: task.startAt,
        endAt: task.endAt,
        repeatDays: task.repeatDays,
      }
    : { priority: task.priority };

export default function useRunBriefAction() {
  const queryClient = useQueryClient();
  const { showError, showMessage } = useToast();
  const refresh = () => refreshTasksAndStats(queryClient);

  const { mutate: undo } = useMutation({
    mutationFn: ({
      action,
      tasks,
    }: {
      action: RunnableAction;
      tasks: Task[];
    }) =>
      Promise.all(
        tasks.map((task) =>
          taskService.update(task.id, previousFields(action, task)),
        ),
      ),
    onError: (error) => {
      showError(getApiErrorMessage(error, "Could not undo the action"));
    },
    onSettled: refresh,
  });

  const { mutateAsync, isPending } = useMutation({
    mutationFn: async (action: RunnableAction) => {
      const tasks = await Promise.all(action.taskIds.map(taskService.getById));
      await applyAction(action);
      return tasks;
    },
    onSuccess: (tasks, action) => {
      showMessage(`${action.label} done`, {
        label: "Undo",
        onClick: () => undo({ action, tasks }),
      });
    },
    onError: (error) => {
      showError(getApiErrorMessage(error, "Could not run the action"));
    },
    onSettled: refresh,
  });

  const run = (action: RunnableAction): Promise<void> =>
    mutateAsync(action).then(
      () => undefined,
      () => undefined,
    );

  return { run, isPending };
}
