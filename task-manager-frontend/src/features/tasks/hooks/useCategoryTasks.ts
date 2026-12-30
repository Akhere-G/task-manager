import { taskService } from "../api";
import {
  CATEGORY_PAGE_SIZE,
  buildCategoryParams,
  type CategoryQuery,
} from "../taskParams";
import { useTaskFeed } from "./useTaskFeed";

export { CATEGORY_PAGE_SIZE };

interface UseCategoryTasksProps extends CategoryQuery {
  enabled?: boolean;
}

export const categoryTasksKey = ({
  filters,
  overrides = {},
  search,
  view,
  params = {},
}: CategoryQuery) => [
  "tasks",
  "category",
  {
    categoryFilters: { ...filters, ...overrides, search },
    search,
    view,
    params,
  },
];

export const useCategoryTasks = ({
  enabled = true,
  ...query
}: UseCategoryTasksProps) =>
  useTaskFeed({
    queryKey: categoryTasksKey(query),
    fetchPage: (page) => taskService.getAll(buildCategoryParams(query, page)),
    enabled,
  });
