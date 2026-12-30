import { useState, type ReactNode } from "react";

import ButtonGroup from "../../../components/ui/ButtonGroup";
import CategoryFooter from "../../../components/ui/CategoryFooter";
import FormInput from "../../../components/ui/FormInput";
import { ResponsiveDialog } from "../../../components/ui/ResponsiveDialog";
import ScrollFeed from "../../../components/ui/ScrollFeed";
import type { Task } from "../types";
import TaskTime from "./TaskTime";

export interface BatchChoice<Choice extends string> {
  value: Choice;
  name: string;
}

interface MoreTasks {
  total: number;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
}

interface TaskBatchDialogProps<Choice extends string> {
  title: string;
  tasks: Task[];
  verb: string;
  isPending: boolean;
  onConfirm: (tasks: Task[], choice: Choice | null, day: string) => void;
  close: () => void;
  choiceLabel?: string;
  choices?: readonly BatchChoice<Choice>[];
  initialChoice?: Choice;
  more?: MoreTasks;
  children?: ReactNode;
}

export default function TaskBatchDialog<Choice extends string>({
  title,
  tasks,
  verb,
  isPending,
  onConfirm,
  close,
  choiceLabel = "",
  choices = [],
  initialChoice,
  more,
  children,
}: TaskBatchDialogProps<Choice>) {
  const [deselected, setDeselected] = useState<number[]>([]);
  const [choice, setChoice] = useState<Choice | null>(
    initialChoice ?? choices[0]?.value ?? null,
  );
  const [day, setDay] = useState("");
  const canSelect = tasks.length > 1;
  const selected = tasks.filter((task) => !deselected.includes(task.id));
  const needsDay = choice === "date";
  const toggle = (id: number) =>
    setDeselected((current) =>
      current.includes(id)
        ? current.filter((other) => other !== id)
        : [...current, id],
    );
  const pickChoice = (value: string) => {
    const picked = choices.find((option) => option.value === value);
    if (picked) setChoice(picked.value);
  };

  const list = (
    <ul className="border-t">
      {tasks.map((task) => (
        <li key={task.id} className="border-b">
          <label className="flex min-h-12 items-center gap-3 px-2 py-1.5">
            {canSelect && (
              <input
                type="checkbox"
                aria-label={`Include ${task.title}`}
                checked={!deselected.includes(task.id)}
                onChange={() => toggle(task.id)}
              />
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-sm font-medium wrap-break-word">
                {task.title}
              </span>
              <TaskTime task={task} />
            </span>
          </label>
        </li>
      ))}
    </ul>
  );

  return (
    <ResponsiveDialog
      title={title}
      close={close}
      handleConfirm={() => onConfirm(selected, choice, day)}
      confirmDisabled={isPending || selected.length === 0 || (needsDay && !day)}
      actionText={
        selected.length > 1 ? `${verb} ${selected.length} tasks` : verb
      }
      actionButtonVariant="primary"
    >
      <div className="flex flex-col gap-4">
        {children}
        <section aria-label="Tasks" className="flex flex-col gap-2">
          <h3 className="text-sm font-bold">
            {canSelect
              ? `${selected.length} of ${tasks.length} tasks selected`
              : "Task"}
          </h3>
          {more ? (
            <>
              <ScrollFeed
                isLoading={false}
                isEmpty={false}
                hasNextPage={more.hasNextPage}
                isFetchingNextPage={more.isFetchingNextPage}
                fetchNextPage={more.fetchNextPage}
                emptyMessage={null}
                className="max-h-60"
              >
                {list}
              </ScrollFeed>
              <CategoryFooter shown={tasks.length} total={more.total} />
            </>
          ) : (
            list
          )}
        </section>
        {choices.length > 0 && choice && (
          <ButtonGroup
            label={choiceLabel}
            value={choice}
            options={[...choices]}
            onChange={pickChoice}
          />
        )}
        {needsDay && (
          <FormInput
            label="Date"
            name="day"
            type="date"
            value={day}
            handleChange={(event) => setDay(event.target.value)}
          />
        )}
      </div>
    </ResponsiveDialog>
  );
}
