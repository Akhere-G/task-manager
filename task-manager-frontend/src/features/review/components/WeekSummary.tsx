import { getApiErrorMessage } from "../../../utils/errors";
import { BriefText } from "../../ai/components/BriefText";
import type { useWeekSummary } from "../hooks/useWeekSummary";
import { SummaryActions } from "./SummaryActions";

interface WeekSummaryProps {
  summary: ReturnType<typeof useWeekSummary>;
}

export function WeekSummary({ summary }: WeekSummaryProps) {
  const { data, error, submittedAt } = summary;

  if (error) {
    return (
      <p role="alert" className="text-sm text-failure">
        {getApiErrorMessage(error, "Could not summarise your week")}
      </p>
    );
  }
  if (!data) return null;

  return (
    <div className="card w-full rounded-lg">
      <BriefText text={data.summary} />
      <SummaryActions key={submittedAt} actions={data.actions} />
    </div>
  );
}
