import { useState } from "react";

import { useToast } from "../../../context/ToastContext";
import { getApiErrorMessage } from "../../../utils/errors";
import PrioritySuggestions from "../../ai/components/PrioritySuggestions";
import { matrixQuadrants } from "../constants";
import useUpdateTask from "../hooks/useUpdateTask";
import type { TaskFilters } from "../taskParams";
import type { Priority, Task } from "../types";
import { taskTargetId } from "../utils";
import type { TaskView } from "../views";
import MatrixQuadrant from "./MatrixQuadrant";

interface EisenhowerMatrixProps {
  filters: TaskFilters;
  search: string;
  view: TaskView;
}

export default function EisenhowerMatrix({
  filters,
  search,
  view,
}: EisenhowerMatrixProps) {
  const [draggedTask, setDraggedTask] = useState<Task | null>(null);
  const { mutate: updateTask } = useUpdateTask();
  const { showError } = useToast();

  const moveDraggedTaskTo = (priority: Priority) => {
    if (draggedTask && draggedTask.priority !== priority) {
      updateTask(
        {
          id: taskTargetId(draggedTask),
          newTaskData: { priority },
          preview: { priority },
          movedTask: draggedTask,
        },
        {
          onError: (error) =>
            showError(
              getApiErrorMessage(error, "Could not change the priority"),
            ),
        },
      );
    }
    setDraggedTask(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <PrioritySuggestions />
      <div className="grid gap-3 lg:grid-cols-2">
        {matrixQuadrants.map((quadrant) => (
          <MatrixQuadrant
            key={quadrant.priority}
            {...quadrant}
            filters={filters}
            search={search}
            view={view}
            setDraggedTask={setDraggedTask}
            onDropTask={moveDraggedTaskTo}
          />
        ))}
      </div>
    </div>
  );
}
