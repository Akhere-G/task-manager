import { lazy } from "react";
import { PageHeader } from "../components/ui";

const ActivityHeatMap = lazy(
  () => import("../features/stats/components/ActivityHeatMap"),
);
const BacklogHealthChart = lazy(
  () => import("../features/stats/components/BacklogHealthChart"),
);
const DeadlineProximityChart = lazy(
  () => import("../features/stats/components/DeadlineProximityChart"),
);
const ChartCard = lazy(() => import("../features/stats/components/ChartCard"));
const HourlyProductivityChart = lazy(
  () => import("../features/stats/components/HourlyProductivityChart"),
);
const OverdueDistributionChart = lazy(
  () => import("../features/stats/components/OverdueDistributionChart"),
);
const ProductivityChart = lazy(
  () => import("../features/stats/components/ProductivityChart"),
);
const StatsOverview = lazy(
  () => import("../features/stats/components/StatsOverview"),
);
const StatusByProjectChart = lazy(
  () => import("../features/stats/components/StatusByProjectChart"),
);
const TimeSpentChart = lazy(
  () => import("../features/stats/components/TimeSpentChart"),
);
const TurnaroundChart = lazy(
  () => import("../features/stats/components/TurnaroundChart"),
);
const EstimationAccuracyChart = lazy(
  () => import("../features/stats/components/EstimationAccuracyChart"),
);
const WeekOverviewChart = lazy(
  () => import("../features/stats/components/WeekOverviewChart"),
);
const DistributionTrendChart = lazy(
  () => import("../features/stats/components/DistributionTrendChart"),
);

export default function Stats() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Stats" />

      <StatsOverview />

      <ChartCard
        title="Activity"
        description="Activity this year."
        width="lg:col-span-4"
        height=""
      >
        <ActivityHeatMap />
      </ChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          title="Task Status"
          description="Current completion progress."
          width="lg:col-span-4"
          height="h-96"
        >
          <BacklogHealthChart />
        </ChartCard>

        <ChartCard
          title="Productivity"
          description="Tasks completed daily."
          width="lg:col-span-8"
          height="h-96"
        >
          <ProductivityChart />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          title="Upcoming Deadlines"
          description="Workload over the next week."
          width="lg:col-span-12"
          height="h-96"
        >
          <WeekOverviewChart />
        </ChartCard>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          title="Deadline Proximity"
          description="Average time until deadlines per project."
          width="lg:col-span-7"
          height="h-96"
        >
          <DeadlineProximityChart />
        </ChartCard>

        <ChartCard
          title="Overdue Task Distribution"
          description="How overdue your tasks are."
          width="lg:col-span-5"
          height="h-96"
        >
          <OverdueDistributionChart />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          title="Project Overview"
          description="Task status by project."
          width="lg:col-span-5"
          height="h-90 md:h-125"
        >
          <StatusByProjectChart />
        </ChartCard>

        <ChartCard
          title="Time spent"
          description="Total time spent per project."
          width="lg:col-span-7"
          height="h-90 md:h-125"
        >
          <TimeSpentChart />
        </ChartCard>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          title="Weekly Flow"
          description="A breakdown of completed tasks by project over the last seven days."
          width="lg:col-span-12"
          height="h-96"
        >
          <DistributionTrendChart />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          title="Turnaround"
          description="Days taken to complete tasks."
          width="lg:col-span-7"
          height="h-96"
        >
          <TurnaroundChart />
        </ChartCard>
        <ChartCard
          title="Estimation Accuracy"
          description="Comparing scheduled deadlines vs. actual completion."
          width="lg:col-span-5"
          height="h-96"
        >
          <EstimationAccuracyChart />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          title="Hourly Productivity"
          description="See when you are most productive."
          width="lg:col-span-12"
          height="h-90 md:h-125"
        >
          <HourlyProductivityChart />
        </ChartCard>
      </div>
    </div>
  );
}
