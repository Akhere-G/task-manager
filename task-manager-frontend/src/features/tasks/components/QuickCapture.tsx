import { useState } from "react";
import { Plus } from "lucide-react";
import useProjects from "../../projects/hooks/useProjects";
import useCreateTask from "../hooks/useCreateTask";
import { hasParsedParts, parseQuickAdd } from "../quickAdd/parseQuickAdd";
import { getBrowserTimeZone } from "../recurrence";
import { trackEvent } from "../../../services/analytics";
import { getApiErrorMessage } from "../../../utils/errors";
import { QuickAddPreview } from "./QuickAddPreview";

export default function QuickCapture() {
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const { mutateAsync: createTask, isPending } = useCreateTask();
  const { data: projects = [] } = useProjects();
  const trimmed = title.trim();
  const result = parseQuickAdd(trimmed, new Date(), projects);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!trimmed) return;
    const { repeat } = result;
    try {
      await createTask({
        title: result.title || trimmed,
        description: null,
        projectId: result.projectId,
        priority: result.priority,
        labelNames: result.labelNames,
        startAt: result.startAt?.toISOString() ?? null,
        endAt: result.endAt?.toISOString() ?? null,
        ...(repeat && {
          ...repeat,
          isRepeating: true,
          repeatTimezone: getBrowserTimeZone(),
        }),
      });
      trackEvent("task_created", {
        source: "quick_capture",
        parsed: hasParsedParts(result),
      });
      setTitle("");
      setError("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not add the task. Try again."));
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          aria-label="Quick capture"
          placeholder="Capture a task. Sort it out later."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={255}
          className="grow p-3 rounded-xl border border-border focus:outline-none focus:border-brand bg-surface text-text-main"
        />
        <button
          type="submit"
          className="btn-primary flex items-center gap-1"
          disabled={isPending || !trimmed}
        >
          <Plus size={18} />
          Capture
        </button>
      </div>
      <QuickAddPreview result={result} />
      {error && (
        <p role="alert" className="text-failure">
          {error}
        </p>
      )}
    </form>
  );
}
