import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import InfoTip from "./InfoTip";

describe("InfoTip", () => {
  it("shows its text on a tap and hides it on a press elsewhere", async () => {
    render(<InfoTip label="About Activity" text="Activity this year." />);

    await userEvent.click(
      screen.getByRole("button", { name: "About Activity" }),
    );

    expect(screen.getByRole("tooltip")).toHaveTextContent(
      "Activity this year.",
    );

    fireEvent.pointerDown(document.body);

    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });
});
