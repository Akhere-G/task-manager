import { useReviewSection } from "../hooks/useReviewSection";
import { ReviewSection } from "./ReviewSection";

export function CompletedSection() {
  const feed = useReviewSection("completed");

  return (
    <ReviewSection
      title="Completed in the last 7 days"
      feed={feed}
      emptyMessage="Nothing completed"
    />
  );
}
