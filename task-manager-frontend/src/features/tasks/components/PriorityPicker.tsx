import { useId } from "react";
import { InlineError } from "../../../components/ui";
import { priorityOptions } from "../constants";

const dotColours: Record<number, string> = {
  1: "bg-red-500",
  2: "bg-orange-500",
  3: "bg-blue-500",
};

interface PriorityPickerProps {
  value: number;
  onChange: (priority: number) => void;
  error?: string;
}

export default function PriorityPicker({
  value,
  onChange,
  error,
}: PriorityPickerProps) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <fieldset
      role="radiogroup"
      aria-describedby={error ? errorId : undefined}
      className="flex flex-col"
    >
      <legend className="mb-2 text-sm font-bold text-text-main">
        Priority
      </legend>
      <div className="grid grid-cols-4 gap-1 rounded-md border border-border p-1">
        {priorityOptions.map(({ name, value: optionValue }) => {
          const priority = Number(optionValue);
          return (
            <label key={optionValue} className="cursor-pointer">
              <input
                type="radio"
                name={id}
                aria-label={name.replace(" · ", ", ")}
                className="peer sr-only"
                checked={value === priority}
                onChange={() => onChange(priority)}
              />
              <span className="flex items-center justify-center gap-2 rounded-md border border-transparent p-2 text-sm text-text-sub peer-checked:border-border peer-checked:bg-surface-muted peer-checked:text-text-main peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
                {dotColours[priority] && (
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${dotColours[priority]}`}
                  />
                )}
                P{priority}
              </span>
            </label>
          );
        })}
      </div>
      {error && <InlineError id={errorId}>{error}</InlineError>}
    </fieldset>
  );
}
