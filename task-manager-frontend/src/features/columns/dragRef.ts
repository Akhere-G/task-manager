export type DragRef =
  { type: "task"; taskId: number } | { type: "column"; status: string };

export function readDragRef(data: unknown): DragRef | null {
  if (typeof data !== "object" || data === null || !("type" in data)) {
    return null;
  }
  if (data.type === "task" && "taskId" in data) {
    return typeof data.taskId === "number"
      ? { type: "task", taskId: data.taskId }
      : null;
  }
  if (data.type === "column" && "status" in data) {
    return typeof data.status === "string"
      ? { type: "column", status: data.status }
      : null;
  }
  return null;
}
