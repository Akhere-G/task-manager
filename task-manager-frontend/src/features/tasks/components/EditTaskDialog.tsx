import { ResponsiveDialog } from "../../../components/ui";
import type { CreateTaskInput, Task } from "../types";
import TaskForm from "./TaskForm";

interface EditTaskDialogProps {
  task: Task;
  onSubmit: (task: CreateTaskInput) => Promise<void>;
  close: () => void;
}

export default function EditTaskDialog({
  task,
  onSubmit,
  close,
}: EditTaskDialogProps) {
  return (
    <ResponsiveDialog title="Edit task" close={close} showCloseButton={false}>
      <TaskForm
        confirmButtonText="Save changes"
        initialData={task}
        submitAction={onSubmit}
        close={close}
      />
    </ResponsiveDialog>
  );
}
