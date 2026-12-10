import {
  addDays,
  addMonths,
  addWeeks,
  endOfWeek,
  format,
  isSameMonth,
  isSameYear,
  startOfWeek,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Views, type View } from "react-big-calendar";
import { WEEK_OPTIONS } from "../utils";

interface CustomToolbarInterface {
  view: View;
  currentDate: Date;
  setCurrentDate: (newDate: Date) => void;
  setView: (view: View) => void;
}

const UNIT_NAMES: Partial<Record<View, string>> = {
  [Views.MONTH]: "month",
  [Views.WEEK]: "week",
  [Views.DAY]: "day",
};

const stepClass =
  "cursor-pointer rounded px-2.5 py-1 text-sm text-text-main hover:bg-surface-muted";

export default function CustomToolbar({
  view,
  currentDate,
  setCurrentDate,
  setView,
}: CustomToolbarInterface) {
  const shift = (direction: 1 | -1) => {
    if (view === Views.MONTH) setCurrentDate(addMonths(currentDate, direction));
    else if (view === Views.WEEK)
      setCurrentDate(addWeeks(currentDate, direction));
    else setCurrentDate(addDays(currentDate, direction));
  };
  const goToBack = () => shift(-1);
  const goToNext = () => shift(1);
  let dateStr = format(currentDate, "MMMM yyyy");

  if (view === Views.WEEK) {
    const startWeek = startOfWeek(currentDate, WEEK_OPTIONS);
    const endWeek = endOfWeek(currentDate, WEEK_OPTIONS);
    const sameMonth = isSameMonth(endWeek, startWeek);
    const sameYear = isSameYear(endWeek, startWeek);
    let formatStr = "do";
    if (!sameMonth) formatStr += " MMM";
    if (!sameYear) formatStr += " yyyy";
    dateStr = `${format(startWeek, formatStr)} - ${format(endWeek, "do MMM yyyy")}`;
  }
  if (view === Views.DAY) {
    dateStr = format(currentDate, "do MMM yyyy");
  }
  const unit = UNIT_NAMES[view] ?? "day";

  return (
    <div className="mb-4 flex flex-col items-center justify-between gap-2 md:flex-row">
      <h2 className="text-base font-semibold text-text-main">{dateStr}</h2>

      <div className="flex items-stretch gap-2">
        <select
          aria-label="Calendar view"
          value={view}
          onChange={(e) => setView(e.target.value as View)}
          className="rounded-md border border-border bg-surface px-2 text-sm text-text-main"
        >
          <option value={Views.MONTH}>Month</option>
          <option value={Views.WEEK}>Week</option>
          <option value={Views.DAY}>Day</option>
        </select>

        <div className="flex gap-0.5 rounded-md border border-border bg-surface p-0.5">
          <button
            type="button"
            aria-label={`Go to previous ${unit}`}
            onClick={goToBack}
            className={stepClass}
          >
            <ChevronLeft aria-hidden size={16} />
          </button>
          <button
            type="button"
            aria-label="Go to current date"
            onClick={() => setCurrentDate(new Date())}
            className={stepClass}
          >
            Today
          </button>
          <button
            type="button"
            aria-label={`Go to next ${unit}`}
            onClick={goToNext}
            className={stepClass}
          >
            <ChevronRight aria-hidden size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
