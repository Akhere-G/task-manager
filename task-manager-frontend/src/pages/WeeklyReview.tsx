import { format, parseISO } from "date-fns";
import { ErrorState, LoadingState, PageHeader } from "../components/ui";
import { ReviewSection } from "../features/review/components/ReviewSection";
import { WeekSummary } from "../features/review/components/WeekSummary";
import { useReviewActions } from "../features/review/hooks/useReviewActions";
import { useWeeklyReview } from "../features/review/hooks/useWeeklyReview";
import TaskPopups from "../features/tasks/components/TaskPopups";
import { formatTaskTotals } from "../features/tasks/utils";

export default function WeeklyReview() {
  const { data, isError, refetch } = useWeeklyReview();
  const { moveToNextWeek, deleteAll } = useReviewActions();

  let content = <LoadingState loadMessage="Getting your week..." />;
  if (data) {
    content = (
      <>
        <WeekSummary />
        <ReviewSection
          title="Completed in the last 7 days"
          tasks={data.completed}
          total={data.completedTotal}
          emptyMessage="Nothing completed"
        />
        <ReviewSection
          title="Slipped"
          tasks={data.slipped}
          total={data.slippedTotal}
          emptyMessage="Nothing slipped"
          action={{
            label: "Move all to next week",
            run: () => moveToNextWeek(data.slippedAll),
          }}
        />
        <ReviewSection
          title="Next 7 days"
          tasks={data.upcoming}
          total={data.upcomingTotal}
          emptyMessage="Nothing coming up"
        >
          <ul className="flex flex-wrap gap-x-4 gap-y-1 px-2 py-2 text-xs text-text-sub tabular-nums">
            {data.upcomingByDay
              .filter((day) => day.count > 0)
              .map((day) => (
                <li key={day.date}>
                  {format(parseISO(day.date), "EEE d MMM")} ·{" "}
                  {formatTaskTotals(day.count, day.totalMinutes)}
                </li>
              ))}
          </ul>
        </ReviewSection>
        <ReviewSection
          title="Stale in the Inbox"
          tasks={data.staleInbox}
          total={data.staleInboxTotal}
          emptyMessage="Nothing stale"
          action={{
            label:
              data.staleInboxTotal > data.staleInbox.length
                ? `Delete ${data.staleInbox.length}`
                : "Delete all",
            run: () => deleteAll(data.staleInbox),
          }}
        />
      </>
    );
  } else if (isError) {
    content = (
      <ErrorState
        error="Could not get your weekly review"
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <section className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-4">
      <PageHeader title="Weekly review" />
      {content}
      <TaskPopups />
    </section>
  );
}
