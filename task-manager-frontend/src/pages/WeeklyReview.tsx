import { PageHeader } from "../components/ui";
import { CompletedSection } from "../features/review/components/CompletedSection";
import { SlippedSection } from "../features/review/components/SlippedSection";
import { StaleSection } from "../features/review/components/StaleSection";
import { SummariseButton } from "../features/review/components/SummariseButton";
import { UpcomingSection } from "../features/review/components/UpcomingSection";
import { WeekSummary } from "../features/review/components/WeekSummary";
import { useWeekSummary } from "../features/review/hooks/useWeekSummary";
import TaskPopups from "../features/tasks/components/TaskPopups";

export default function WeeklyReview() {
  const summary = useWeekSummary();

  return (
    <section className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-4">
      <PageHeader
        title="Weekly review"
        actions={<SummariseButton summary={summary} />}
      />
      <WeekSummary summary={summary} />
      <CompletedSection />
      <SlippedSection />
      <UpcomingSection />
      <StaleSection />
      <TaskPopups />
    </section>
  );
}
