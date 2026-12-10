import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { mockApi } from "../test/api";
import { renderWithProviders } from "../test/render";
import ContactPage from "./Contact";

const mock = mockApi();

describe("ContactPage", () => {
  it("sends the enquiry and confirms it", async () => {
    mock.onPost("/contact").reply(200, {});
    renderWithProviders(<ContactPage />);

    await userEvent.type(screen.getByLabelText("Full name"), "Ada Lovelace");
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Message"), "A question");
    await userEvent.click(screen.getByRole("button", { name: "Send message" }));

    expect(
      await screen.findByRole("button", { name: "Message sent" }),
    ).toBeDisabled();
    expect(JSON.parse(mock.history.post[0].data)).toMatchObject({
      fullName: "Ada Lovelace",
    });
  });
});
