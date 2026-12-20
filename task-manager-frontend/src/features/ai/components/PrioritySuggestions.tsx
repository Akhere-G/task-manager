import { Flag } from "lucide-react";
import { useState } from "react";
import { trackEvent } from "../../../services/analytics";
import useSetPriorities from "../../tasks/hooks/useSetPriorities";
import type { PrioritySuggestion } from "../api";
import { useSuggestPriorities } from "../hooks";

export default function PrioritySuggestions() {
  const suggest = useSuggestPriorities();
  const { mutateAsync: setPriorities, isPending: isAccepting } =
    useSetPriorities();
  const [resolvedTaskIds, setResolvedTaskIds] = useState<number[]>([]);
  const [deselectedTaskIds, setDeselectedTaskIds] = useState<number[]>([]);
  const [hasFailed, setHasFailed] = useState(false);

  const resolve = (taskIds: number[]) =>
    setResolvedTaskIds((ids) => [...ids, ...taskIds]);

  const toggleSelected = (taskId: number) =>
    setDeselectedTaskIds((ids) =>
      ids.includes(taskId)
        ? ids.filter((id) => id !== taskId)
        : [...ids, taskId],
    );

  const accept = (suggestions: PrioritySuggestion[]) =>
    setPriorities(
      suggestions.map(({ taskId, suggestedPriority }) => ({
        id: taskId,
        priority: suggestedPriority,
      })),
    ).then(
      () => resolve(suggestions.map(({ taskId }) => taskId)),
      () => setHasFailed(true),
    );

  const requestSuggestions = () => {
    setResolvedTaskIds([]);
    setDeselectedTaskIds([]);
    setHasFailed(false);
    suggest.mutate();
    trackEvent("ai_priorities_suggested");
  };

  const pending = suggest.data?.filter(
    ({ taskId }) => !resolvedTaskIds.includes(taskId),
  );
  const selected =
    pending?.filter(({ taskId }) => !deselectedTaskIds.includes(taskId)) ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-4 flex-wrap">
        <button
          type="button"
          onClick={requestSuggestions}
          disabled={suggest.isPending}
          className="btn-secondary flex items-center gap-2 self-start"
        >
          <Flag size={16} aria-hidden />
          {suggest.isPending ? "Thinking..." : "Suggest priorities"}
        </button>
        {pending && pending.length > 0 && (
          <button
            type="button"
            className="btn-primary self-start"
            disabled={selected.length === 0 || isAccepting}
            onClick={() => accept(selected)}
          >
            Accept selected ({selected.length})
          </button>
        )}
      </div>
      {suggest.isError && (
        <p role="alert" className="text-failure">
          Could not get suggestions
        </p>
      )}
      {hasFailed && (
        <p role="alert" className="text-failure">
          Could not update some tasks
        </p>
      )}
      {pending?.length === 0 && (
        <p className="text-text-sub">No priority changes suggested.</p>
      )}

      {pending?.map((suggestion) => (
        <div
          key={suggestion.taskId}
          className="card flex flex-wrap items-center justify-between gap-2"
        >
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-1"
              aria-label={`Select ${suggestion.title}`}
              checked={!deselectedTaskIds.includes(suggestion.taskId)}
              onChange={() => toggleSelected(suggestion.taskId)}
            />
            <span>
              <span className="block font-semibold text-text-main">
                {suggestion.title}
              </span>
              <span className="block text-xs text-text-sub">
                P{suggestion.currentPriority} → P{suggestion.suggestedPriority}.{" "}
                {suggestion.reason}
              </span>
            </span>
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-primary"
              disabled={isAccepting}
              onClick={() => accept([suggestion])}
            >
              Accept
            </button>
            <button type="button" onClick={() => resolve([suggestion.taskId])}>
              Dismiss
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
