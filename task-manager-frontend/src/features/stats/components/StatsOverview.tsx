import useGetStats from "../hooks/useGetStats";
import StatsError from "./StatsError";

export default function StatsOverview() {
  const { data, isLoading, isError } = useGetStats();

  const { projectVolume, backlogHealth, timeSpent, productivity } = data ?? {};
  const stats = {
    completionRate: "0",
    timeInvested: "0",
    currentStreak: "0",
    clearingSpeed: "0",
    weeklyFocus: "None",
  };

  if (
    !isLoading &&
    backlogHealth &&
    productivity &&
    projectVolume &&
    timeSpent
  ) {
    const completed =
      backlogHealth.find((d) => d.status === "Completed")?.count || 0;
    const total = backlogHealth.reduce((acc, cur) => acc + cur.count, 0);
    stats.completionRate =
      total > 0 ? ((completed / total) * 100).toFixed(0) : "0";

    stats.timeInvested = Math.round(
      timeSpent.reduce((acc, cur) => acc + cur.timeSpent, 0) / 60,
    ).toString();

    let streak = 0;
    for (let i = productivity.length - 1; i >= 0; i--) {
      if (productivity[i].tasks > 0) streak++;
      else break;
    }
    stats.currentStreak = streak.toString();

    const last7Days = productivity.slice(-7);
    const totalTasks = last7Days.reduce((acc, cur) => acc + cur.tasks, 0);
    stats.clearingSpeed = (totalTasks / 7).toFixed(1);

    if (projectVolume.length > 0) {
      const top = projectVolume.reduce((acc, cur) =>
        acc.pending + acc.overdue > cur.pending + cur.overdue ? acc : cur,
      );
      stats.weeklyFocus = top.project.replace(/[_-]/g, " ");
      stats.weeklyFocus =
        stats.weeklyFocus[0].toUpperCase() + stats.weeklyFocus.slice(1);
    }
  }

  if (isError) return <StatsError />;

  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-5">
      <StatCard
        isLoading={isLoading}
        title="Completion Rate"
        subtext={stats.completionRate}
        suffix="%"
      />
      <StatCard
        isLoading={isLoading}
        title="Total Invested"
        subtext={stats.timeInvested}
        suffix=" hrs"
      />
      <StatCard
        isLoading={isLoading}
        title="Daily Streak"
        subtext={stats.currentStreak}
        suffix=" days"
      />
      <StatCard
        isLoading={isLoading}
        title="Velocity"
        subtext={stats.clearingSpeed}
        suffix=" tasks/day"
      />
      <StatCard
        isLoading={isLoading}
        title="Top Focus"
        subtext={stats.weeklyFocus}
      />
    </div>
  );
}

function StatCard({
  title,
  subtext,
  suffix,
  isLoading,
}: {
  title: string;
  subtext: string;
  suffix?: string;
  isLoading: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 bg-surface p-4 last:col-span-2 md:last:col-span-1">
      <h2 className="text-xs text-text-sub">{title}</h2>
      {isLoading ? (
        <div className="h-8 w-20 animate-pulse rounded-md bg-surface-muted" />
      ) : (
        <p className="flex items-baseline gap-1">
          <span className="text-2xl font-semibold tabular-nums">{subtext}</span>
          {suffix && <span className="text-xs text-text-sub">{suffix}</span>}
        </p>
      )}
    </div>
  );
}
