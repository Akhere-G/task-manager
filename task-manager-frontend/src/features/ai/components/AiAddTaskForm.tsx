import { useState } from "react";
import { Sparkles, Loader2 } from "lucide-react";
import type { CreateTaskInput } from "../../../features/tasks/types";
import { aiService } from "../api";
import { getRateLimitMessage } from "../../../utils/errors";
import { getErrorType, trackEvent } from "../../../services/analytics";
import { InlineError } from "../../../components/ui";

interface AiAddTaskFormProps {
  onParsed: (data: CreateTaskInput) => void;
}

export default function AiAddTaskForm({ onParsed }: AiAddTaskFormProps) {
  const [input, setInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState("");

  async function handleAiSubmit(e: React.SubmitEvent) {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;

    setIsProcessing(true);
    setError("");
    trackEvent("ai_task_parse_requested");
    try {
      const parsedTask = await aiService.parseTask(input);
      trackEvent("ai_task_parse_succeeded");

      parsedTask.repeatUntil = parsedTask.repeatUntil
        ? parsedTask.repeatUntil
        : null;

      onParsed(parsedTask);
      setInput("");
    } catch (err) {
      setError(
        getRateLimitMessage(err) ??
          "Could not turn that into a task. Try again.",
      );
      trackEvent("ai_task_parse_failed", { error_type: getErrorType(err) });
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <form onSubmit={handleAiSubmit} className="w-full">
      <div className="flex gap-2">
        <input
          type="text"
          aria-label="Describe the task"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Describe the task, e.g. fix the leaking tap tomorrow morning"
          className="field min-w-0 flex-1"
          disabled={isProcessing}
        />
        <button
          type="submit"
          disabled={isProcessing || !input.trim()}
          className="btn-secondary flex items-center gap-2 whitespace-nowrap"
        >
          {isProcessing ? (
            <Loader2 className="animate-spin" size={16} aria-hidden="true" />
          ) : (
            <Sparkles size={16} aria-hidden="true" />
          )}
          Fill form
        </button>
      </div>
      {error && <InlineError>{error}</InlineError>}
    </form>
  );
}
