import { useState } from "react";
import { ResponsiveDialog } from "../../../components/ui";
import { BUILTIN_STATUS } from "../../tasks/types";
import { useDeleteColumn } from "../hooks/useColumnMutations";
import type { DeleteChoice, ProjectColumn } from "../types";

interface DeleteColumnDialogProps {
  column: ProjectColumn;
  otherColumns: ProjectColumn[];
  close: () => void;
}

const TRASH = "trash";

export default function DeleteColumnDialog({
  column,
  otherColumns,
  close,
}: DeleteColumnDialogProps) {
  const [destination, setDestination] = useState(() =>
    String(
      otherColumns.find((other) => other.name === BUILTIN_STATUS.toDo)?.id,
    ),
  );
  const { mutate: deleteColumn, isPending } = useDeleteColumn(column.projectId);

  const confirm = () => {
    const choice: DeleteChoice =
      destination === TRASH
        ? { trashTasks: true }
        : { moveToId: Number(destination) };
    deleteColumn({ id: column.id, choice }, { onSuccess: close });
  };

  return (
    <ResponsiveDialog
      title={`Delete "${column.name}"`}
      close={close}
      handleConfirm={confirm}
      confirmDisabled={isPending}
      actionText="Delete column"
    >
      <label className="flex flex-col gap-2 text-text-main">
        Its tasks
        <select
          value={destination}
          onChange={(event) => setDestination(event.target.value)}
          className="field px-2 py-1"
        >
          {otherColumns.map((other) => (
            <option key={other.id} value={other.id}>
              Move to {other.name}
            </option>
          ))}
          <option value={TRASH}>Move to trash</option>
        </select>
      </label>
    </ResponsiveDialog>
  );
}
