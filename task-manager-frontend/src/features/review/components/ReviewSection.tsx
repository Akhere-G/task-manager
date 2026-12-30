import { useState, type ReactNode } from "react";

import CategoryFooter from "../../../components/ui/CategoryFooter";
import ScrollFeed from "../../../components/ui/ScrollFeed";
import TaskGroupHeader from "../../tasks/components/TaskGroupHeader";
import TaskList from "../../tasks/components/TaskList";
import type { ReviewFeed } from "../hooks/useReviewSection";

interface ReviewSectionProps {
  title: string;
  feed: ReviewFeed;
  emptyMessage: string;
  isUrgent?: boolean;
  actions?: ReactNode;
  children?: ReactNode;
}

export function ReviewSection({
  title,
  feed,
  emptyMessage,
  isUrgent = false,
  actions,
  children,
}: ReviewSectionProps) {
  const [isOpen, setIsOpen] = useState(true);
  const hasTasks = feed.tasks.length > 0;

  return (
    <section aria-label={title} className="flex flex-col">
      <TaskGroupHeader
        title={title}
        count={feed.total}
        totalMinutes={feed.totalMinutes}
        isUrgent={isUrgent}
        isOpen={isOpen}
        onToggle={() => setIsOpen(!isOpen)}
        actions={hasTasks ? actions : undefined}
      />
      {isOpen && feed.isError && !hasTasks && (
        <div role="alert" className="flex items-center gap-3 px-2 py-3 text-sm">
          <span className="text-failure">Could not load {title}</span>
          <button
            type="button"
            className="btn-secondary text-sm"
            onClick={() => void feed.refetch()}
          >
            Try again
          </button>
        </div>
      )}
      {isOpen && !feed.isError && !feed.isLoading && !hasTasks && (
        <p className="px-2 py-3 text-sm text-text-sub">{emptyMessage}</p>
      )}
      {isOpen && (feed.isLoading || hasTasks) && (
        <>
          <ScrollFeed
            isLoading={feed.isLoading}
            isEmpty={!hasTasks}
            hasNextPage={feed.hasNextPage}
            isFetchingNextPage={feed.isFetchingNextPage}
            fetchNextPage={feed.fetchNextPage}
            emptyMessage={null}
            className="max-h-[28rem]"
          >
            {children ?? <TaskList tasks={feed.tasks} />}
          </ScrollFeed>
          {feed.isError && (
            <p role="alert" className="px-2 text-sm text-failure">
              Could not load more tasks
            </p>
          )}
          {hasTasks && (
            <CategoryFooter
              shown={feed.tasks.length}
              total={feed.total}
              label={`in ${title}`}
              className="px-2 pt-1"
            />
          )}
        </>
      )}
    </section>
  );
}
