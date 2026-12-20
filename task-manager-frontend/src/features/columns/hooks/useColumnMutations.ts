import { useMutation, useQueryClient } from "@tanstack/react-query";
import { refreshTasksAndStats } from "../../tasks/hooks/refreshTasksAndStats";
import { columnService } from "../api";
import type { ColumnInput, DeleteChoice, ProjectColumn } from "../types";
import { columnsKey } from "./useColumns";

export function useCreateColumn(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ColumnInput) => columnService.create(projectId, input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: columnsKey(projectId) }),
  });
}

export function useUpdateColumn(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: Partial<ColumnInput> }) =>
      columnService.update(id, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: columnsKey(projectId) });
      await queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useDeleteColumn(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, choice }: { id: number; choice: DeleteChoice }) =>
      columnService.delete(id, choice),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: columnsKey(projectId) });
      refreshTasksAndStats(queryClient);
    },
  });
}

interface ReorderRequest {
  projectId: number;
  columnIds: number[];
}

export function useReorderColumns() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, columnIds }: ReorderRequest) =>
      columnService.reorder(projectId, columnIds),
    onMutate: ({ projectId, columnIds }) => {
      const key = columnsKey(projectId);
      const before = queryClient.getQueryData<ProjectColumn[]>(key);
      queryClient.setQueryData<ProjectColumn[]>(
        key,
        (columns) =>
          columns &&
          columnIds.flatMap((id) =>
            columns.filter((column) => column.id === id),
          ),
      );
      return { before };
    },
    onError: (_error, { projectId }, context) =>
      queryClient.setQueryData(columnsKey(projectId), context?.before),
    onSettled: (_data, _error, { projectId }) =>
      queryClient.invalidateQueries({ queryKey: columnsKey(projectId) }),
  });
}
