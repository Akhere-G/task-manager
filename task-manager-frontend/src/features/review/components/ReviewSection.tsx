import { useMutation } from "@tanstack/react-query";
import type { ReactNode } from "react";
import TaskList from "../../tasks/components/TaskList";
import type { Task } from "../../tasks/types";

interface ReviewSectionProps {
  title: string;
  tasks: Task[];
  total: number;
  emptyMessage: string;
  action?: { label: string; run: () => Promise<void> };
  children?: ReactNode;
}

export function ReviewSection({
  title,
  tasks,
  total,
  emptyMessage,
  action,
  children,
}: ReviewSectionProps) {
  const { mutate, isPending } = useMutation({
    mutationFn: async () => action?.run(),
  });
  const isEmpty = tasks.length === 0;

  return (
    <section aria-label={title} className="flex flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-1.5 pt-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-text-main">
          {title}
          <span className="font-normal text-text-sub tabular-nums">
            {total}
          </span>
        </h2>
        {action && !isEmpty && (
          <button
            type="button"
            onClick={() => mutate()}
            disabled={isPending}
            className="btn-secondary text-sm"
          >
            {action.label}
          </button>
        )}
      </div>
      {isEmpty ? (
        <p className="px-2 py-3 text-sm text-text-sub">{emptyMessage}</p>
      ) : (
        <>
          {children}
          <TaskList tasks={tasks} />
          {total > tasks.length && (
            <p className="px-2 pt-1 text-[11px] text-text-sub">
              Showing {tasks.length} of {total}
            </p>
          )}
        </>
      )}
    </section>
  );
}
