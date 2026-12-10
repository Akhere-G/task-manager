import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi } from "../test/api";
import { renderWithProviders } from "../test/render";
import AboutPage from "./About";

const mock = mockApi();

describe("AboutPage", () => {
  it("offers the demo to visitors", async () => {
    mock.onGet("/auth/me").reply(401);
    renderWithProviders(<AboutPage />, { withAuth: true });

    expect(
      await screen.findByRole("link", { name: "Try demo" }),
    ).toHaveAttribute("href", "/demo");
  });

  it("does not offer the demo to a signed-in user", async () => {
    mock.onGet("/auth/me").reply(200, { user: { id: 1, firstName: "Ada" } });
    renderWithProviders(<AboutPage />, { withAuth: true });

    await screen.findByRole("heading", { level: 1 });
    await waitFor(() =>
      expect(
        screen.queryByRole("link", { name: "Try demo" }),
      ).not.toBeInTheDocument(),
    );
  });
});
