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
import { FormInput } from "../../../components/ui";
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

      <div className="flex items-center gap-2">
        <FormInput
          value={view}
          handleChange={(e) => setView(e.target.value as View)}
          name="view"
          options={[
            { value: Views.MONTH, name: "Month" },
            { value: Views.WEEK, name: "Week" },
            { value: Views.DAY, name: "Day" },
          ]}
        />

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`Go to previous ${unit}`}
            onClick={goToBack}
            className="btn-secondary"
          >
            <ChevronLeft aria-hidden size={16} />
          </button>
          <button
            type="button"
            aria-label="Go to current date"
            onClick={() => setCurrentDate(new Date())}
            className="btn-secondary text-sm"
          >
            Today
          </button>
          <button
            type="button"
            aria-label={`Go to next ${unit}`}
            onClick={goToNext}
            className="btn-secondary"
          >
            <ChevronRight aria-hidden size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
