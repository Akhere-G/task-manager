import { useState } from "react";
import { Sparkles, Loader2 } from "lucide-react";
import type { CreateTaskInput } from "../../../features/tasks/types";
import { aiService } from "../api";
import { getRateLimitMessage } from "../../../utils/errors";
import { getErrorType, trackEvent } from "../../../services/analytics";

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
        getRateLimitMessage(err) ?? "Could not turn that into a task. Try again.",
      );
      trackEvent("ai_task_parse_failed", { error_type: getErrorType(err) });
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <form onSubmit={handleAiSubmit} className="w-full">
      <div className="relative">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="e.g. Fix the leaking tap in the kitchen tomorrow morning"
          className="w-full p-4 pr-12 rounded-xl border border-slate-300 focus:outline-none focus:border-brand bg-surface text-text-main transition-all placeholder:text-text-sub/50"
          disabled={isProcessing}
        />
        <button
          aria-label="Generate new task with AI"
          type="submit"
          disabled={isProcessing || !input.trim()}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-brand text-text-inverse rounded-lg hover:bg-brand/50 disabled:hover:bg-brand disabled:opacity-50 "
        >
          {isProcessing ? (
            <Loader2 className="animate-spin" size={20} />
          ) : (
            <Sparkles size={20} />
          )}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-failure">
          {error}
        </p>
      )}
    </form>
  );
}
