import { RotateCcw } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
} from "../components/ui";
import ProjectLabel from "../features/projects/ProjectLabel";
import useRestoreTask from "../features/tasks/hooks/useRestoreTask";
import useTrash from "../features/tasks/hooks/useTrash";
import { daysUntilPurge, formatDateRelative } from "../features/tasks/utils";
import type { TrashedTask } from "../features/tasks/types";

function daysLeftLabel(task: TrashedTask) {
  const days = daysUntilPurge(task.purgeAt);
  if (days === 0) return "Removed soon";
  return `${days} ${days === 1 ? "day" : "days"} left`;
}

export default function Trash() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const { data, isLoading, isError } = useTrash(page);
  const restore = useRestoreTask();

  const tasks = data?.tasks ?? [];

  let content = <EmptyState searchMessage="Trash is empty." />;
  if (isError) {
    content = <ErrorState error="Could not get deleted tasks" />;
  } else if (isLoading) {
    content = <LoadingState loadMessage="Getting deleted tasks..." />;
  } else if (tasks.length > 0) {
    content = (
      <ul className="divide-y divide-border border-y border-border">
        {tasks.map((task) => (
          <li key={task.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium text-text-main">
                {task.title}
              </span>
              <span className="flex flex-wrap gap-x-2 text-xs text-text-sub">
                <ProjectLabel projectId={task.projectId} />
                <span>Deleted {formatDateRelative(task.deletedAt)}</span>
              </span>
            </div>
            <span className="text-xs tabular-nums text-text-sub">
              {daysLeftLabel(task)}
            </span>
            <button
              className="btn-secondary flex items-center gap-1.5"
              aria-label={`Restore task ${task.title}`}
              disabled={restore.isPending}
              onClick={() => restore.mutate(task.id)}
            >
              <RotateCcw size={14} aria-hidden /> Restore
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-4">
      <PageHeader title="Trash" count={data?.totalTasks ?? 0} />
      <p className="text-sm text-text-sub">
        Deleted tasks can be restored for 30 days.
      </p>
      {content}
      <Pagination
        currentPage={page}
        totalItems={data?.totalTasks ?? 0}
        totalPages={data?.totalPages ?? 0}
        setPage={(next) => setSearchParams({ page: String(next) })}
        scrollUpOnNavigate
      />
    </section>
  );
}
