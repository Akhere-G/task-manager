import { Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ErrorState, LoadingState } from "../components/ui";
import { DailyBrief } from "../features/ai/components";
import { TasksHeader } from "../features/tasks/components";
import LayoutToggle from "../features/tasks/components/LayoutToggle";
import { BulkActionBar } from "../features/tasks/components/BulkActionBar";
import TasksBody from "../features/tasks/components/TasksBody";
import QuickCapture from "../features/tasks/components/QuickCapture";
import TaskPopups from "../features/tasks/components/TaskPopups";
import TasksSidebar from "../features/tasks/components/TasksSidebar";
import { useTasks } from "../features/tasks/hooks/useTasks";
import { SelectionProvider } from "../features/tasks/selection/SelectionProvider";

export default function TasksPage() {
  const {
    data,
    isLoading,
    error,
    isStale,
    isPlaceholderData,
    isSearching,
    filters,
    search,
    view,
    layout,
    selectInbox,
    selectProject,
    selectLayout,
    resetFilters,
    updateFilters,
  } = useTasks();
  const navigate = useNavigate();

  const tasks = data?.tasks ?? [];
  const projectId = filters.project ? Number(filters.project) : null;
  const isCalendar = layout === "calendar";
  const isKanban = layout === "kanban";
  const hasTasks = tasks.length > 0;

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
      currentDate={filters.currentDate}
      setCurrentDate={(date) =>
        updateFilters("currentDate", date.toISOString())
      }
    />
  );
  if (error) {
    content = <ErrorState error={error} />;
  } else if (isLoading && !hasTasks) {
    content = <LoadingState loadMessage="Getting tasks..." />;
  }

  return (
    <SelectionProvider scope={JSON.stringify([layout, view, filters, search])}>
      <section className="flex min-h-full min-w-0 flex-col gap-3">
        <TasksHeader
          filters={filters}
          resetFilters={resetFilters}
          totalTasks={data?.totalTasks ?? 0}
          updateFilters={updateFilters}
          sortable={!isCalendar && !isKanban}
          canFilterCompleted={!["list", "kanban"].includes(layout)}
        />
        <div className="grid grid-cols-[auto_1fr] items-start gap-3 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-x-6">
          <div className="md:row-span-2 md:self-baseline">
            <TasksSidebar
              view={view}
              project={filters.project}
              onSelectInbox={selectInbox}
              onSelectProject={selectProject}
            />
          </div>
          <div className="mr-2 overflow-y-scroll max-w-full justify-self-end md:mr-0 md:col-start-2 md:row-start-1 md:self-baseline">
            <LayoutToggle
              layout={layout}
              hasProject={projectId !== null}
              onSelect={selectLayout}
            >
              <DailyBrief />
            </LayoutToggle>
          </div>
          <div className="col-span-2 flex min-w-0 flex-col gap-3 md:col-span-1 md:col-start-2 md:row-start-1 md:translate-y-12 md:pb-12">
            {view === "inbox" && <QuickCapture />}

            <section
              className={`transition-opacity duration-150 -row-start-1 ${isStale ? "opacity-75" : "opacity-100"}`}
            >
              {content}
            </section>

            <TaskPopups />
            <BulkActionBar />
          </div>
        </div>

        <button
          aria-label="Add new task"
          className="z-1 fixed bottom-5 right-5 btn-primary rounded-full w-15 h-15 flex items-center justify-center shadow-xl"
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
