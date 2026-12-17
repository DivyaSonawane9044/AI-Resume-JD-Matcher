import type { CommunitySort, CommunityTag } from "../../types/career/community";

export const TAG_LABELS: Record<CommunityTag, string> = {
  resume: "Resume",
  interview: "Interview",
  jobs: "Jobs",
  referrals: "Referrals",
  salary: "Salary",
  learning: "Learning",
  "career-switch": "Career switch",
  internships: "Internships",
  general: "General",
};

export const SORT_LABELS: Record<CommunitySort, string> = { new: "New", top: "Top", unanswered: "Unanswered" };

const rtf = typeof Intl !== "undefined" && "RelativeTimeFormat" in Intl ? new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }) : null;

/** "3 hours ago", "yesterday"; falls back to a date for anything older than a month. */
export function timeAgo(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime();
  const sec = Math.round((then - now) / 1000);
  const abs = Math.abs(sec);
  if (!rtf) return new Date(iso).toLocaleDateString();
  if (abs < 45) return "just now";
  if (abs < 3600) return rtf.format(Math.round(sec / 60), "minute");
  if (abs < 86_400) return rtf.format(Math.round(sec / 3600), "hour");
  if (abs < 30 * 86_400) return rtf.format(Math.round(sec / 86_400), "day");
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** First ~200 characters of a markdown-lite body as plain text, for feed previews. */
export function excerpt(body: string, max = 200): string {
  const plain = body
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length <= max ? plain : `${plain.slice(0, max - 1).trimEnd()}…`;
}
