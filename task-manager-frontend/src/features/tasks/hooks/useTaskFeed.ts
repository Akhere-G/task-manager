import {
  keepPreviousData,
  useInfiniteQuery,
  type QueryKey,
} from "@tanstack/react-query";
import { useMemo } from "react";

import type { GetTaskResult } from "../api";
import type { Task } from "../types";

const uniqueById = (tasks: Task[]) => [
  ...new Map(tasks.map((task) => [task.id, task])).values(),
];

interface TaskFeedOptions {
  queryKey: QueryKey;
  fetchPage: (page: number) => Promise<GetTaskResult>;
  enabled?: boolean;
}

export const useTaskFeed = ({
  queryKey,
  fetchPage,
  enabled = true,
}: TaskFeedOptions) => {
  const result = useInfiniteQuery({
    queryKey,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    getNextPageParam: (lastPage) =>
      lastPage.currentPage < lastPage.totalPages
        ? lastPage.currentPage + 1
        : undefined,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 5,
    enabled,
  });

  const pages = result.data?.pages;
  const tasks = useMemo(
    () => uniqueById((pages ?? []).flatMap((page) => page.tasks)),
    [pages],
  );
  const latest = pages?.at(-1);

  return {
    queryKey,
    tasks,
    total: latest?.totalTasks ?? 0,
    totalMinutes: latest?.totalMinutes ?? 0,
    hasNextPage: result.hasNextPage,
    fetchNextPage: result.fetchNextPage,
    isFetchingNextPage: result.isFetchingNextPage,
    isLoading: result.isLoading,
    isError: result.isError,
    refetch: result.refetch,
  };
};
