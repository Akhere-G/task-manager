import { Sparkles } from "lucide-react";

import type { useWeekSummary } from "../hooks/useWeekSummary";

interface SummariseButtonProps {
  summary: ReturnType<typeof useWeekSummary>;
}

export function SummariseButton({ summary }: SummariseButtonProps) {
  return (
    <button
      type="button"
      onClick={() => summary.mutate()}
      disabled={summary.isPending}
      className="btn-secondary flex items-center gap-1.5 text-sm"
    >
      <Sparkles aria-hidden size={16} />
      {summary.isPending ? "Summarising…" : "Summarise my week"}
    </button>
  );
}
