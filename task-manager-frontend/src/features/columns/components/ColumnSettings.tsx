import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useUpdateColumn } from "../hooks/useColumnMutations";
import { BUILTIN_STATUS } from "../../tasks/types";
import type { ColumnInput, ProjectColumn } from "../types";

interface ColumnSettingsProps {
  column: ProjectColumn;
  onDelete: () => void;
}

const fieldClass = "field px-2 py-1 text-sm";

const LOCKED_COLUMNS = new Set<string>([
  BUILTIN_STATUS.toDo,
  BUILTIN_STATUS.done,
]);

export default function ColumnSettings({
  column,
  onDelete,
}: ColumnSettingsProps) {
  const { mutate: updateColumn } = useUpdateColumn(column.projectId);
  const [name, setName] = useState(column.name);
  const [colour, setColour] = useState(column.colour);

  const save = (input: Partial<ColumnInput>) =>
    updateColumn({ id: column.id, input });
  const saveName = () => {
    const trimmed = name.trim();
    if (trimmed && trimmed !== column.name) save({ name: trimmed });
  };
  const isLocked = LOCKED_COLUMNS.has(column.name);

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-surface-muted p-2 text-sm">
      {!isLocked && (
        <label className="flex flex-col gap-1 text-text-sub">
          Name
          <input
            className={fieldClass}
            value={name}
            maxLength={50}
            onChange={(event) => setName(event.target.value)}
            onBlur={saveName}
          />
        </label>
      )}
      <label className="flex flex-col gap-1 text-text-sub">
        Colour
        <input
          type="color"
          value={colour}
          onChange={(event) => setColour(event.target.value)}
          onBlur={() => colour !== column.colour && save({ colour })}
          className="h-8 w-full cursor-pointer"
        />
      </label>
      {!isLocked && (
        <button
          type="button"
          onClick={onDelete}
          className="flex items-center gap-1 self-start text-failure"
        >
          <Trash2 size={14} aria-hidden />
          Delete column
        </button>
      )}
    </div>
  );
}
