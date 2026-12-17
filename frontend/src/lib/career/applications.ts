import type { Application } from "../../types/career/application";

/** Platforms offered in the add/edit form (free text is still allowed). */
export const PLATFORMS = ["LinkedIn", "Naukri", "Indeed", "Wellfound", "Cutshort", "Instahyre", "Company site", "Referral", "Email"] as const;

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

/** "₹8L–12L", "₹8L+", "up to ₹12L", or "" when no salary is set. */
export function formatSalary({ min, max, currency }: Application["salary"]): string {
  const symbol = currency === "INR" ? "₹" : currency === "USD" ? "$" : currency === "EUR" ? "€" : `${currency} `;
  const fmt = (n: number) => `${symbol}${compact.format(n)}`;
  if (min != null && max != null) return min === max ? fmt(min) : `${fmt(min)}–${fmt(max)}`;
  if (min != null) return `${fmt(min)}+`;
  if (max != null) return `up to ${fmt(max)}`;
  return "";
}

/** Matches a free-text query against title, company, location and platform (case-insensitive). */
export function matchesQuery(a: Application, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return `${a.title} ${a.company} ${a.location} ${a.platform}`.toLowerCase().includes(q);
}

/** yyyy-mm-dd for <input type="date"> from an ISO string, in local time. */
export function toDateInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** A date input value to an ISO string at 9:00 local time (reminders land in the morning), or null. */
export function fromDateInput(value: string): string | null {
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y!, m! - 1, d!, 9, 0, 0).toISOString();
}

/** Whole days from now until `iso` (negative when it's in the past). */
export function daysUntil(iso: string, now = new Date()): number {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const d = new Date(iso);
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((day - start) / 86_400_000);
}
