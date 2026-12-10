import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PageHeader from "./PageHeader";

describe("PageHeader", () => {
  it("renders the title as the single page heading with its count and actions", () => {
    render(
      <PageHeader
        title="Tasks"
        count={117}
        actions={<button>New task</button>}
      />,
    );

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Tasks",
    );
    expect(screen.getByText("117")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "New task" }),
    ).toBeInTheDocument();
  });

  it("shows no count when none is given", () => {
    render(<PageHeader title="Trash" />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      /^Trash$/,
    );
  });
});
