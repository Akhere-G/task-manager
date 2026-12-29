import { Sparkles } from "lucide-react";
import { getApiErrorMessage } from "../../../utils/errors";
import { BriefActions } from "../../ai/components/BriefActions";
import { BriefText } from "../../ai/components/BriefText";
import { useWeekSummary } from "../hooks/useWeekSummary";

export function WeekSummary() {
  const { mutate, data, error, isPending, submittedAt } = useWeekSummary();

  return (
    <div className="flex flex-col items-start gap-3">
      <button
        type="button"
        onClick={() => mutate()}
        disabled={isPending}
        className="btn-secondary flex items-center gap-1.5 text-sm"
      >
        <Sparkles aria-hidden size={16} />
        Summarise my week
      </button>
      {error && (
        <p role="alert" className="text-sm text-failure">
          {getApiErrorMessage(error, "Could not summarise your week")}
        </p>
      )}
      {data && (
        <div className="card w-full rounded-lg">
          <BriefText text={data.summary} />
          <BriefActions key={submittedAt} actions={data.actions} />
        </div>
      )}
    </div>
  );
}
