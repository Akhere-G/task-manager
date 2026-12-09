import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi } from "../../../test/api";
import { lowestCommonAncestor } from "../../../test/dom";
import { makeTask, renderWithProviders } from "../../../test/render";
import BoardTaskCard from "./BoardTaskCard";

const mock = mockApi();

const roadmap = {
  id: 7,
  name: "Roadmap",
  colour: "#2563eb",
  parentId: null,
  position: 0,
};

const sprint = { ...roadmap, id: 8, name: "Sprint", parentId: 7, position: 1 };

function renderCard(task = makeTask(), route = "/?project=7") {
  mock.onGet("/projects").reply(200, { projects: [roadmap, sprint] });
  mock.onGet("/labels").reply(200, { labels: [] });
  return renderWithProviders(<BoardTaskCard task={task} />, { route });
}

describe("BoardTaskCard", () => {
  it("puts the date range and the duration on one line below the title", async () => {
    renderCard(
      makeTask({
        title: "Draft the spec",
        startAt: "2026-03-02T09:00:00Z",
        endAt: "2026-03-02T10:30:00Z",
      }),
    );

    const range = screen.getByText(/09:00 - 10:30/);
    const duration = screen.getByText(/1h 30m/);

    const line = lowestCommonAncestor(range, duration);
    expect(line).not.toBeNull();
    expect(line).not.toHaveTextContent("Draft the spec");
  });

  it("leaves the project off a task of the board's own project", async () => {
    renderCard(makeTask({ title: "Own task", projectId: 7 }));

    await screen.findByText("Own task");

    expect(screen.queryByText("Roadmap")).not.toBeInTheDocument();
  });

  it("names the sub-project of a task that belongs to one", async () => {
    renderCard(makeTask({ title: "Nested task", projectId: 8 }));

    expect(await screen.findByText("Roadmap / Sprint")).toBeVisible();
  });

  it("flags priorities one to three and shows nothing for the default", () => {
    const { unmount } = renderCard(makeTask({ priority: 2 }));
    expect(screen.getByRole("img", { name: "Priority 2" })).toBeInTheDocument();
    unmount();

    renderCard(makeTask({ priority: 4 }));

    expect(screen.queryByRole("img", { name: /Priority/ })).toBeNull();
    expect(screen.queryByText("P4")).toBeNull();
  });
});
