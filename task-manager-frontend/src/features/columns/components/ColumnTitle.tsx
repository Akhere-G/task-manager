import { formatTaskTotals } from "../../tasks/utils";

interface ColumnTitleProps {
  name: string;
  total: number;
  totalMinutes: number;
}

export default function ColumnTitle({
  name,
  total,
  totalMinutes,
}: ColumnTitleProps) {
  return (
    <div className="min-w-0 flex-1">
      <h2 className="text-sm font-semibold text-text-main wrap-break-word">
        {name}
      </h2>
      <p className="text-xs text-text-sub tabular-nums">
        {formatTaskTotals(total, totalMinutes)}
      </p>
    </div>
  );
}
