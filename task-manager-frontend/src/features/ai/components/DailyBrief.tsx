import { RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { ResponsiveDialog } from "../../../components/ui";
import { trackEvent } from "../../../services/analytics";
import { useGetDailyBrief } from "../hooks";
import { BriefActions } from "./BriefActions";

const buttonClass = "btn-ghost flex items-center gap-1.5 text-sm text-brand";

function BriefModal({ onClose }: { onClose: () => void }) {
  const { data, dataUpdatedAt, isLoading, isError, refetch, isFetching } =
    useGetDailyBrief();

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
          <div className="daily-brief">
            <ReactMarkdown
              allowedElements={["h1", "h2", "h3", "h4", "p", "strong"]}
            >
              {data.brief}
            </ReactMarkdown>
          </div>
          <BriefActions key={dataUpdatedAt} actions={data.actions} />
        </>
      )}
    </ResponsiveDialog>
  );
}

export default function DailyBrief() {
  const { data, isLoading, isError } = useGetDailyBrief();
  const [isOpen, setIsOpen] = useState(false);

  const hasNothingToShow = !isLoading && !isError && !data?.brief;
  if (hasNothingToShow) return null;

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
