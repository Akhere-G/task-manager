import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import FormInput from "./FormInput";

const baseProps = {
  label: "Title",
  name: "title",
  value: "",
  handleChange: () => {},
};

describe("FormInput", () => {
  it.each([
    ["input", {}],
    ["textarea", { textarea: true }],
    ["select", { options: [{ name: "One", value: "1" }] }],
  ])("links the %s to its error message", (_, extra) => {
    render(
      <FormInput {...baseProps} {...extra} errorMessage="Title is required" />,
    );

    const field = screen.getByLabelText("Title");
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Title is required");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAttribute("aria-describedby", alert.id);
    expect(alert.id).not.toBe("");
  });

  it("is not marked invalid without an error", () => {
    render(<FormInput {...baseProps} />);

    const field = screen.getByLabelText("Title");
    expect(field).not.toHaveAttribute("aria-invalid");
    expect(field).not.toHaveAttribute("aria-describedby");
  });

  it("is not marked invalid before it has been touched", () => {
    render(
      <FormInput
        {...baseProps}
        errorMessage="Title is required"
        touched={false}
      />,
    );

    const field = screen.getByLabelText("Title");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(field).not.toHaveAttribute("aria-invalid");
    expect(field).not.toHaveAttribute("aria-describedby");
  });
});
