import { useId } from "react";
import InlineError from "./InlineError";

export interface FormInputprops {
  label?: string;
  name: string;
  id?: string;
  type?: string;
  value: string | number;
  handleChange: (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => void;
  handleBlur?: (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => void;
  touched?: boolean;
  errorMessage?: string;
  options?: { name: string; value: string }[];
  formClassNames?: string;
  textarea?: boolean;
  optional?: boolean;
}

export default function FormInput({
  label,
  name,
  id = name,
  type = "text",
  value,
  handleChange,
  handleBlur = () => {},
  touched = true,
  errorMessage,
  options,
  formClassNames = "",
  textarea = false,
  optional = false,
}: FormInputprops) {
  const errorId = useId();
  const hasError = Boolean(errorMessage) && touched;
  const errorProps = hasError
    ? { "aria-invalid": true, "aria-describedby": errorId }
    : {};

  return (
    <div className={"group flex flex-col text-text-main " + formClassNames}>
      {label && (
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <label
            htmlFor={id}
            className="group-focus-within:text-accent text-sm font-bold text-text-main"
          >
            {label}
          </label>
          {optional && <span className="text-xs text-text-sub">Optional</span>}
        </div>
      )}
      {!options && !textarea && (
        <input
          id={id}
          className="field"
          name={name}
          type={type}
          value={value}
          onChange={handleChange}
          onBlur={handleBlur}
          {...errorProps}
        />
      )}
      {options && !textarea && (
        <select
          className="field"
          id={id}
          name={name}
          value={value}
          onChange={(e) => handleChange(e)}
          onBlur={handleBlur}
          {...errorProps}
        >
          {options.map(({ name, value }) => (
            <option key={name} value={value}>
              {name}
            </option>
          ))}
        </select>
      )}
      {textarea && !options && (
        <textarea
          className="field resize-none"
          id={id}
          name={name}
          value={value}
          onChange={handleChange}
          onBlur={handleBlur}
          {...errorProps}
          rows={6}
        />
      )}
      {hasError && <InlineError id={errorId}>{errorMessage}</InlineError>}
    </div>
  );
}
