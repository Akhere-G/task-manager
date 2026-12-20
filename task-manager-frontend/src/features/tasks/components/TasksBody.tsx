import { useNavigate } from "react-router-dom";
import { EmptyState } from "../../../components/ui";
import KanbanBoard from "../../columns/components/KanbanBoard";
import type { TaskFilters } from "../taskParams";
import type { Task } from "../types";
import type { TaskLayout, TaskView } from "../views";
import EisenhowerMatrix from "./EisenhowerMatrix";
import GroupedTaskList from "./GroupedTaskList";
import TaskCalendar from "./TaskCalendar";

interface TasksBodyProps {
  layout: TaskLayout;
  filters: TaskFilters;
  search: string;
  view: TaskView;
  projectId: number | null;
  calendarTasks: Task[];
  isLoadingCalendarTasks: boolean;
  totalTasks: number;
  isInbox: boolean;
  hasFilters: boolean;
  resetFilters: () => void;
  currentDate: string;
  setCurrentDate: (date: Date) => void;
}

export default function TasksBody({
  layout,
  filters,
  search,
  view,
  projectId,
  calendarTasks,
  isLoadingCalendarTasks,
  totalTasks,
  isInbox,
  hasFilters,
  resetFilters,
  currentDate,
  setCurrentDate,
}: TasksBodyProps) {
  const navigate = useNavigate();

  if (layout === "calendar") {
    return (
      <TaskCalendar
        tasks={calendarTasks}
        isLoadingTasks={isLoadingCalendarTasks}
        currentDate={new Date(currentDate)}
        setCurrentDate={setCurrentDate}
      />
    );
  }
  if (layout === "kanban") {
    if (projectId === null && view !== "inbox") {
      return <EmptyState searchMessage="Select a project to see its board." />;
    }
    return (
      <KanbanBoard
        projectId={projectId}
        filters={filters}
        search={search}
        view={view}
      />
    );
  }
  if (layout === "matrix") {
    return <EisenhowerMatrix filters={filters} search={search} view={view} />;
  }
  if (totalTasks === 0) {
    if (hasFilters) {
      return (
        <EmptyState
          searchMessage="No tasks match your filters."
          action={{ label: "Clear filters", onClick: resetFilters }}
        />
      );
    }
    const emptyListMessage = projectId
      ? "This project has no tasks yet."
      : "You have no tasks yet.";
    return (
      <EmptyState
        searchMessage={
          isInbox
            ? "Your inbox is empty. Capture something above."
            : emptyListMessage
        }
        action={{ label: "Add task", onClick: () => navigate("/addtask") }}
      />
    );
  }
  const isManualOrder = filters.sortBy === "manual" && filters.order === "asc";
  return (
    <GroupedTaskList
      query={{ filters, search, view }}
      sortable={isManualOrder}
    />
  );
}
