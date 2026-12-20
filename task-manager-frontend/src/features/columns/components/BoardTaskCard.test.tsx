import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi } from "../../../test/api";
import { lowestCommonAncestor } from "../../../test/dom";
import { makeTask, renderWithProviders } from "../../../test/render";
import BoardTaskCard from "./BoardTaskCard";

const mock = mockApi();

function renderCard(task = makeTask()) {
  mock.onGet("/labels").reply(200, { labels: [] });
  return renderWithProviders(<BoardTaskCard task={task} />);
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

  it("flags priorities one to three and shows nothing for the default", () => {
    const { unmount } = renderCard(makeTask({ priority: 2 }));
    expect(screen.getByRole("img", { name: "Priority 2" })).toBeInTheDocument();
    unmount();

    renderCard(makeTask({ priority: 4 }));

    expect(screen.queryByRole("img", { name: /Priority/ })).toBeNull();
    expect(screen.queryByText("P4")).toBeNull();
  });
});
