import type { OutreachStatus } from "../../types/network";

export const DAY_MS = 86_400_000;

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** yyyy-mm-dd in local time, for <input type="date">. */
export function toDateInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local 9am on the given yyyy-mm-dd, as ISO; "" → null. */
export function fromDateInput(value: string): string | null {
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1, 9).toISOString();
}

export const addDays = (from: Date, days: number) => new Date(from.getTime() + days * DAY_MS);

export const STATUS_TONES: Record<OutreachStatus, "neutral" | "accent" | "success" | "warning" | "danger"> = {
  draft: "neutral",
  sent: "accent",
  replied: "success",
  no_response: "warning",
  closed: "neutral",
};

/** Validation shared by the contact drawer (the server checks the same rules). */
export function isHttpsUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && u.hostname.includes(".") && !u.username && !u.password;
  } catch {
    return false;
  }
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export function mailtoHref(email: string, subject: string, body: string): string {
  const params = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean).join("&");
  return `mailto:${encodeURIComponent(email).replace(/%40/g, "@")}${params ? `?${params}` : ""}`;
}
