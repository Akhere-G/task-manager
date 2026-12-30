import { useQueries } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import type { BriefAction } from "../../ai/briefActions";
import { useRunBriefAction } from "../../ai/hooks";
import type { RunnableAction } from "../../ai/hooks/useRunBriefAction";
import { taskService } from "../../tasks/api";
import TaskBatchDialog from "../../tasks/components/TaskBatchDialog";
import { SNOOZE_CHOICES, type SnoozeChoice } from "../../tasks/snoozeChoices";
import type { Task } from "../../tasks/types";

const VERBS = {
  snooze: "Snooze",
  priority: "Set priority",
  breakdown: "Break down",
  focus: "Start focus",
} as const;

const taskPaths = { breakdown: "breakdown", focus: "pomodoro" } as const;

const isRunnable = (action: BriefAction): action is RunnableAction =>
  action.kind === "snooze" || action.kind === "priority";

interface SummaryActionDialogProps {
  action: BriefAction;
  onDone: () => void;
  close: () => void;
}

export function SummaryActionDialog({
  action,
  onDone,
  close,
}: SummaryActionDialogProps) {
  const navigate = useNavigate();
  const { run, isPending } = useRunBriefAction();
  const tasks = useQueries({
    queries: action.taskIds.map((id) => ({
      queryKey: ["tasks", { id }],
      queryFn: () => taskService.getById(id),
    })),
    combine: (results) =>
      results.flatMap((result) => (result.data ? [result.data] : [])),
  });

  const confirm = async (
    selected: Task[],
    choice: SnoozeChoice | null,
    day: string,
  ) => {
    if (!isRunnable(action)) {
      navigate(`/${taskPaths[action.kind]}/${action.taskIds[0]}`);
      return;
    }
    const chosen = { ...action, taskIds: selected.map((task) => task.id) };
    const snooze =
      action.kind === "snooze" && choice
        ? { preset: choice, day: day || undefined }
        : undefined;
    if (await run(chosen, snooze)) {
      onDone();
      close();
    }
  };

  return (
    <TaskBatchDialog
      title={action.label}
      tasks={tasks}
      verb={VERBS[action.kind]}
      isPending={isPending || tasks.length < action.taskIds.length}
      onConfirm={confirm}
      close={close}
      {...(action.kind === "snooze" && {
        choiceLabel: "Snooze until",
        choices: SNOOZE_CHOICES,
        initialChoice: action.preset,
      })}
    >
      <p className="text-sm text-text-sub">Suggested by your weekly summary.</p>
    </TaskBatchDialog>
  );
}
