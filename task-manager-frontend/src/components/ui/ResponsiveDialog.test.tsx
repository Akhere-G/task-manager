import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { useViewport } from "../../test/viewport";
import { ResponsiveDialog } from "./ResponsiveDialog";

describe.each(["desktop", "mobile"] as const)(
  "ResponsiveDialog on %s",
  (viewport) => {
    useViewport(viewport);

    it("is a dialog named by its title that holds focus and closes on Escape", async () => {
      const close = vi.fn();
      render(
        <ResponsiveDialog title="Delete task" close={close}>
          <p>Sure?</p>
        </ResponsiveDialog>,
      );

      const dialog = screen.getByRole("dialog", { name: "Delete task" });
      await vi.waitFor(() => expect(dialog).toHaveFocus());
      expect(dialog.dataset.slot).toBe(
        viewport === "mobile" ? "drawer-popup" : "dialog-content",
      );

      await userEvent.keyboard("{Escape}");
      expect(close).toHaveBeenCalled();
    });
  },
);
