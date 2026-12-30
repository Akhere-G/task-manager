import { format, parseISO } from "date-fns";

import TaskList from "../../tasks/components/TaskList";
import type { Task } from "../../tasks/types";
import { formatTaskTotals } from "../../tasks/utils";
import { useUpcomingDays } from "../hooks/useUpcomingDays";

const DAY_KEY = "yyyy-MM-dd";

const tasksByDay = (tasks: Task[]) => {
  const days = new Map<string, Task[]>();
  for (const task of tasks) {
    if (!task.endAt) continue;
    const day = format(parseISO(task.endAt), DAY_KEY);
    days.set(day, [...(days.get(day) ?? []), task]);
  }
  return days;
};

interface UpcomingTasksProps {
  tasks: Task[];
}

export function UpcomingTasks({ tasks }: UpcomingTasksProps) {
  const { data: totals = [] } = useUpcomingDays();

  return [...tasksByDay(tasks)].map(([day, dayTasks]) => {
    const total = totals.find((entry) => entry.date === day);
    return (
      <section key={day} aria-label={format(parseISO(day), "EEEE d MMMM")}>
        <h3 className="flex justify-between gap-3 px-2 pb-1 pt-4 text-xs font-semibold text-text-main">
          {format(parseISO(day), "EEE d MMM")}
          {total && (
            <span className="font-normal text-text-sub tabular-nums">
              {formatTaskTotals(total.count, total.totalMinutes)}
            </span>
          )}
        </h3>
        <TaskList tasks={dayTasks} />
      </section>
    );
  });
}
