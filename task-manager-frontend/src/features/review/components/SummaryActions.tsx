import { useState } from "react";

import type { BriefAction } from "../../ai/briefActions";
import { SummaryActionDialog } from "./SummaryActionDialog";

interface SummaryActionsProps {
  actions: BriefAction[];
}

export function SummaryActions({ actions }: SummaryActionsProps) {
  const [open, setOpen] = useState<BriefAction | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const shown = actions.filter((action) => !done.includes(action.label));

  if (shown.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="Suggested actions"
      className="mt-4 flex flex-wrap gap-2"
    >
      {shown.map((action) => (
        <button
          key={action.label}
          type="button"
          onClick={() => setOpen(action)}
          className="btn-secondary text-sm"
        >
          {action.label}
        </button>
      ))}
      {open && (
        <SummaryActionDialog
          action={open}
          onDone={() => setDone((current) => [...current, open.label])}
          close={() => setOpen(null)}
        />
      )}
    </div>
  );
}
