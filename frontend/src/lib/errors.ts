import { ApiError } from "./api";

/** Turns API validation details into { field: message } for inline form errors. */
export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError) || err.code !== "VALIDATION_ERROR" || !Array.isArray(err.details)) return {};
  const out: Record<string, string> = {};
  for (const d of err.details as { path: string; message: string }[]) out[d.path] ??= d.message;
  return out;
}

export function errorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string | null {
  if (!err) return null;
  if (err instanceof ApiError) return err.code === "VALIDATION_ERROR" ? "Please fix the highlighted fields." : err.message;
  return fallback;
}
