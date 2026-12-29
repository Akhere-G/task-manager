import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { mockApi } from "../../../test/api";
import { makeTask, renderHookWithProviders } from "../../../test/render";
import type { BriefAction } from "../briefActions";
import { useRunBriefAction } from "./useRunBriefAction";

const mock = mockApi();

const dated = makeTask({ id: 1 });
const undated = makeTask({ id: 2, startAt: null, endAt: null });
const weekly = makeTask({
  id: 3,
  isRepeating: true,
  repeatBy: "weekly",
  repeatDays: [0],
});

async function runAndUndo(
  action: Extract<BriefAction, { kind: "snooze" | "priority" }>,
) {
  const { result } = renderHookWithProviders(() => useRunBriefAction());
  await act(() => result.current.run(action));
  await userEvent.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() =>
    expect(mock.history.patch).toHaveLength(action.taskIds.length),
  );
  return Object.fromEntries(
    mock.history.patch.map(({ url, data }) => [url, JSON.parse(data)]),
  );
}

describe("running a brief action", () => {
  it("undo restores previous dates", async () => {
    mock.onGet("tasks/1").reply(200, dated);
    mock.onGet("tasks/2").reply(200, undated);
    mock.onGet("tasks/3").reply(200, weekly);
    mock.onPost("/tasks/bulk-snooze").reply(200, { updated: 1, matched: 2 });
    mock.onPatch(/\/tasks\/\d/).reply(200, {});

    const restored = await runAndUndo({
      kind: "snooze",
      label: "Move to tomorrow",
      taskIds: [1, 2, 3],
      preset: "tomorrow",
    });

    expect(JSON.parse(mock.history.post[0].data)).toMatchObject({
      ids: [1, 2, 3],
      preset: "tomorrow",
    });
    expect(restored).toEqual({
      "/tasks/1": { startAt: dated.startAt, endAt: dated.endAt },
      "/tasks/2": { startAt: null, endAt: null },
      "/tasks/3": {
        startAt: weekly.startAt,
        endAt: weekly.endAt,
        repeatDays: [0],
      },
    });
  });

  it("undo restores previous priorities", async () => {
    mock.onGet("tasks/1").reply(200, makeTask({ id: 1, priority: 3 }));
    mock.onGet("tasks/2").reply(200, makeTask({ id: 2, priority: 4 }));
    mock.onPost("/tasks/bulk-priority").reply(200, { updated: 2, matched: 2 });
    mock.onPatch(/\/tasks\/\d/).reply(200, {});

    const restored = await runAndUndo({
      kind: "priority",
      label: "Make urgent",
      taskIds: [1, 2],
      priority: 1,
    });

    expect(restored).toEqual({
      "/tasks/1": { priority: 3 },
      "/tasks/2": { priority: 4 },
    });
  });

  it("shows an error with no undo when the bulk call fails", async () => {
    mock.onGet("tasks/1").reply(200, dated);
    mock.onPost("/tasks/bulk-priority").reply(500);
    const { result } = renderHookWithProviders(() => useRunBriefAction());

    await act(() =>
      result.current.run({
        kind: "priority",
        label: "Make urgent",
        taskIds: [1],
        priority: 1,
      }),
    );

    expect(await screen.findByRole("alert")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });
});
