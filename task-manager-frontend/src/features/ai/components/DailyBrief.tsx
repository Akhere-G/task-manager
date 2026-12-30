import { RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import { ResponsiveDialog } from "../../../components/ui";
import { trackEvent } from "../../../services/analytics";
import { useGetDailyBrief, useRemoveBriefAction } from "../hooks";
import { BriefActions } from "./BriefActions";
import { BriefText } from "./BriefText";

const buttonClass = "btn-ghost flex items-center gap-1.5 text-sm text-brand";

function BriefModal({ onClose }: { onClose: () => void }) {
  const { data, isLoading, isError, refetch, isFetching } = useGetDailyBrief();
  const removeAction = useRemoveBriefAction();

  return (
    <ResponsiveDialog
      title="Daily brief"
      close={onClose}
      footer={
        <button
          type="button"
          aria-label="Reload daily brief"
          onClick={() => refetch()}
          disabled={isFetching}
          className="btn-secondary ml-auto flex items-center gap-1.5 text-sm"
        >
          <RefreshCw
            aria-hidden
            size={16}
            className={isFetching ? "animate-spin" : ""}
          />
          Refresh
        </button>
      }
    >
      {isLoading && <p className="text-text-sub">Writing your brief...</p>}
      {isError && <p className="text-failure">Error loading brief...</p>}
      {data?.brief && (
        <>
          <BriefText text={data.brief} />
          <BriefActions actions={data.actions} onDone={removeAction} />
        </>
      )}
    </ResponsiveDialog>
  );
}

export default function DailyBrief() {
  const [isOpen, setIsOpen] = useState(false);

  const open = () => {
    setIsOpen(true);
    trackEvent("ai_daily_brief_viewed");
  };

  return (
    <>
      <button
        type="button"
        aria-label="Open daily brief"
        onClick={open}
        className={buttonClass}
      >
        <Sparkles aria-hidden size={16} fill="currentColor" />
        Brief
      </button>
      {isOpen && <BriefModal onClose={() => setIsOpen(false)} />}
    </>
  );
}
