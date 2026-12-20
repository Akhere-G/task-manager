import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { useViewport } from "../../test/viewport";
import { ResponsiveMenu } from "./ResponsiveMenu";

function renderMenu() {
  const onPick = vi.fn();
  render(
    <ResponsiveMenu label="Group actions" trigger="..." triggerClassName="">
      {(close) => (
        <button
          role="menuitem"
          onClick={() => {
            close();
            onPick();
          }}
        >
          Pick
        </button>
      )}
    </ResponsiveMenu>,
  );
  return onPick;
}

describe.each(["desktop", "mobile"] as const)(
  "ResponsiveMenu on %s",
  (viewport) => {
    useViewport(viewport);

    it("picks an item and closes, and closes on Escape", async () => {
      const user = userEvent.setup();
      const onPick = renderMenu();
      const trigger = screen.getByRole("button", { name: "Group actions" });

      await user.click(trigger);
      await user.click(screen.getByRole("menuitem", { name: "Pick" }));
      expect(onPick).toHaveBeenCalled();
      await vi.waitFor(() =>
        expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
      );

      await user.click(trigger);
      await user.keyboard("{Escape}");
      await vi.waitFor(() =>
        expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
      );
    });
  },
);
