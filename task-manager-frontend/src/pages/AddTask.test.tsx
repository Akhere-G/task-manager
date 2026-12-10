import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { mockApi } from "../test/api";
import { makeTask, renderWithProviders } from "../test/render";
import AddTask from "./AddTask";

const mock = mockApi();

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

beforeEach(() => {
  mock.onGet("/projects").reply(200, { projects: [] });
  mock.onGet("/labels").reply(200, { labels: [] });
});

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/addtask" element={<AddTask />} />
      <Route path="*" element={<Where />} />
    </Routes>,
    { history: ["/", "/addtask"] },
  );
}

const aiInput = () => screen.getByPlaceholderText(/Describe the task/i);

describe("AddTask page", () => {
  it("has one page title, even with the CSV importer open", async () => {
    renderPage();

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.getByRole("heading", { level: 1, name: "Add task" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Magic Populate")).not.toBeInTheDocument();
    expect(screen.queryByText("Set new goals manually.")).not.toBeInTheDocument();

    await userEvent.click(screen.getByText("Import from CSV"));

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("keeps the CSV importer hidden until Import from CSV is chosen", async () => {
    renderPage();

    expect(
      screen.queryByRole("button", { name: "Upload CSV" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /template/i }),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByText("Import from CSV"));

    expect(
      screen.getByRole("button", { name: "Upload CSV" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Download Simple template/i }),
    ).toBeInTheDocument();
  });

  it("fills the form from the described task", async () => {
    mock.onPost("/ai/parse-task").reply(200, {
      title: "Dentist appointment",
      description: null,
      projectId: null,
      startAt: "2026-03-02 15:00:00",
      endAt: "2026-03-02 16:00:00",
      isRepeating: false,
      repeatBy: null,
      repeatUntil: "",
    });
    renderPage();

    await userEvent.type(aiInput(), "Dentist tomorrow at 3pm");
    await userEvent.click(screen.getByRole("button", { name: "Fill form" }));

    await waitFor(() =>
      expect(screen.getByLabelText("Title")).toHaveValue("Dentist appointment"),
    );
    expect(aiInput()).toHaveValue("");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.getByRole("heading", { level: 1, name: "Add task" }),
    ).toBeInTheDocument();
  });

  it("goes back and confirms with a toast whose View opens the new task", async () => {
    mock
      .onPost("/tasks")
      .reply(201, makeTask({ id: 42, title: "Write quarterly report" }));
    renderPage();

    await userEvent.type(
      screen.getByLabelText("Title"),
      "Write quarterly report",
    );
    await userEvent.click(screen.getByRole("button", { name: "Add task" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Task added");
    expect(await screen.findByTestId("where")).toHaveTextContent(/^\/$/);
    expect(JSON.parse(mock.history.post[0].data)).toMatchObject({
      title: "Write quarterly report",
    });

    await userEvent.click(screen.getByRole("button", { name: "View" }));

    expect(screen.getByTestId("where")).toHaveTextContent("/?task=42");
  });

  it("stays on the form without a toast when saving fails", async () => {
    mock.onPost("/tasks").reply(500);
    renderPage();

    await userEvent.type(screen.getByLabelText("Title"), "Write report");
    await userEvent.click(screen.getByRole("button", { name: "Add task" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not send data",
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByTestId("where")).not.toBeInTheDocument();
  });
});
