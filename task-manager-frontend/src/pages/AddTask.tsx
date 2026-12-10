import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { CreateTaskInput, Task } from "../features/tasks/types";
import TaskForm from "../features/tasks/components/TaskForm";
import { AiAddTaskForm } from "../features/ai/components";
import { BulkAddForm } from "../features/tasks/components";
import { setHours } from "date-fns";
import useCreateTask from "../features/tasks/hooks/useCreateTask";
import { trackEvent } from "../services/analytics";
import { PageHeader } from "../components/ui";
import { useToast } from "../context/ToastContext";

export default function AddTask() {
  const navigate = useNavigate();
  const [aiSuggestion, setAiSuggestion] = useState<CreateTaskInput>();
  const [showImport, setShowImport] = useState(false);
  const { mutateAsync: createTask } = useCreateTask();
  const { showMessage } = useToast();

  async function handleCreate(newTask: CreateTaskInput) {
    const created = await createTask(newTask);
    trackEvent("task_created", {
      source: aiSuggestion ? "ai" : "form",
      has_project: newTask.projectId !== null,
      is_repeating: Boolean(newTask.repeatBy),
      repeat_by: newTask.repeatBy ?? null,
      repeat_interval: newTask.repeatInterval ?? 1,
      count: 1,
    });
    showMessage("Task added", {
      label: "View",
      onClick: () => navigate(`/?task=${created.id}`),
    });
    navigate(-1);
  }

  const { state } = useLocation();

  let startAt;
  let endAt;
  if (state?.currentDate) {
    startAt = new Date(state?.currentDate);
    startAt = setHours(startAt, new Date().getHours() + 1);
  } else if (state?.startAt) {
    startAt = new Date(state?.startAt);
  } else {
    startAt = null;
  }

  if (state?.endAt) {
    endAt = new Date(state?.endAt);
  } else {
    endAt = null;
  }

  const initialData: Partial<Task> = { ...aiSuggestion };
  if (startAt) {
    initialData.startAt = startAt.toISOString();
  }

  if (endAt) {
    initialData.endAt = endAt.toISOString();
  }

  if (state?.priority) {
    initialData.priority = state.priority;
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title="Add task" />
      <AiAddTaskForm onParsed={setAiSuggestion} />
      <TaskForm
        key={aiSuggestion ? JSON.stringify(aiSuggestion) : "manual"}
        submitAction={handleCreate}
        initialData={initialData}
      />
      <div className="flex flex-col items-start gap-3 border-t border-border pt-4">
        <button
          type="button"
          className="btn-ghost"
          aria-expanded={showImport}
          onClick={() => setShowImport((open) => !open)}
        >
          Import from CSV
        </button>
        {showImport && <BulkAddForm />}
      </div>
    </div>
  );
}
