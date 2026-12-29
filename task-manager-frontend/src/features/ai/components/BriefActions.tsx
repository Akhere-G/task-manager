import type { BriefAction } from "../briefActions";
import { BriefActionButton } from "./BriefActionButton";

export function BriefActions({ actions }: { actions: BriefAction[] }) {
  if (actions.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="Suggested actions"
      className="mt-4 flex flex-wrap gap-2"
    >
      {actions.map((action, index) => (
        <BriefActionButton key={index} action={action} />
      ))}
    </div>
  );
}
