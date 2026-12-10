import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Popup from "./Popup";

describe("Popup", () => {
  it("is a modal dialog named by its title that holds focus", () => {
    render(
      <Popup title="Delete task" close={() => {}}>
        <p>Sure?</p>
      </Popup>,
    );

    const dialog = screen.getByRole("dialog", { name: "Delete task" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveFocus();
  });

  it("makes the rest of the page inert while open and restores it on unmount", () => {
    const { container, unmount } = render(
      <>
        <p>App content</p>
        <Popup title="Delete task" close={() => {}}>
          <p>Sure?</p>
        </Popup>
      </>,
    );

    expect(container).toHaveAttribute("inert");
    expect(screen.getByRole("dialog").closest("[inert]")).toBeNull();

    unmount();

    expect(container).not.toHaveAttribute("inert");
  });
});
