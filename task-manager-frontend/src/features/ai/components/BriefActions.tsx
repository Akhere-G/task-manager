import type { BriefAction } from "../briefActions";
import { BriefActionButton } from "./BriefActionButton";

interface BriefActionsProps {
  actions: BriefAction[];
  onDone?: (action: BriefAction) => void;
}

export function BriefActions({ actions, onDone }: BriefActionsProps) {
  if (actions.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="Suggested actions"
      className="mt-4 flex flex-wrap gap-2"
    >
      {actions.map((action) => (
        <BriefActionButton key={action.label} action={action} onDone={onDone} />
      ))}
    </div>
  );
}
