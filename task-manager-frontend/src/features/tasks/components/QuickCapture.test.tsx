import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../../../test/api";
import { renderWithProviders } from "../../../test/render";
import { toFormattedUTCDate } from "../../../utils/formators";
import QuickCapture from "./QuickCapture";

const mock = mockApi();

describe("QuickCapture", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 2, 10, 0));
    mock.onGet("/projects").reply(200, {
      projects: [{ id: 1, name: "Finance", parentId: null }],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("previews the parsed parts and creates the task from them", async () => {
    mock.onPost("/tasks").reply(201, {});
    renderWithProviders(<QuickCapture />);

    await userEvent.type(
      screen.getByLabelText("Quick capture"),
      "Pay rent tomorrow 9am p2 #finance @home",
    );

    const preview = await screen.findByRole("list", { name: "Parsed details" });
    expect(await within(preview).findByText("Finance")).toBeInTheDocument();
    expect(preview).toHaveTextContent("3 Mar, 09:00 - 09:30");
    expect(preview).toHaveTextContent("P2");
    expect(preview).toHaveTextContent("home");

    await userEvent.click(screen.getByRole("button", { name: "Capture" }));

    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(JSON.parse(mock.history.post[0].data)).toMatchObject({
      title: "Pay rent",
      priority: 2,
      projectId: 1,
      labelNames: ["home"],
      startAt: toFormattedUTCDate(new Date(2026, 2, 3, 9, 0)),
      endAt: toFormattedUTCDate(new Date(2026, 2, 3, 9, 30)),
    });
  });

  it("sends the repeat fields for a repeating task", async () => {
    mock.onPost("/tasks").reply(201, {});
    renderWithProviders(<QuickCapture />);

    await userEvent.type(
      screen.getByLabelText("Quick capture"),
      "Gym every mon and thu",
    );
    expect(
      screen.getByRole("list", { name: "Parsed details" }),
    ).toHaveTextContent("Every Mon and Thu");
    await userEvent.click(screen.getByRole("button", { name: "Capture" }));

    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(JSON.parse(mock.history.post[0].data)).toMatchObject({
      title: "Gym",
      isRepeating: true,
      repeatBy: "weekly",
      repeatInterval: 1,
      repeatDays: [0, 3],
      repeatTimezone: expect.any(String),
    });
  });

  it("keeps the raw text as the title when nothing is left of it", async () => {
    mock.onPost("/tasks").reply(201, {});
    renderWithProviders(<QuickCapture />);

    await userEvent.type(screen.getByLabelText("Quick capture"), "tomorrow");
    await userEvent.click(screen.getByRole("button", { name: "Capture" }));

    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(JSON.parse(mock.history.post[0].data)).toMatchObject({
      title: "tomorrow",
      startAt: toFormattedUTCDate(new Date(2026, 2, 3, 9, 0)),
    });
  });

  it("sends a title-only task and clears the box", async () => {
    mock.onPost("/tasks").reply(201, {});
    renderWithProviders(<QuickCapture />);

    await userEvent.type(screen.getByLabelText("Quick capture"), "  Call mum ");
    await userEvent.click(screen.getByRole("button", { name: "Capture" }));

    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(JSON.parse(mock.history.post[0].data)).toMatchObject({
      title: "Call mum",
      priority: 4,
      projectId: null,
      startAt: null,
      endAt: null,
    });
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText("Quick capture")).toHaveValue(""),
    );
  });

  it("keeps the text and says so when the server fails", async () => {
    mock.onPost("/tasks").reply(400, {
      errors: { labelNames: "A task can have at most 10 labels." },
    });
    renderWithProviders(<QuickCapture />);

    await userEvent.type(screen.getByLabelText("Quick capture"), "Call mum");
    await userEvent.click(screen.getByRole("button", { name: "Capture" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A task can have at most 10 labels.",
    );
    expect(screen.getByLabelText("Quick capture")).toHaveValue("Call mum");
  });
});
