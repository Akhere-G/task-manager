import { useNavigate, useParams } from "react-router-dom";
import useGetTask from "../features/tasks/hooks/useGetTask";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from "../components/ui";
import { isAxiosError } from "axios";
import { Repeat, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import {
  formatDateRange,
  formatDateRelative,
  taskMinutes,
} from "../features/tasks/utils";
import { describeRecurrence } from "../features/tasks/recurrence";
import useSetIsCompleted from "../features/tasks/hooks/useSetIsCompleted";
import ProjectLabel from "../features/projects/ProjectLabel";
import { PomodoroTimer } from "../features/pomodoro/components/PomodoroTimer";
import { sessionCount } from "../features/pomodoro/plan";
import { clearSession } from "../features/pomodoro/session";
import { usePomodoroSettings } from "../features/pomodoro/usePomodoroSettings";

export default function Pomodoro() {
  const { settings, updateSettings } = usePomodoroSettings();
  const [showSettings, setShowSettings] = useState(false);

  const navigate = useNavigate();

  const { taskId } = useParams();

  const {
    data: task,
    isLoading,
    isError,
    error,
  } = useGetTask(Number(taskId ?? -1));
  const {
    setIsCompleted,
    isPending: isCompleting,
    isIdle: hasNotCompleted,
  } = useSetIsCompleted();

  const status = isAxiosError(error) ? error.status : 0;

  const alreadyCompleted = Boolean(task?.isCompleted) && hasNotCompleted;
  useEffect(() => {
    if (alreadyCompleted) navigate(-1);
  }, [alreadyCompleted, navigate]);

  if (isLoading) return <LoadingState />;
  if (isError && status !== 404)
    return <ErrorState error="Could not load details" />;

  if (!task) return <EmptyState searchMessage={`This task doesn't exist`} />;

  const {
    id,
    title,
    projectId,
    description,
    isCompleted,
    startAt,
    endAt,
    isRepeating,
    repeatUntil,
  } = task;

  if (isCompleted) return null;
  const isOverdue = !isCompleted && !!endAt && new Date(endAt) < new Date();

  const completeTask = async () => {
    if (!(await setIsCompleted(id, true, task))) return;
    clearSession(id);
    navigate(-1);
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6">
      <PageHeader
        title="Focus"
        actions={
          <button
            type="button"
            aria-expanded={showSettings}
            onClick={() => setShowSettings((open) => !open)}
            className="btn-ghost flex items-center gap-2 text-sm"
          >
            <Settings size={16} aria-hidden="true" />
            Timer settings
          </button>
        }
      />
      <div className="flex flex-col items-center gap-1 text-center">
        <p className="flex flex-wrap justify-center gap-x-3 text-sm text-text-sub">
          <ProjectLabel projectId={projectId} />
          <time className={isOverdue ? "font-semibold text-failure" : ""}>
            {formatDateRange(startAt, endAt)}
          </time>
        </p>
        <h2 className="text-xl font-semibold">{title}</h2>
        {description && <p className="text-sm text-text-sub">{description}</p>}
        {isRepeating && (
          <p className="flex items-center gap-2 text-sm text-text-sub">
            <Repeat size={14} aria-hidden="true" />
            <span>
              {describeRecurrence(task)}
              {repeatUntil && ` until ${formatDateRelative(repeatUntil)}`}
            </span>
          </p>
        )}
      </div>
      <PomodoroTimer
        key={id}
        taskId={id}
        taskTitle={title}
        settings={settings}
        totalSessions={sessionCount(taskMinutes(task), settings.workMinutes)}
        showSettings={showSettings}
        onSettingsChange={updateSettings}
        onCompleteTask={completeTask}
        isCompleting={isCompleting}
      />
    </div>
  );
}
