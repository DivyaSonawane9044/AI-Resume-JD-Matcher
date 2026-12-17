/**
 * HTML → plain text for job descriptions. The output is plain text only (the frontend
 * renders it as text, never as HTML), so no markup from a source can reach the page.
 */

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", bull: "•", middot: "·", trade: "™", reg: "®", copy: "©",
  euro: "€", pound: "£", rupee: "₹", times: "×", eacute: "é", uuml: "ü", ouml: "ö", auml: "ä", szlig: "ß",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : "";
    }
    return NAMED[code.toLowerCase()] ?? m;
  });
}

export const DESCRIPTION_MAX = 20_000;

export function htmlToText(input: string | null | undefined, max = DESCRIPTION_MAX): string {
  if (!input) return "";
  let s = input;
  // Greenhouse sends entity-escaped HTML ("&lt;p&gt;"): unescape once so the tags can be removed.
  if (/&lt;\/?[a-z]/i.test(s) && !/<\/?[a-z][^>]*>/i.test(s)) s = decodeEntities(s);

  s = s
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|iframe|object|embed|noscript|svg|template)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<li\b[^>]*>/gi, "\n• ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|ul|ol|tr|section|article|header|footer|blockquote)\s*>/gi, "\n")
    .replace(/<(p|div|h[1-6]|ul|ol|tr|section|blockquote)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ") // every remaining tag
    .replace(/<[^>]*$/, " "); // a truncated tag at the end
  s = decodeEntities(s);
  s = s
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[ \t\f\v\u00A0\u202F]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n•\s*\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return s.length > max ? `${s.slice(0, max).trimEnd()}…` : s;
}

/** Collapses whitespace for single-line fields (titles, company names, locations). */
export function cleanLine(s: string | null | undefined, max = 200): string {
  return decodeEntities(String(s ?? ""))
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}
