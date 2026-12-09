import TaskDetails from "./TaskDetails";
import {
  PopupModes,
  useTaskContext,
  type PopupMode,
} from "../../../context/TaskContext";
import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import useDeleteTask from "../hooks/useDeleteTask";
import useGetTask from "../hooks/useGetTask";
import useEditTask from "../hooks/useEditTask";
import useSetIsCompleted from "../hooks/useSetIsCompleted";
import useSnoozeTask from "../hooks/useSnoozeTask";
import type { CreateTaskInput, SnoozePreset, Task } from "../types";
import EditTaskDialog from "./EditTaskDialog";

interface TaskPopupsProps {
  handleDelete: (task: Task) => void;
  handleEdit: (task: CreateTaskInput) => Promise<void>;
  selectedTask: Task | null;
  popupMode: PopupMode;
  closePopup: () => void;
  openPopup: (task: Task, mode: PopupMode) => void;
  setIsCompleted: (
    id: number,
    isCompleted: boolean,
    task?: Task,
  ) => Promise<boolean>;
  snoozeTask: (task: Task, preset: SnoozePreset, day?: string) => void;
}
function TaskPopups({
  handleDelete,
  handleEdit,
  selectedTask,
  popupMode,
  closePopup,
  openPopup,
  setIsCompleted,
  snoozeTask,
}: TaskPopupsProps) {
  if (!selectedTask) return <></>;

  switch (popupMode) {
    case PopupModes.Closed:
      return <></>;
    case PopupModes.Edit:
      return (
        <EditTaskDialog
          task={selectedTask}
          onSubmit={handleEdit}
          close={closePopup}
        />
      );
    case PopupModes.View:
      return (
        <TaskDetails
          task={selectedTask}
          close={closePopup}
          onDelete={(task) => {
            handleDelete(task);
            closePopup();
          }}
          onEdit={(task) => openPopup(task, PopupModes.Edit)}
          setIsCompleted={async (id, isCompleted, task) => {
            if (await setIsCompleted(id, isCompleted, task)) closePopup();
          }}
          snoozeTask={snoozeTask}
        />
      );
  }
}

function useOpenTaskFromUrl() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { popupMode, openPopup } = useTaskContext();
  const taskId = Number(searchParams.get("task")) || 0;
  const isClosed = popupMode === PopupModes.Closed;
  const { data, isError } = useGetTask(taskId, taskId > 0 && isClosed);
  // The URL clears a render after the popup closes; remembering the handled id
  // stops that lag from reopening the task that was just closed.
  const handledId = useRef(0);

  useEffect(() => {
    if (!taskId || !isClosed) handledId.current = taskId;
  }, [taskId, isClosed]);

  useEffect(() => {
    if (data && isClosed && handledId.current !== data.id) {
      handledId.current = data.id;
      openPopup(data, PopupModes.View);
    }
  }, [data, isClosed, openPopup]);

  useEffect(() => {
    if (!isError) return;
    const next = new URLSearchParams(searchParams);
    next.delete("task");
    setSearchParams(next, { replace: true });
  }, [isError, searchParams, setSearchParams]);
}

export default function TaskPopupsConnected() {
  const handleDelete = useDeleteTask();
  const { popupMode, closePopup, selectedTask, openPopup } = useTaskContext();
  useOpenTaskFromUrl();
  const handleEdit = useEditTask({ onSuccess: closePopup });

  const { setIsCompleted } = useSetIsCompleted();
  const { mutate: snooze } = useSnoozeTask({ onSnooze: closePopup });

  return (
    <TaskPopups
      handleDelete={handleDelete}
      handleEdit={handleEdit}
      popupMode={popupMode}
      closePopup={closePopup}
      selectedTask={selectedTask}
      openPopup={openPopup}
      setIsCompleted={setIsCompleted}
      snoozeTask={(task, preset, day) => snooze({ task, preset, day })}
    />
  );
}
