import { useTaskContext } from "../../../context/TaskContext";
import type { CreateTaskInput, Task } from "../types";
import useUpdateTask from "./useUpdateTask";
import { trackEvent } from "../../../services/analytics";

const FIELDS_THE_FORM_NEVER_EDITS = new Set([
  "columnId",
  "status",
  "isCompleted",
]);

export default function useEditTask(props?: { onSuccess?: () => void }) {
  const { onSuccess } = props ?? {};
  const { mutateAsync: updateTask } = useUpdateTask();
  const { selectedTask } = useTaskContext();
  async function handleEdit(newTask: CreateTaskInput) {
    if (!selectedTask) return;
    const rawData = {
      ...newTask,
      title: newTask.title.trim(),
      description: newTask.description?.trim() || null,
      projectId: newTask.projectId,
      startAt: newTask.startAt,
      endAt: newTask.endAt,
    };

    const patchData: Partial<Task> = Object.fromEntries(
      Object.entries(rawData).filter(
        ([key, value]) => value !== "" && !FIELDS_THE_FORM_NEVER_EDITS.has(key),
      ),
    );

    try {
      await updateTask({ id: selectedTask.id, newTaskData: patchData });
      trackEvent("task_updated", {
        has_project: newTask.projectId !== null,
        is_repeating: Boolean(newTask.repeatBy),
        repeat_by: newTask.repeatBy ?? null,
        repeat_interval: newTask.repeatInterval ?? 1,
      });
      onSuccess?.();
    } catch (err) {
      console.error("Update failed:", err);
      throw err;
    }
  }

  return handleEdit;
}
