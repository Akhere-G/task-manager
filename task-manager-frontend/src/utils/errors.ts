import axios from "axios";

export function getRateLimitMessage(err: unknown): string | null {
  if (!axios.isAxiosError(err) || err.response?.status !== 429) return null;

  const seconds = Number(err.response.headers?.["retry-after"]);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return "Too many attempts. Please try again later.";
  }

  const minutes = Math.ceil(seconds / 60);
  return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}

function findMessage(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (typeof value !== "object" || value === null) return null;

  for (const nested of Object.values(value)) {
    const message = findMessage(nested);
    if (message) return message;
  }
  return null;
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (!axios.isAxiosError(err)) return fallback;
  const errors = err.response?.data?.errors;
  if (errors) return findMessage(errors) ?? fallback;
  return err.response?.data?.error ?? fallback;
}
