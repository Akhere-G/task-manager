import React from "react";
import { InlineError, PageHeader, Toggle } from "../components/ui";
import { PomodoroSettingsForm } from "../features/pomodoro/components/PomodoroSettingsForm";
import { usePomodoroSettings } from "../features/pomodoro/usePomodoroSettings";
import { useTheme } from "../features/users/ThemeContext";
import { taskService } from "../features/tasks/api";
import type { Task } from "../features/tasks/types";
import { trackEvent } from "../services/analytics";
import { toCsv } from "../utils/csv";
import { formatRepeatDays } from "../features/tasks/recurrence";
import useProjects from "../features/projects/hooks/useProjects";
import { projectPath } from "../features/projects/utils";
import ProjectSettings from "../features/projects/ProjectSettings";
import LabelSettings from "../features/labels/LabelSettings";
import { ApiTokenSettings } from "../features/apiTokens/ApiTokenSettings";
import { useAuthContext } from "../context/AuthContext";
import { useCookieConsent } from "../context/CookieConsentContext";

const EXPORT_PAGE_SIZE = 200;

export default function SettingsPage() {
  const { darkMode, theme, toggleDarkMode, setTheme, THEMES } = useTheme();
  const [isLoading, setIsLoading] = React.useState(false);
  const [isError, setIsError] = React.useState(false);
  const { data: projects = [] } = useProjects();
  const { openPreferences, preferences } = useCookieConsent();
  const { user } = useAuthContext();
  const { settings: pomodoroSettings, updateSettings: updatePomodoroSettings } =
    usePomodoroSettings();

  const downloadTasks = (tasks: Task[]) => {
    const headers = [
      "Title",
      "Project",
      "Priority",
      "Description",
      "Start At",
      "End At",
      "Repeat By",
      "Repeat Until",
      "Repeat Interval",
      "Repeat Days",
      "Repeat Time Zone",
      "Is Completed",
      "Completed At",
      "Created At",
    ];

    const getCompletedAt = (
      completedAt: string | null,
      endAt: string | null,
      isCompleted: boolean,
    ) => {
      if (isCompleted && !completedAt) {
        return endAt ?? "";
      }
      return completedAt ? completedAt : "";
    };
    const taskData = tasks.map(
      ({
        title,
        projectId,
        priority,
        description,
        startAt,
        endAt,
        repeatBy,
        repeatUntil,
        repeatInterval,
        repeatDays,
        repeatTimezone,
        isCompleted,
        completedAt,
        createdAt,
      }) => [
        title,
        projectPath(projects, projectId) ?? "",
        `P${priority ?? 4}`,
        description,
        startAt ?? "",
        endAt ?? "",
        repeatBy ?? "",
        repeatUntil ? repeatUntil : "",
        repeatBy ? (repeatInterval ?? 1) : "",
        formatRepeatDays(repeatBy, repeatDays),
        repeatBy ? (repeatTimezone ?? "") : "",
        String(isCompleted),
        getCompletedAt(completedAt, endAt, isCompleted),
        createdAt,
      ],
    );

    const csvContent = toCsv([headers, ...taskData]);

    const blob = new Blob(["\ufeff", csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "tasks_data.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const fetchAllTasks = async () => {
    const tasks: Task[] = [];
    let page = 1;
    let totalPages = 1;
    do {
      const params = new URLSearchParams({
        is_completed: "all",
        sort_by: "created_at",
        order: "asc",
        project_repeating: "false",
        page: String(page),
        limit: String(EXPORT_PAGE_SIZE),
      });
      const result = await taskService.getAll(params);
      tasks.push(...result.tasks);
      totalPages = result.totalPages;
      page += 1;
    } while (page <= totalPages);
    return tasks;
  };

  const exportData = async () => {
    setIsLoading(true);
    setIsError(false);
    try {
      const tasks = await fetchAllTasks();
      downloadTasks(tasks);
      trackEvent("tasks_exported_csv", { row_count: tasks.length });
    } catch (err) {
      console.error(err);
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  };
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title="Settings" />

      <SettingsGroup title="Theme">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          {THEMES.map((t) => (
            <button
              type="button"
              key={t.name}
              onClick={() => setTheme(t.id)}
              aria-pressed={theme === t.id}
              className="flex cursor-pointer items-center gap-2 rounded-md border border-border p-2 text-left text-sm hover:bg-surface-muted aria-pressed:border-brand aria-pressed:bg-surface-muted aria-pressed:font-semibold"
            >
              <span className={t.id} aria-hidden="true">
                <span
                  className={`block h-3 w-3 rounded-full ${t.id ? "bg-brand" : "bg-indigo-600"}`}
                />
              </span>
              {t.name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm sm:hidden" aria-hidden="true">
            Dark mode
          </span>
          <Toggle
            checked={darkMode}
            onChange={toggleDarkMode}
            label="Dark mode"
          />
        </div>
      </SettingsGroup>
      <SettingsGroup title="Focus timer">
        <PomodoroSettingsForm
          settings={pomodoroSettings}
          onChange={updatePomodoroSettings}
        />
      </SettingsGroup>
      <SettingsGroup title="Projects">
        <ProjectSettings />
      </SettingsGroup>
      <SettingsGroup title="Labels">
        <LabelSettings />
      </SettingsGroup>
      <SettingsGroup title="Privacy">
        <div className="flex gap-4 items-center justify-between">
          <div>
            <h3 className="font-medium text-text-main">Cookie preferences</h3>
            <p className="text-sm text-text-sub">
              Analytics cookies are currently{" "}
              {preferences.analytics ? "on" : "off"}.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={openPreferences}
          >
            Manage cookies
          </button>
        </div>
      </SettingsGroup>
      <SettingsGroup title="Data">
        <div>
          <div className="flex gap-4 items-center justify-between">
            <h3>Download your task data</h3>
            <button
              aria-label="Export data"
              onClick={exportData}
              disabled={isLoading}
              className="btn-primary"
            >
              Export
            </button>
          </div>
          {isError && <InlineError>Could not export data.</InlineError>}
        </div>
      </SettingsGroup>
      {!user?.isDemo && (
        <SettingsGroup title="Connect Claude">
          <ApiTokenSettings />
        </SettingsGroup>
      )}
    </div>
  );
}

function SettingsGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-4 border-t border-border pt-6 md:grid-cols-[12rem_1fr]">
      <h2 className="text-sm font-semibold">{title}</h2>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}
