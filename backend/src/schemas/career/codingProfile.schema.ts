import { z } from "zod";
import type { CodingPlatform } from "../../models/career/CodingProfile.js";

/**
 * Handle formats per platform. People often paste a profile URL or "@handle", so both are reduced
 * to the bare handle before the format check.
 */
export const HANDLE_RULES: Record<CodingPlatform, { pattern: RegExp; message: string; host: RegExp }> = {
  // 1–39 chars, letters/digits/single hyphens, no leading or trailing hyphen.
  github: {
    pattern: /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/,
    message: "GitHub usernames use letters, numbers and single hyphens (up to 39 characters).",
    host: /^(?:www\.)?github\.com$/i,
  },
  codeforces: {
    pattern: /^[A-Za-z0-9_.-]{3,24}$/,
    message: "Codeforces handles are 3–24 letters, numbers, dots, hyphens or underscores.",
    host: /^(?:www\.)?codeforces\.com$/i,
  },
  leetcode: {
    pattern: /^[A-Za-z0-9_-]{3,30}$/,
    message: "LeetCode usernames are 3–30 letters, numbers, hyphens or underscores.",
    host: /^(?:www\.)?leetcode\.com$/i,
  },
  hackerrank: {
    pattern: /^[A-Za-z0-9_.-]{3,30}$/,
    message: "HackerRank usernames are 3–30 letters, numbers, dots, hyphens or underscores.",
    host: /^(?:www\.)?hackerrank\.com$/i,
  },
  codechef: {
    pattern: /^[A-Za-z][A-Za-z0-9_]{2,19}$/,
    message: "CodeChef usernames start with a letter and use 3–20 letters, numbers or underscores.",
    host: /^(?:www\.)?codechef\.com$/i,
  },
};

/** Path segments that come before the handle in profile URLs (github.com/alice, codeforces.com/profile/alice, leetcode.com/u/alice, …). */
const PREFIX_SEGMENTS = new Set(["profile", "u", "users", "user", "profiles"]);

/** "https://github.com/alice/" → "alice", "@alice" → "alice". Anything else is returned trimmed. */
export function normaliseHandle(platform: CodingPlatform, raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (/^(?:https?:\/\/)?(?:www\.)?[a-z]+\.com\//i.test(value)) {
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      if (HANDLE_RULES[platform].host.test(url.hostname)) {
        const segments = url.pathname.split("/").filter(Boolean);
        const handle = segments.find((s) => !PREFIX_SEGMENTS.has(s.toLowerCase()));
        if (handle) return decodeURIComponent(handle);
      }
    } catch {
      /* fall through to the format check */
    }
  }
  return value.replace(/^@/, "");
}

const handle = (platform: CodingPlatform) =>
  z
    .string()
    .max(200)
    .transform((s) => normaliseHandle(platform, s))
    .refine((s) => s === "" || HANDLE_RULES[platform].pattern.test(s), { message: HANDLE_RULES[platform].message });

/** PUT /api/coding-profiles. Omitted platforms stay as they are; "" clears a handle. */
export const updateCodingProfileSchema = z
  .object({
    github: handle("github").optional(),
    codeforces: handle("codeforces").optional(),
    leetcode: handle("leetcode").optional(),
    hackerrank: handle("hackerrank").optional(),
    codechef: handle("codechef").optional(),
  })
  .strict();
export type UpdateCodingProfileInput = z.infer<typeof updateCodingProfileSchema>;
