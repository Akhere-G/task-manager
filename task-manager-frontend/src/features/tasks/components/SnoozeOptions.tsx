import { useState } from "react";

import { menuItemClass } from "../../../components/ui/menuStyles";
import { SNOOZE_DAY_CHOICES } from "../snoozeChoices";
import type { SnoozePreset } from "../types";

interface SnoozeOptionsProps {
  hasNextOccurrence: boolean;
  onChoose: (preset: SnoozePreset, day?: string) => void;
}

export default function SnoozeOptions({
  hasNextOccurrence,
  onChoose,
}: SnoozeOptionsProps) {
  const [day, setDay] = useState("");

  return (
    <>
      {SNOOZE_DAY_CHOICES.map(({ value, name }) => (
        <button
          key={value}
          type="button"
          role="menuitem"
          className={menuItemClass}
          onClick={() => onChoose(value)}
        >
          {name}
        </button>
      ))}
      <div className="flex flex-col gap-1 px-3 text-sm">
        <label className="flex flex-col gap-1">
          Pick date
          <input
            type="date"
            value={day}
            onChange={(event) => setDay(event.target.value)}
          />
        </label>
        <button
          type="button"
          role="menuitem"
          disabled={!day}
          className={`${menuItemClass} text-center font-medium hover:bg-transparent`}
          onClick={() => onChoose("date", day)}
        >
          Snooze to date
        </button>
      </div>
      {hasNextOccurrence && (
        <button
          type="button"
          role="menuitem"
          className={menuItemClass}
          onClick={() => onChoose("next_occurrence")}
        >
          Next occurrence
        </button>
      )}
    </>
  );
}
