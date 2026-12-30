import { useState } from "react";

import TaskBatchDialog from "../../tasks/components/TaskBatchDialog";
import { SNOOZE_CHOICES } from "../../tasks/snoozeChoices";
import { useReviewActions } from "../hooks/useReviewActions";
import { useReviewSection } from "../hooks/useReviewSection";
import { moreTasksOf } from "../moreTasks";
import { ReviewSection } from "./ReviewSection";

export function SlippedSection() {
  const feed = useReviewSection("slipped");
  const { reschedule, isPending } = useReviewActions();
  const [isRescheduling, setIsRescheduling] = useState(false);

  return (
    <>
      <ReviewSection
        title="Slipped"
        feed={feed}
        emptyMessage="Nothing slipped"
        isUrgent
        actions={
          <button
            type="button"
            className="btn-secondary text-sm"
            onClick={() => setIsRescheduling(true)}
          >
            Reschedule
          </button>
        }
      />
      {isRescheduling && (
        <TaskBatchDialog
          title="Reschedule slipped tasks"
          tasks={feed.tasks}
          more={moreTasksOf(feed)}
          verb="Reschedule"
          choiceLabel="Move to"
          choices={SNOOZE_CHOICES}
          isPending={isPending}
          onConfirm={async (tasks, choice, day) => {
            if (!choice) return;
            await reschedule(tasks, choice, day);
            setIsRescheduling(false);
          }}
          close={() => setIsRescheduling(false)}
        />
      )}
    </>
  );
}
