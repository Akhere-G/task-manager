import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ResponsiveDialog } from "../components/ui/ResponsiveDialog";
import { ToastProvider, useToast } from "./ToastContext";

function Trigger({ onUndo }: { onUndo: () => void }) {
  const { showError, showMessage } = useToast();
  return (
    <>
      <button onClick={() => showError("Could not save")}>error</button>
      <button onClick={() => showMessage("Task moved")}>plain</button>
      <button
        onClick={() =>
          showMessage("Task deleted", { label: "Undo", onClick: onUndo })
        }
      >
        with action
      </button>
    </>
  );
}

function renderTrigger(onUndo = vi.fn()) {
  render(
    <ToastProvider>
      <Trigger onUndo={onUndo} />
    </ToastProvider>,
  );
  return onUndo;
}

describe("ToastContext", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("announces a neutral message as a status that dismisses itself", () => {
    renderTrigger();

    fireEvent.click(screen.getByText("plain"));
    expect(screen.getByRole("status")).toHaveTextContent("Task moved");
    expect(
      screen.queryByRole("button", { name: "Undo" }),
    ).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("keeps a toast with an action on screen long enough to use it", () => {
    renderTrigger();

    fireEvent.click(screen.getByText("with action"));
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("runs the action and dismisses the toast when it is clicked", () => {
    const onUndo = renderTrigger();

    fireEvent.click(screen.getByText("with action"));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));

    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("dismisses a message with the close button", () => {
    renderTrigger();

    fireEvent.click(screen.getByText("plain"));
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("keeps showing errors as alerts", () => {
    renderTrigger();

    fireEvent.click(screen.getByText("error"));

    expect(screen.getByRole("alert")).toHaveTextContent("Could not save");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("keeps a toast action usable while a dialog is open", () => {
    const onUndo = vi.fn();
    const close = vi.fn();
    render(
      <ToastProvider>
        <Trigger onUndo={onUndo} />
        <ResponsiveDialog title="Edit task" close={close}>
          <p>Form</p>
        </ResponsiveDialog>
      </ToastProvider>,
    );

    fireEvent.click(screen.getByText("with action"));
    const undo = screen.getByRole("button", { name: "Undo" });

    expect(undo.closest("[inert]")).toBeNull();
    fireEvent.pointerDown(undo);
    fireEvent.mouseDown(undo);
    fireEvent.click(undo);
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
  });
});
