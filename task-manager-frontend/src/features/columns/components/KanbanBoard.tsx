import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { createPortal } from "react-dom";
import { ErrorState, LoadingState } from "../../../components/ui";
import type { Task } from "../../tasks/types";
import {
  applyStatus,
  dropTask,
  type DropTarget,
  type TasksByColumn,
} from "../board";
import { readBoardGroups } from "../boardCache";
import { readDragRef } from "../dragRef";
import { useReorderColumns } from "../hooks/useColumnMutations";
import useColumns from "../hooks/useColumns";
import useMoveTaskToColumn from "../hooks/useMoveTaskToColumn";
import {
  INBOX_COLUMNS,
  type BoardColumn,
  type BoardQuery,
  type ProjectColumn,
} from "../types";
import BoardTaskCard from "./BoardTaskCard";
import AddColumnForm from "./AddColumnForm";
import DeleteColumnDialog from "./DeleteColumnDialog";
import KanbanColumn, { columnDragId } from "./KanbanColumn";

interface KanbanBoardProps extends BoardQuery {
  projectId: number | null;
}

const collide: CollisionDetection = (args) => {
  const typeOf = (id: string | number) =>
    readDragRef(
      args.droppableContainers.find((container) => container.id === id)?.data
        .current,
    )?.type;

  if (readDragRef(args.active.data.current)?.type === "column") {
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter(
        (container) => typeOf(container.id) === "column",
      ),
    });
  }
  const pointerHits = pointerWithin(args);
  const hits = pointerHits.length > 0 ? pointerHits : rectIntersection(args);
  const hit =
    hits.find((candidate) => typeOf(candidate.id) === "task") ??
    hits.find((candidate) => typeOf(candidate.id) !== "task");
  return hit ? [hit] : [];
};

export default function KanbanBoard({
  projectId,
  filters,
  search,
  view,
}: KanbanBoardProps) {
  const queryClient = useQueryClient();
  const { data: projectColumns = [], isLoading, error } = useColumns(projectId);
  const columns: readonly BoardColumn[] =
    projectId === null ? INBOX_COLUMNS : projectColumns;
  const { mutate: moveTask } = useMoveTaskToColumn();
  const { mutate: reorderColumns } = useReorderColumns();
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<ProjectColumn | null>(null);
  // Each column loads its own tasks. After a drop the board shows the dropped
  // order until the move has been saved and the columns have loaded it.
  const [dropped, setDropped] = useState<TasksByColumn | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  if (error) return <ErrorState error="Could not get the board columns" />;
  if (isLoading) return <LoadingState loadMessage="Getting columns..." />;

  const shownBoard = () =>
    dropped ?? readBoardGroups(queryClient, projectId, columns);

  const handleDragStart = ({ active }: DragStartEvent) => {
    const ref = readDragRef(active.data.current);
    const tasks = [...shownBoard().values()].flat();
    setActiveTask(
      ref?.type === "task"
        ? (tasks.find((task) => task.id === ref.taskId) ?? null)
        : null,
    );
  };

  const dropOnBoard = (taskId: number, target: DropTarget) => {
    const result = dropTask(shownBoard(), taskId, target);
    if (!result) return;
    const { status } = result.move;
    const next: TasksByColumn = new Map(
      [...result.columns].map(([key, tasks]) => [
        key,
        tasks.map((task) =>
          task.id === taskId ? applyStatus(task, status) : task,
        ),
      ]),
    );
    setDropped(next);
    moveTask(
      { id: taskId, move: result.move },
      { onSettled: () => setDropped(null) },
    );
  };

  const reorder = (status: string, over: string) => {
    if (projectId === null) return;
    const names = projectColumns.map((column) => column.name);
    const ids = projectColumns.map((column) => column.id);
    const next = arrayMove(ids, names.indexOf(status), names.indexOf(over));
    if (next.some((id, index) => id !== ids[index])) {
      reorderColumns({ projectId, columnIds: next });
    }
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveTask(null);
    const from = readDragRef(active.data.current);
    const to = readDragRef(over?.data.current);
    if (!from || !to) return;

    if (from.type === "column") {
      if (to.type === "column") reorder(from.status, to.status);
    } else if (to.type === "task") {
      dropOnBoard(from.taskId, { type: "task", taskId: to.taskId });
    } else {
      dropOnBoard(from.taskId, { type: "column", status: to.status });
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collide}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveTask(null)}
    >
      <SortableContext
        items={columns.map((column) => columnDragId(column.name))}
        strategy={horizontalListSortingStrategy}
      >
        <div
          aria-label="Kanban board"
          className="flex items-start gap-3.5 overflow-x-auto pb-4"
        >
          {columns.map((column) => (
            <KanbanColumn
              key={column.id ?? column.name}
              column={column}
              projectId={projectId}
              filters={filters}
              search={search}
              view={view}
              droppedTasks={dropped?.get(column.name)}
              moveChoices={columns.flatMap((other) =>
                other.name === column.name ? [] : [other.name],
              )}
              onDelete={setDeleting}
            />
          ))}
          {projectId !== null && <AddColumnForm projectId={projectId} />}
        </div>
      </SortableContext>
      {/* A transformed ancestor would offset the overlay's fixed position. */}
      {createPortal(
        <DragOverlay>
          {activeTask && <BoardTaskCard task={activeTask} />}
        </DragOverlay>,
        document.body,
      )}
      {deleting && (
        <DeleteColumnDialog
          column={deleting}
          otherColumns={projectColumns.filter(
            (column) => column.id !== deleting.id,
          )}
          close={() => setDeleting(null)}
        />
      )}
    </DndContext>
  );
}
