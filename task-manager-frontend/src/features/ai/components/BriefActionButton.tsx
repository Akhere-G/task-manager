import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { BriefAction } from "../briefActions";
import { useRunBriefAction } from "../hooks";

const taskPaths = { breakdown: "breakdown", focus: "pomodoro" } as const;

interface BriefActionButtonProps {
  action: BriefAction;
  onDone?: (action: BriefAction) => void;
}

export function BriefActionButton({ action, onDone }: BriefActionButtonProps) {
  const navigate = useNavigate();
  const { run, isPending } = useRunBriefAction();
  const [isDone, setIsDone] = useState(false);

  if (isDone) return null;

  const handleClick = async () => {
    if (action.kind === "snooze" || action.kind === "priority") {
      if (await run(action)) {
        setIsDone(true);
        onDone?.(action);
      }
    } else {
      navigate(`/${taskPaths[action.kind]}/${action.taskIds[0]}`);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      className="btn-secondary text-sm"
    >
      {action.label}
    </button>
  );
}
