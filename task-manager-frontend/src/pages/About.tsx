import { Link } from "react-router-dom";
import { useAuthContext } from "../context/AuthContext";

const REPOSITORY_URL = "https://github.com/Akhere-G/task-manager";

const FEATURES = [
  ["Calendar view", "See your week and drag tasks onto new days."],
  ["Kanban board", "Drag tasks across columns for each project."],
  [
    "Smart prioritise",
    "An Eisenhower matrix, with AI suggestions and reasons.",
  ],
  ["Repeating tasks", "Set a task to repeat and see what is coming up."],
  [
    "Reminders",
    "Push notifications half an hour ahead or at a time you choose.",
  ],
  ["Projects and labels", "Group and tag tasks, then see only what you need."],
  ["Snooze", "Move a task to later and keep its time of day."],
  ["Import and export", "Add tasks from a spreadsheet and export them to CSV."],
  ["Break it down", "Split a large task into subtasks, by hand or with AI."],
  ["Quick add", "Type a task as you think it and AI fills in the details."],
  ["Focus timer", "Work in focused sessions and complete the task after."],
  ["Stats", "Your activity, backlog and where your time goes."],
] as const;

const SCREENSHOTS = [
  {
    src: "/screenshots/taskflow-list.png",
    alt: "The task list grouped into overdue, today and upcoming, with a project sidebar.",
    caption: "List view: overdue, today and upcoming, grouped by project.",
  },
  {
    src: "/screenshots/taskflow-board.png",
    alt: "A kanban board with To Do, In Progress and Done columns, each card tagged with its project.",
    caption: "Board view: each project gets its own columns.",
  },
  {
    src: "/screenshots/taskflow-matrix.png",
    alt: "Tasks sorted into the four Eisenhower matrix quadrants.",
    caption:
      "Eisenhower matrix: drag a task between quadrants to change its priority.",
  },
  {
    src: "/screenshots/taskflow-week.png",
    alt: "A week calendar with tasks coloured by project across seven days.",
    caption: "Week view on a busy week, coloured by project.",
  },
  {
    src: "/screenshots/taskflow-day.png",
    alt: "A day calendar with six tasks of different project colours.",
    caption: "Day view on a busy day.",
  },
  {
    src: "/screenshots/taskflow-brief.png",
    alt: "A daily brief summarising today's priorities and overdue work.",
    caption: "The AI daily brief, written from your own tasks.",
  },
  {
    src: "/screenshots/taskflow-stats-1.png",
    alt: "A statistics dashboard with completion rate, streak, an activity heatmap and deadline charts.",
    caption:
      "Statistics: completion rate, streak, a year of activity and upcoming deadlines.",
  },
  {
    src: "/screenshots/taskflow-stats-2.png",
    alt: "Statistics charts for project breakdown, weekly flow, turnaround time and estimation accuracy.",
    caption: "Statistics: where time goes and how accurate estimates are.",
  },
  {
    src: "/screenshots/taskflow-add-task.png",
    alt: "The add task form with title, project, priority, schedule, reminders and repeat settings.",
    caption: "Adding a task, with schedule, reminders and repeats.",
  },
];

export default function AboutPage() {
  const { user } = useAuthContext();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-12 py-8">
      <section className="flex flex-col items-start gap-4">
        <h1 className="text-3xl font-semibold">
          Plan your tasks around the time you have
        </h1>
        <p className="max-w-prose text-text-sub">
          Know what matters most, see what is coming and fit it into your week.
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
      </section>

      <section className="flex flex-col gap-4 border-t border-border pt-6">
        <h2 className="text-lg font-semibold">Features</h2>
        <ul className="grid gap-x-8 gap-y-4 md:grid-cols-2">
          {FEATURES.map(([name, description]) => (
            <li key={name}>
              <h3 className="text-sm font-semibold">{name}</h3>
              <p className="text-sm text-text-sub">{description}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-4 border-t border-border pt-6">
        <h2 className="text-lg font-semibold">Screens</h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {SCREENSHOTS.map((shot) => (
            <figure key={shot.src} className="m-0">
              <img
                src={shot.src}
                alt={shot.alt}
                loading="lazy"
                width={1440}
                height={900}
                className="h-auto w-full rounded-md border border-border"
              />
              <figcaption className="mt-2 text-sm text-text-sub">
                {shot.caption}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4 border-t border-border pt-6">
        <h2 className="text-lg font-semibold">How it&apos;s built</h2>
        <p className="max-w-prose leading-relaxed text-text-sub">
          TaskFlow is a React and TypeScript app on a Python and Flask API with
          a PostgreSQL database. Repeating tasks are calculated when you need
          them rather than stored many times over, and AI suggestions wait for
          you to accept them. AI assistants such as Claude can manage your tasks
          through a secure connection you can revoke at any time.{" "}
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
      </section>
    </div>
  );
}
