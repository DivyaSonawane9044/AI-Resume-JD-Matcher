import type { Letter } from "../../types/career/writing";

/** Plain-text version of the (possibly edited) letter, for "Copy all". */
export function letterToText(l: Letter) {
  return [l.greeting, ...l.paragraphs, `${l.closing}\n${l.signature}`].map((s) => s.trim()).filter(Boolean).join("\n\n");
}
