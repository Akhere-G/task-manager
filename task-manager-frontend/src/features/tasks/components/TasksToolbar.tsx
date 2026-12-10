import { useState } from "react";
import { PageHeader } from "../../../components/ui";
import { DailyBrief } from "../../ai/components";
import type { TaskFilters } from "../taskParams";
import type { TaskLayout } from "../views";
import FilterPanel from "./FilterPanel";
import FilterToolbar from "./FilterToolbar";
import LayoutToggle from "./LayoutToggle";

interface TasksToolbarProps {
  title: string;
  totalTasks: number;
  filters: TaskFilters;
  updateFilters: (name: string, value: string) => void;
  resetFilters: () => void;
  layout: TaskLayout;
  hasProject: boolean;
  onSelectLayout: (layout: TaskLayout) => void;
  sortable?: boolean;
  canFilterCompleted?: boolean;
}

export default function TasksToolbar({
  title,
  totalTasks,
  filters,
  updateFilters,
  resetFilters,
  layout,
  hasProject,
  onSelectLayout,
  sortable = true,
  canFilterCompleted = true,
}: TasksToolbarProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        title={title}
        count={totalTasks}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <FilterToolbar
              filters={filters}
              updateFilters={updateFilters}
              resetFilters={resetFilters}
              canFilterCompleted={canFilterCompleted}
              isOpen={isOpen}
              onToggle={() => setIsOpen(!isOpen)}
            />
            <LayoutToggle
              layout={layout}
              hasProject={hasProject}
              onSelect={onSelectLayout}
            />
            <DailyBrief />
          </div>
        }
      />
      {isOpen && (
        <FilterPanel
          filters={filters}
          updateFilters={updateFilters}
          sortable={sortable}
          canFilterCompleted={canFilterCompleted}
        />
      )}
    </div>
  );
}
