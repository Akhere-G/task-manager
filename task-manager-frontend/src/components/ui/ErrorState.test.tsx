import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ErrorState from "./ErrorState";

describe("ErrorState", () => {
  it("shows the error and retries through onRetry when given", async () => {
    const onRetry = vi.fn();
    render(<ErrorState error="Could not load tasks" onRetry={onRetry} />);

    expect(screen.getByText("Could not load tasks")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("reloads the page when retried without onRetry", async () => {
    const original = window.location;
    const reload = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...original, reload },
    });
    render(<ErrorState error="Could not load tasks" />);

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(reload).toHaveBeenCalledTimes(1);
    Object.defineProperty(window, "location", {
      configurable: true,
      value: original,
    });
  });
});
