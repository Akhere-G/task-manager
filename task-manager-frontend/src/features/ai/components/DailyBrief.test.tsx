import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { heldReply, mockApi } from "../../../test/api";
import { makeTask, renderWithProviders } from "../../../test/render";
import type { BriefAction } from "../briefActions";
import DailyBrief from "./DailyBrief";

const mock = mockApi();

const snooze: BriefAction = {
  kind: "snooze",
  label: "Move to tomorrow",
  taskIds: [1],
  preset: "tomorrow",
};

const focus: BriefAction = {
  kind: "focus",
  label: "Focus on the report",
  taskIds: [7],
};

async function openBrief(actions: BriefAction[]) {
  mock.onGet("/ai/daily-brief").reply(200, { brief: "Be kind.", actions });
  renderWithProviders(
    <Routes>
      <Route path="/" element={<DailyBrief />} />
      <Route path="/pomodoro/:id" element={<p>Focus timer</p>} />
    </Routes>,
  );
  await userEvent.click(
    await screen.findByRole("button", { name: "Open daily brief" }),
  );
}

const button = (action: BriefAction) =>
  screen.queryByRole("button", { name: action.label });

describe("daily brief actions", () => {
  it("shows a button for each suggested action", async () => {
    await openBrief([snooze, focus]);

    expect(button(snooze)).toBeInTheDocument();
    expect(button(focus)).toBeInTheDocument();
  });

  it("shows no actions section without actions", async () => {
    await openBrief([]);

    expect(screen.getByText("Be kind.")).toBeInTheDocument();
    expect(
      screen.queryByRole("group", { name: "Suggested actions" }),
    ).not.toBeInTheDocument();
  });

  it("opens the focus timer", async () => {
    await openBrief([focus]);

    await userEvent.click(screen.getByRole("button", { name: focus.label }));

    expect(screen.getByText("Focus timer")).toBeInTheDocument();
  });

  it("disables a running action and keeps it gone once done", async () => {
    const held = heldReply(200, { updated: 1, matched: 1 });
    mock.onGet("tasks/1").reply(200, makeTask({ id: 1 }));
    mock.onPost("/tasks/bulk-snooze").reply(held.reply);
    await openBrief([snooze]);

    await userEvent.click(screen.getByRole("button", { name: snooze.label }));

    expect(button(snooze)).toBeDisabled();
    held.release();
    await waitFor(() => expect(button(snooze)).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole("button", { name: "close" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Open daily brief" }),
    );

    expect(screen.getByText("Be kind.")).toBeInTheDocument();
    expect(button(snooze)).not.toBeInTheDocument();
    expect(
      mock.history.get.filter(({ url }) => url === "/ai/daily-brief"),
    ).toHaveLength(1);
  });

  it("keeps an action that failed", async () => {
    mock.onGet("tasks/1").reply(200, makeTask({ id: 1 }));
    mock.onPost("/tasks/bulk-snooze").reply(500);
    await openBrief([snooze]);

    await userEvent.click(screen.getByRole("button", { name: snooze.label }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(button(snooze)).toBeEnabled();
  });
});
