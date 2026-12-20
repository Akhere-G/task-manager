import { Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ErrorState, LoadingState } from "../components/ui";
import { TasksToolbar } from "../features/tasks/components";
import { BulkActionBar } from "../features/tasks/components/BulkActionBar";
import TasksBody from "../features/tasks/components/TasksBody";
import QuickCapture from "../features/tasks/components/QuickCapture";
import TaskPopups from "../features/tasks/components/TaskPopups";
import useProjects from "../features/projects/hooks/useProjects";
import { useTasks } from "../features/tasks/hooks/useTasks";
import { findActiveFilters } from "../features/tasks/activeFilters";
import { tasksTitle } from "../features/tasks/utils";
import { SelectionProvider } from "../features/tasks/selection/SelectionProvider";

export default function TasksPage() {
  const {
    data,
    isLoading,
    error,
    isStale,
    isPlaceholderData,
    isSearching,
    refetch,
    filters,
    search,
    view,
    layout,
    selectLayout,
    resetFilters,
    updateFilters,
  } = useTasks();
  const navigate = useNavigate();
  const { data: projects = [] } = useProjects();

  const tasks = data?.tasks ?? [];
  const projectId = filters.project ? Number(filters.project) : null;
  const projectName =
    projects.find((project) => project.id === projectId)?.name ?? null;
  const isCalendar = layout === "calendar";
  const isKanban = layout === "kanban";
  const hasTasks = tasks.length > 0;
  const canFilterCompleted = !["list", "kanban"].includes(layout);
  const hasFilters =
    filters.search.trim() !== "" ||
    findActiveFilters(filters, [], canFilterCompleted).length > 0;

  let content = (
    <TasksBody
      layout={layout}
      filters={filters}
      search={search}
      view={view}
      projectId={projectId}
      calendarTasks={tasks}
      isLoadingCalendarTasks={isPlaceholderData}
      totalTasks={data?.totalTasks ?? 0}
      isInbox={view === "inbox" && !isSearching}
      hasFilters={hasFilters}
      resetFilters={resetFilters}
      currentDate={filters.currentDate}
      setCurrentDate={(date) =>
        updateFilters("currentDate", date.toISOString())
      }
    />
  );
  if (error) {
    content = <ErrorState error={error} onRetry={() => void refetch()} />;
  } else if (isLoading && !hasTasks) {
    content = <LoadingState loadMessage="Getting tasks..." />;
  }

  return (
    <SelectionProvider scope={JSON.stringify([layout, view, filters, search])}>
      <section className="flex min-h-full min-w-0 flex-col gap-3">
        <TasksToolbar
          title={tasksTitle(view, projectName)}
          totalTasks={data?.totalTasks ?? 0}
          filters={filters}
          updateFilters={updateFilters}
          resetFilters={resetFilters}
          layout={layout}
          hasBoard={projectId !== null || view === "inbox"}
          onSelectLayout={selectLayout}
          sortable={!isCalendar && !isKanban}
          canFilterCompleted={canFilterCompleted}
        />
        {view === "inbox" && <QuickCapture />}

        <section
          className={`min-w-0 transition-opacity duration-150 ${isStale ? "opacity-75" : "opacity-100"}`}
        >
          {content}
        </section>

        <TaskPopups />
        <BulkActionBar />

        <button
          aria-label="Add new task"
          className="z-1 fixed bottom-5 right-5 btn-primary rounded-full w-15 h-15 flex items-center justify-center md:hidden"
          onClick={() =>
            navigate("/addtask", {
              state: isCalendar
                ? { currentDate: filters.currentDate }
                : undefined,
            })
          }
        >
          <Plus size={40} />
        </button>
      </section>
    </SelectionProvider>
  );
}
