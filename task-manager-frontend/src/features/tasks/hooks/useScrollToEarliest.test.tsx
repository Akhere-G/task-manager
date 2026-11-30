import { renderHook } from "@testing-library/react";
import { Views } from "react-big-calendar";
import { describe, expect, it } from "vitest";
import { useScrollToEarliest } from "./useScrollToEarliest";

const at = (day: string, hour: string) => ({
  start: new Date(`${day}T${hour}:00:00Z`),
  end: new Date(`${day}T${hour}:30:00Z`),
});

function calendarWithGrid() {
  const calendar = document.createElement("div");
  const grid = document.createElement("div");
  grid.className = "rbc-time-content";
  Object.defineProperty(grid, "scrollHeight", { value: 2400 });
  calendar.append(grid);
  return { containerRef: { current: calendar }, grid };
}

describe("useScrollToEarliest", () => {
  it("scrolls once for each shown week, after its tasks have loaded", () => {
    const { containerRef, grid } = calendarWithGrid();
    const events = [at("2026-03-02", "06"), at("2026-03-09", "12")];
    const { rerender } = renderHook(
      ({ day, isLoadingTasks }) =>
        useScrollToEarliest(containerRef, {
          events,
          view: Views.WEEK,
          currentDate: new Date(`${day}T00:00:00Z`),
          isLoadingTasks,
        }),
      { initialProps: { day: "2026-03-02", isLoadingTasks: false } },
    );
    expect(grid.scrollTop).toBe(600);

    rerender({ day: "2026-03-09", isLoadingTasks: true });
    expect(grid.scrollTop).toBe(600);
    rerender({ day: "2026-03-09", isLoadingTasks: false });
    expect(grid.scrollTop).toBe(1200);

    grid.scrollTop = 0;
    rerender({ day: "2026-03-11", isLoadingTasks: true });
    rerender({ day: "2026-03-11", isLoadingTasks: false });
    expect(grid.scrollTop).toBe(0);
  });
});
