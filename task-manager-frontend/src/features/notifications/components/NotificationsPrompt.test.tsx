import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/render";
import NotificationsPrompt from "./NotificationsPrompt";

vi.mock("../utils", () => ({
  ensureServiceWorker: vi.fn(),
  checkSubscriptionStatus: vi.fn().mockResolvedValue(false),
  registerAndSubscribe: vi.fn().mockRejectedValue(new Error("blocked")),
}));

describe("NotificationsPrompt", () => {
  it("says so when subscribing fails", async () => {
    renderWithProviders(<NotificationsPrompt />);

    await userEvent.click(
      await screen.findByRole("button", { name: "Subscribe" }),
    );

    expect(
      await screen.findByText("Could not turn on notifications."),
    ).toBeInTheDocument();
  });
});
