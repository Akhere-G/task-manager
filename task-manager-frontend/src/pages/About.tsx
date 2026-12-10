import { Link } from "react-router-dom";
import { useAuthContext } from "../context/AuthContext";

const REPOSITORY_URL = "https://github.com/Akhere-G/task-manager";

const FEATURES = [
  ["Calendar", "Drag tasks onto new days and times."],
  ["Board", "Columns for each project."],
  ["Priority matrix", "Four quadrants, with optional AI suggestions."],
  ["Repeating tasks", "Daily, weekly or custom."],
  ["Reminders", "Push notifications before a task starts."],
  ["Projects and labels", "Group and filter your work."],
  ["Snooze", "Move a task and keep its time of day."],
  ["Break down", "Split a task into subtasks."],
  ["Quick add", "Describe a task and review the filled form."],
  ["Focus timer", "Timed sessions for one task."],
  ["Stats", "Activity, backlog and time per project."],
  ["CSV", "Import and export your tasks."],
] as const;

const SCREENSHOTS = [
  {
    src: "/screenshots/taskflow-list.png",
    alt: "The task list grouped into overdue, today and upcoming, with a project sidebar.",
  },
  {
    src: "/screenshots/taskflow-week.png",
    alt: "A week calendar with tasks coloured by project across seven days.",
  },
  {
    src: "/screenshots/taskflow-board.png",
    alt: "A kanban board with To Do, In Progress and Done columns.",
  },
  {
    src: "/screenshots/taskflow-matrix.png",
    alt: "Tasks sorted into the four Eisenhower matrix quadrants.",
  },
];

export default function AboutPage() {
  const { user } = useAuthContext();

  return (
    <div className="mx-auto flex w-full max-w-240 flex-col gap-3.5 py-8">
      <h1 className="text-2xl font-semibold">
        Plan your tasks around the time you have
      </h1>
      <p className="text-text-sub">
        TaskFlow keeps lists, a calendar and a focus timer on the same set of
        tasks.
      </p>
      <div className="flex flex-wrap gap-3">
        {!user && (
          <Link to="/demo" className="btn-primary">
            Try demo
          </Link>
        )}
        <a
          href={REPOSITORY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary"
        >
          View code on GitHub
        </a>
      </div>

      <h2 className="mt-2 text-sm font-semibold">Features</h2>
      <dl className="grid gap-x-10 text-sm md:grid-cols-2">
        {FEATURES.map(([name, description]) => (
          <div key={name} className="flex gap-3 border-b border-border py-2">
            <dt className="w-35 shrink-0 font-semibold">{name}</dt>
            <dd className="text-text-sub">{description}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-2 text-sm font-semibold">Screens</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {SCREENSHOTS.map((shot) => (
          <img
            key={shot.src}
            src={shot.src}
            alt={shot.alt}
            loading="lazy"
            width={1440}
            height={900}
            className="h-auto w-full rounded-lg border border-border"
          />
        ))}
      </div>

      <h2 className="mt-2 text-sm font-semibold">How it&apos;s built</h2>
      <p className="max-w-prose leading-relaxed text-text-sub">
        TaskFlow is a React and TypeScript app on a Python and Flask API with a
        PostgreSQL database. Repeating tasks are calculated when you need them
        rather than stored many times over, and AI suggestions wait for you to
        accept them. AI assistants such as Claude can manage your tasks through
        a secure connection you can revoke at any time.{" "}
        <a
          href={REPOSITORY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-link underline"
        >
          See the code on GitHub
        </a>
        .
      </p>
    </div>
  );
}
