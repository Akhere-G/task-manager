import { useState } from "react";

import TaskBatchDialog from "../../tasks/components/TaskBatchDialog";
import {
  useReviewActions,
  type ScheduleChoice,
} from "../hooks/useReviewActions";
import { useReviewSection } from "../hooks/useReviewSection";
import { moreTasksOf } from "../moreTasks";
import { ReviewSection } from "./ReviewSection";

const SCHEDULE_CHOICES = [
  { value: "today", name: "Today" },
  { value: "tomorrow", name: "Tomorrow" },
  { value: "next_week", name: "Next week" },
] as const satisfies readonly { value: ScheduleChoice; name: string }[];

export function StaleSection() {
  const feed = useReviewSection("stale");
  const { schedule, deleteAll, isPending } = useReviewActions();
  const [isScheduling, setIsScheduling] = useState(false);
  const deleteLabel =
    feed.total > feed.tasks.length
      ? `Delete ${feed.tasks.length}`
      : "Delete all";

  return (
    <>
      <ReviewSection
        title="Stale in the Inbox"
        feed={feed}
        emptyMessage="Nothing stale"
        actions={
          <>
            <button
              type="button"
              className="btn-secondary text-sm"
              onClick={() => setIsScheduling(true)}
            >
              Schedule
            </button>
            <button
              type="button"
              className="btn-secondary text-sm text-failure"
              disabled={isPending}
              onClick={() => void deleteAll(feed.tasks)}
            >
              {deleteLabel}
            </button>
          </>
        }
      />
      {isScheduling && (
        <TaskBatchDialog
          title="Schedule stale tasks"
          tasks={feed.tasks}
          more={moreTasksOf(feed)}
          verb="Schedule"
          choiceLabel="Due"
          choices={SCHEDULE_CHOICES}
          isPending={isPending}
          onConfirm={async (tasks, choice) => {
            if (!choice) return;
            await schedule(tasks, choice);
            setIsScheduling(false);
          }}
          close={() => setIsScheduling(false)}
        />
      )}
    </>
  );
}
