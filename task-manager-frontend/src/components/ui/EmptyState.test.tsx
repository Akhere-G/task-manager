import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import EmptyState from "./EmptyState";

describe("EmptyState", () => {
  it("runs the action when its button is clicked", async () => {
    const onClick = vi.fn();
    render(
      <EmptyState
        searchMessage="No tasks yet"
        action={{ label: "Create a task", onClick }}
      />,
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Create a task" }),
    );

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("shows only the message when there is no action", () => {
    render(<EmptyState searchMessage="No tasks yet" />);

    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
