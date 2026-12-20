import type { InfiniteData, QueryClient } from "@tanstack/react-query";

import type { GetTaskResult } from "../tasks/api";
import type { TasksByColumn } from "./board";
import type { BoardColumn } from "./types";

/** The API params that make a task query one column of a board. */
export const columnCategoryParams = (
  projectId: number | null,
  status: string,
): Record<string, string> =>
  projectId === null
    ? { view: "inbox", status }
    : { project: String(projectId), status };

// A category query's key is ["tasks", "category", { params, ... }].
const categoryParamsOf = (queryKey: readonly unknown[]) => {
  const detail = queryKey[2];
  if (typeof detail !== "object" || detail === null || !("params" in detail)) {
    return null;
  }
  return detail.params;
};

/** The tasks each column has loaded so far, read from the query cache. */
export function readBoardGroups(
  queryClient: QueryClient,
  projectId: number | null,
  columns: readonly BoardColumn[],
): TasksByColumn {
  const cached = queryClient.getQueriesData<InfiniteData<GetTaskResult>>({
    queryKey: ["tasks", "category"],
    type: "active",
  });

  return new Map(
    columns.map(({ name }) => {
      const wanted = JSON.stringify(columnCategoryParams(projectId, name));
      const match = cached.find(
        ([queryKey]) => JSON.stringify(categoryParamsOf(queryKey)) === wanted,
      );
      return [name, match?.[1]?.pages.flatMap((page) => page.tasks) ?? []];
    }),
  );
}
