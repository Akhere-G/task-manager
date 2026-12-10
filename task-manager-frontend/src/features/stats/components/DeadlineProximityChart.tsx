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
import useGetStats from "../hooks/useGetStats";
import StatsError from "./StatsError";
import { capitalise } from "../../../utils/formators";
import useProjectColours from "../../projects/hooks/useProjectColours";
import ChartToolTip from "./ChartToolTip";
import type { DeadlineProximityData } from "../api";

export default function DeadlineProximityChart() {
  const colourFor = useProjectColours();
  const {
    data: deadlineProximity,
    isLoading,
    isError,
  } = useGetStats<DeadlineProximityData[]>((data) => data.deadlineProximity);

  const getBarColor = (score: number) => {
    const tone = score >= 0 ? "success" : "failure";
    const days = Math.abs(score);
    const strength = [3, 7, 14, 30].filter((limit) => days > limit).length;
    return `color-mix(in srgb, var(--color-${tone}) ${40 + strength * 15}%, var(--color-surface))`;
  };

  if (isLoading) return <LoadingState />;
  if (isError) return <StatsError />;

  const chartData = deadlineProximity?.map((d) => ({
    ...d,
    fill: getBarColor(d.score),
  }));

  if (chartData && chartData.length === 0) {
    return <EmptyState searchMessage="No tasks pending or overdue." />;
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
          dataKey="project"
          tick={{ fill: "var(--color-text-sub)" }}
        />
        <YAxis type="number" dataKey="score" />
        <Bar dataKey="score" />
        <Tooltip
          cursor={{ fill: "var(--color-surface-muted)", opacity: 0.5 }}
          content={({ active, payload, label }) => {
            if (active && payload && payload.length) {
              const val = payload[0].value as number;
              const isAhead = val >= 0;
              return (
                <ChartToolTip
                  title={{
                    name: capitalise(String(label)).replace("-", " "),
                    fill: colourFor(String(label)),
                  }}
                  series={[
                    {
                      name: isAhead ? "Ahead by " : "Behind by ",
                      value: Math.abs(Math.round(val)) + " days",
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
