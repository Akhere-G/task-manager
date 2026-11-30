import { format, startOfWeek } from "date-fns";
import { useEffect, useRef, type RefObject } from "react";
import { Views, type View } from "react-big-calendar";
import { earliestStartInView, minuteOfDay, WEEK_OPTIONS } from "../utils";

const MINUTES_PER_DAY = 24 * 60;

interface ScrollTarget {
  events: { start: Date; end: Date }[];
  view: View;
  currentDate: Date;
  isLoadingTasks: boolean;
}

export function useScrollToEarliest(
  containerRef: RefObject<HTMLElement | null>,
  { events, view, currentDate, isLoadingTasks }: ScrollTarget,
) {
  const scrolledPeriod = useRef("");

  useEffect(() => {
    const periodStart =
      view === Views.WEEK
        ? startOfWeek(currentDate, WEEK_OPTIONS)
        : currentDate;
    const period = `${view} ${format(periodStart, "yyyy-MM-dd")}`;
    if (isLoadingTasks || scrolledPeriod.current === period) return;
    scrolledPeriod.current = period;

    const grid = containerRef.current?.querySelector(".rbc-time-content");
    const start = earliestStartInView(events, view, currentDate);
    if (grid && start) {
      grid.scrollTop =
        (grid.scrollHeight * minuteOfDay(start)) / MINUTES_PER_DAY;
    }
  }, [containerRef, events, view, currentDate, isLoadingTasks]);
}
