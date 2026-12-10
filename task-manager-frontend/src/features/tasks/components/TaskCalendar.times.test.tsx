import { describe, expect, it } from "vitest";
import { mockApi } from "../../../test/api";
import { makeTask, renderWithProviders } from "../../../test/render";
import TaskCalendar from "./TaskCalendar";

const mock = mockApi();

function renderCalendar(view: "week" | "day") {
  mock.onGet("/projects").reply(200, { projects: [] });
  mock.onGet("/labels").reply(200, { labels: [] });
  return renderWithProviders(
    <TaskCalendar
      tasks={[
        makeTask({
          id: 1,
          title: "Design review",
          startAt: "2026-03-02T14:00:00Z",
          endAt: "2026-03-02T15:30:00Z",
        }),
      ]}
      isLoadingTasks={false}
      currentDate={new Date("2026-03-02T00:00:00Z")}
      setCurrentDate={() => {}}
    />,
    { route: `/?cal=${view}` },
  );
}

describe("calendar times", () => {
  it.each(["week", "day"] as const)(
    "reads the %s view on a 24-hour clock",
    (view) => {
      const { container } = renderCalendar(view);

      expect(container).toHaveTextContent("Design review");
      expect(container).toHaveTextContent(/14:00\s*[-–]\s*15:30/);
      expect(container).toHaveTextContent("13:00");
      expect(container).not.toHaveTextContent(/\b[AP]M\b/i);
    },
  );
});
