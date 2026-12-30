import { useReviewSection } from "../hooks/useReviewSection";
import { ReviewSection } from "./ReviewSection";
import { UpcomingTasks } from "./UpcomingTasks";

export function UpcomingSection() {
  const feed = useReviewSection("upcoming");

  return (
    <ReviewSection
      title="Next 7 days"
      feed={feed}
      emptyMessage="Nothing coming up"
    >
      <UpcomingTasks tasks={feed.tasks} />
    </ReviewSection>
  );
}
