import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState, LoadingState } from "../../../components/ui";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import useGetStats from "../hooks/useGetStats";
import StatsError from "./StatsError";
import ChartToolTip from "./ChartToolTip";
import type { OverdueDistributionData } from "../api";

export default function OverdueDistributionChart() {
  const {
    data: overdueDistribution,
    isLoading,
    isError,
  } = useGetStats<OverdueDistributionData[]>(
    (data) => data.overdueDistribution,
  );
  const breakpoint = useBreakpoint();

  function formatDaysOverdue(daysOverdue: string) {
    if (["xs", "sm", "md"].includes(breakpoint)) {
      return daysOverdue
        .replace(" Days", "D")
        .replace(" Week", "W")
        .replace(" Month", "M");
    }
    return daysOverdue;
  }
  const colors = [35, 50, 65, 80, 100].map(
    (strength) =>
      `color-mix(in srgb, var(--color-failure) ${strength}%, var(--color-warning))`,
  );
  if (isLoading) return <LoadingState />;
  if (isError) return <StatsError />;

  const chartData = overdueDistribution?.map((d, i) => ({
    ...d,
    fill: colors[i],
    tooltipLabel: d.daysOverdue,
    daysOverdue: formatDaysOverdue(d.daysOverdue),
  }));

  if (chartData && chartData.length === 0) {
    return <EmptyState searchMessage="No overdue tasks. Hooraay!" />;
  }

  return (
    <ResponsiveContainer>
      <BarChart
        data={chartData}
        margin={{ top: 0, right: 0, bottom: 0, left: -30 }}
      >
        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
        <XAxis
          type="category"
          dataKey="daysOverdue"
          tick={{ fill: "var(--color-text-sub)" }}
        />
        <YAxis type="number" dataKey="count" />
        <Bar dataKey="count" />
        <Tooltip
          cursor={{ fill: "var(--color-surface-muted)", opacity: 0.5 }}
          content={({ active, payload }) => {
            if (active && payload && payload.length) {
              const { tooltipLabel, fill, count } = payload[0].payload;

              return (
                <ChartToolTip
                  series={[
                    {
                      name: `${count} Task${count != 1 ? "s are" : " is"}`,
                      value: `${tooltipLabel} overdue`,
                      fill,
                    },
                  ]}
                />
              );
            }
            return null;
          }}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
