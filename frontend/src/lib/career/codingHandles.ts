import type { CodingPlatform } from "../../types/career/codingProfiles";

/** Mirrors backend schemas/career/codingProfile.schema.ts, for instant feedback in the form. */
export const PLATFORM_INFO: Record<CodingPlatform, { label: string; pattern: RegExp; message: string; host: RegExp; example: string }> = {
  github: {
    label: "GitHub",
    pattern: /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/,
    message: "GitHub usernames use letters, numbers and single hyphens (up to 39 characters).",
    host: /^(?:www\.)?github\.com$/i,
    example: "octocat",
  },
  codeforces: {
    label: "Codeforces",
    pattern: /^[A-Za-z0-9_.-]{3,24}$/,
    message: "Codeforces handles are 3–24 letters, numbers, dots, hyphens or underscores.",
    host: /^(?:www\.)?codeforces\.com$/i,
    example: "tourist",
  },
  leetcode: {
    label: "LeetCode",
    pattern: /^[A-Za-z0-9_-]{3,30}$/,
    message: "LeetCode usernames are 3–30 letters, numbers, hyphens or underscores.",
    host: /^(?:www\.)?leetcode\.com$/i,
    example: "your_name",
  },
  hackerrank: {
    label: "HackerRank",
    pattern: /^[A-Za-z0-9_.-]{3,30}$/,
    message: "HackerRank usernames are 3–30 letters, numbers, dots, hyphens or underscores.",
    host: /^(?:www\.)?hackerrank\.com$/i,
    example: "your_name",
  },
  codechef: {
    label: "CodeChef",
    pattern: /^[A-Za-z][A-Za-z0-9_]{2,19}$/,
    message: "CodeChef usernames start with a letter and use 3–20 letters, numbers or underscores.",
    host: /^(?:www\.)?codechef\.com$/i,
    example: "your_name",
  },
};

const PREFIX_SEGMENTS = new Set(["profile", "u", "users", "user", "profiles"]);

/** "https://github.com/alice/" → "alice", "@alice" → "alice". */
export function normaliseHandle(platform: CodingPlatform, raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (/^(?:https?:\/\/)?(?:www\.)?[a-z]+\.com\//i.test(value)) {
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      if (PLATFORM_INFO[platform].host.test(url.hostname)) {
        const handle = url.pathname.split("/").filter(Boolean).find((s) => !PREFIX_SEGMENTS.has(s.toLowerCase()));
        if (handle) return decodeURIComponent(handle);
      }
    } catch {
      /* fall through */
    }
  }
  return value.replace(/^@/, "");
}

/** null when valid (or empty), otherwise the message to show. */
export function handleError(platform: CodingPlatform, raw: string): string | null {
  const h = normaliseHandle(platform, raw);
  return !h || PLATFORM_INFO[platform].pattern.test(h) ? null : PLATFORM_INFO[platform].message;
}
