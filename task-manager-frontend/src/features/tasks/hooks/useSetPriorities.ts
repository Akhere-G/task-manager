import { useMutation, useQueryClient } from "@tanstack/react-query";

import { taskService } from "../api";
import type { Priority } from "../types";
import { refreshTasksAndStats } from "./refreshTasksAndStats";

export interface PriorityChange {
  id: number;
  priority: Priority;
}

const groupIdsByPriority = (changes: PriorityChange[]) => {
  const groups = new Map<Priority, number[]>();
  for (const { id, priority } of changes) {
    groups.set(priority, [...(groups.get(priority) ?? []), id]);
  }
  return groups;
};

export default function useSetPriorities() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (changes: PriorityChange[]) =>
      Promise.all(
        [...groupIdsByPriority(changes)].map(([priority, ids]) =>
          taskService.bulkPriority({ ids }, priority),
        ),
      ),
    onSettled: () => refreshTasksAndStats(queryClient),
  });
}
