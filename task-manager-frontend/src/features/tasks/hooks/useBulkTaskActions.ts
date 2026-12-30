import { useMutation, useQueryClient } from "@tanstack/react-query";

import { taskService, type BulkResult, type BulkTarget } from "../api";
import { getZoneName } from "../recurrence";
import { useTaskSelection } from "../selection/useTaskSelection";
import type { Priority, SnoozePreset } from "../types";
import { refreshTasksAndStats } from "./refreshTasksAndStats";

interface SnoozeRequest {
  target: BulkTarget;
  preset: SnoozePreset;
  day?: string;
}

interface PriorityRequest {
  target: BulkTarget;
  priority: Priority;
}

interface MoveRequest {
  target: BulkTarget;
  status: string;
}

function useBulkMutation<Request>(
  run: (request: Request) => Promise<BulkResult>,
) {
  const queryClient = useQueryClient();
  const { clear } = useTaskSelection();

  return useMutation({
    mutationFn: run,
    onSuccess: clear,
    onSettled: () => refreshTasksAndStats(queryClient),
  });
}

export default function useBulkTaskActions() {
  const complete = useBulkMutation(taskService.bulkComplete);
  const remove = useBulkMutation(taskService.bulkDelete);
  const snooze = useBulkMutation(({ target, preset, day }: SnoozeRequest) =>
    taskService.bulkSnooze(target, {
      preset,
      day,
      zoneName: getZoneName(),
    }),
  );
  const schedule = useBulkMutation(({ target, preset, day }: SnoozeRequest) =>
    taskService.bulkSchedule(target, {
      preset,
      day,
      zoneName: getZoneName(),
    }),
  );
  const setPriority = useBulkMutation(({ target, priority }: PriorityRequest) =>
    taskService.bulkPriority(target, priority),
  );
  const move = useBulkMutation(({ target, status }: MoveRequest) =>
    taskService.bulkMove(target, status),
  );

  return { complete, remove, snooze, schedule, setPriority, move };
}
