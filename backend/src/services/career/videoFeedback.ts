/**
 * Pure, deterministic pieces of the video resume feedback: pace, filler words, the rule-based
 * mock and the 60-second script built from profile facts. No I/O here, so it is easy to test.
 *
 * Salary is never used: the script only reads name, title, experience, skills, projects,
 * education and target roles (see PortfolioProfile / profileFacts).
 */
import type { VideoFeedbackAi } from "../../schemas/career/videoResume.schema.js";
import type { PortfolioProfile } from "./portfolio.service.js";

export const TARGET_WPM = { min: 110, max: 165 } as const;
/** ~140 words is about a minute of relaxed speech. */
export const SCRIPT_WORDS = 150;

export function countWords(text: string): number {
  return (text.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) ?? []).length;
}

export function wordsPerMinute(transcript: string, durationSec: number | null | undefined): number | null {
  if (!durationSec || durationSec < 5) return null;
  const words = countWords(transcript);
  if (!words) return null;
  return Math.round((words / durationSec) * 60);
}

export function paceVerdict(wpm: number | null): "slow" | "good" | "fast" | "unknown" {
  if (wpm === null) return "unknown";
  if (wpm < TARGET_WPM.min) return "slow";
  if (wpm > TARGET_WPM.max) return "fast";
  return "good";
}

export function paceComment(wpm: number | null): string {
  switch (paceVerdict(wpm)) {
    case "slow":
      return `About ${wpm} words per minute: a little slow. Aim for ${TARGET_WPM.min}–${TARGET_WPM.max} so the video keeps its energy.`;
    case "fast":
      return `About ${wpm} words per minute: quite fast. Slow down and pause after key points; ${TARGET_WPM.min}–${TARGET_WPM.max} is easier to follow.`;
    case "good":
      return `About ${wpm} words per minute: a comfortable pace that is easy to follow.`;
    default:
      return "Pace couldn't be measured (no transcript or duration).";
  }
}

/** Multi-word fillers first so "you know" isn't also counted as something else. */
const FILLERS: { word: string; re: RegExp }[] = [
  { word: "you know", re: /\byou know\b/gi },
  { word: "i mean", re: /\bi mean\b/gi },
  { word: "kind of", re: /\bkind of\b/gi },
  { word: "sort of", re: /\bsort of\b/gi },
  { word: "um", re: /\b(?:um+|umm+|erm)\b/gi },
  { word: "uh", re: /\b(?:uh+|er|ah)\b/gi },
  // "like" as a filler, not "I'd like to" / "would like" / "looks like" / "like this".
  { word: "like", re: /(?<!\b(?:would|i'd|we'd|you'd|i|we|they|you|looks|look|feel|felt|something|things|just)\s)\blike\b(?!\s+(?:to|this|that|a|an|the)\b)/gi },
  { word: "basically", re: /\bbasically\b/gi },
  { word: "actually", re: /\bactually\b/gi },
  { word: "literally", re: /\bliterally\b/gi },
  { word: "so yeah", re: /\bso yeah\b/gi },
  { word: "right?", re: /\bright\?/gi },
];

export function countFillers(transcript: string): { total: number; counts: { word: string; count: number }[] } {
  let text = transcript.replace(/’/g, "'");
  const counts: { word: string; count: number }[] = [];
  for (const { word, re } of FILLERS) {
    const n = (text.match(re) ?? []).length;
    if (n) counts.push({ word, count: n });
    text = text.replace(re, " ");
  }
  counts.sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  return { total: counts.reduce((s, c) => s + c.count, 0), counts };
}

const filled = (s: string | null | undefined) => (s ?? "").trim();
const listOf = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
const article = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");
const sentence = (s: string) => {
  const t = s.trim().replace(/\s+/g, " ");
  if (!t) return "";
  return /[.!?]$/.test(t) ? t : `${t}.`;
};

/**
 * A ~60-second intro built only from profile facts. Missing facts are skipped, never invented.
 * Salary fields are deliberately not read.
 */
export function buildSuggestedScript(p: PortfolioProfile): string {
  const name = filled(p.personal.fullName);
  const title = filled(p.professional.currentTitle) || filled(p.preferences.targetRoles[0]);
  const years = p.professional.totalExperienceYears;
  const city = filled(p.personal.city);
  const current = p.experience.find((e) => e.current && filled(e.company)) ?? p.experience.find((e) => filled(e.company));
  const company = filled(current?.company) || filled(p.professional.currentCompany);
  const skills = p.skills.map((s) => filled(s.name)).filter(Boolean).slice(0, 4);
  const highlight = (current?.bullets ?? []).map(filled).find(Boolean) ?? p.experience.flatMap((e) => e.bullets).map(filled).find(Boolean);
  const project = p.projects.find((x) => filled(x.name));
  const edu = p.education.find((e) => filled(e.qualification) && filled(e.institution));
  const targets = p.preferences.targetRoles.map(filled).filter(Boolean).slice(0, 2);

  // [text, drop order] — lower numbers are dropped first if the script runs past a minute.
  const parts: [string, number][] = [
    [`Hi, ${name ? `I'm ${name}` : "thanks for watching"}${title ? `, ${article(title)} ${title}` : ""}${city ? ` based in ${city}` : ""}.`, 99],
    [years ? `I have ${years} ${years === 1 ? "year" : "years"} of experience${company ? `, most recently at ${company}` : ""}.` : company ? `I currently work at ${company}.` : "", 98],
    [skills.length ? `My core skills are ${listOf(skills)}.` : "", 97],
    [highlight ? `One thing I'm proud of: ${sentence(highlight.charAt(0).toLowerCase() + highlight.slice(1))}` : "", 3],
    [project ? sentence(`I also built ${filled(project.name)}${filled(project.description) ? `, ${filled(project.description).split(/(?<=[.!?])\s/)[0]!.replace(/[.!?]$/, "")}` : ""}`) : "", 1],
    [edu ? `I studied ${filled(edu.qualification)} at ${filled(edu.institution)}.` : "", 2],
    [targets.length ? `I'm now looking for ${listOf(targets)} roles where I can keep learning and add value from day one.` : "I'm looking for a role where I can keep learning and add value from day one.", 99],
    ["Thank you for watching. I'd love to talk about how I can help your team.", 99],
  ];
  let kept = parts.filter(([t]) => t);
  for (const drop of [1, 2, 3]) {
    if (countWords(kept.map(([t]) => t).join(" ")) <= SCRIPT_WORDS) break;
    kept = kept.filter(([, d]) => d !== drop);
  }
  return kept.map(([t]) => t).join(" ").slice(0, 1200);
}

const clamp = (n: number, lo = 1, hi = 10) => Math.max(lo, Math.min(hi, Math.round(n)));

/** Rule-based feedback used when there is no AI key or the AI fails. */
export function mockVideoFeedback(transcript: string, durationSec: number | null, profile: PortfolioProfile): VideoFeedbackAi {
  const words = countWords(transcript);
  const first = transcript.trim().split(/(?<=[.!?])\s+/)[0] ?? "";
  const opening = transcript.trim().split(/\s+/).slice(0, 25).join(" ").toLowerCase();
  const fillers = countFillers(transcript);
  const wpm = wordsPerMinute(transcript, durationSec);
  const sentences = Math.max(1, (transcript.match(/[.!?](\s|$)/g) ?? []).length || Math.round(words / 15));
  const avgSentence = words / sentences;

  const title = filled(profile.professional.currentTitle).toLowerCase();
  const skills = profile.skills.map((s) => filled(s.name).toLowerCase()).filter(Boolean);
  const name = filled(profile.personal.fullName).split(/\s+/)[0]?.toLowerCase() ?? "";
  const saysName = /\b(i'm|i am|my name is|this is)\b/.test(opening) || (name !== "" && opening.includes(name));
  const saysRole = (title !== "" && opening.includes(title.split(" ")[0]!)) || skills.some((s) => opening.includes(s));

  let hook = 5 + (saysName ? 1.5 : 0) + (saysRole ? 2 : 0) - (countWords(first) > 35 ? 1.5 : 0) - (/^\s*(um|uh|so)\b/i.test(transcript) ? 1.5 : 0);
  hook = clamp(hook);
  const fillerRate = words ? (fillers.total / words) * 100 : 0;
  const clarity = clamp(9 - fillerRate * 0.8 - (avgSentence > 25 ? 2 : avgSentence > 20 ? 1 : 0) - (words < 50 ? 2 : 0));

  const tips: string[] = [];
  if (fillers.total >= 3) tips.push(`Replace fillers like "${fillers.counts[0]!.word}" with a short pause. Pauses sound confident; fillers sound unsure.`);
  const pace = paceVerdict(wpm);
  if (pace === "fast") tips.push("Slow down slightly and breathe between points. Rushing reads as nervousness.");
  if (pace === "slow") tips.push("Lift your energy a little: speak as if to one interested person across the table.");
  if (!saysRole) tips.push("Say your role or main skill in the first sentence so viewers know what you do within five seconds.");
  if (!/\b(thank|look forward|love to|reach out|connect)\b/i.test(transcript)) tips.push("End with a clear close, such as what role you want and that you'd love to talk.");
  tips.push("Look at the camera lens, not the screen, and keep your shoulders relaxed.");
  if (tips.length < 3) tips.push("Use one concrete example (a project or result) instead of listing adjectives about yourself.");

  return {
    summary:
      words < 30
        ? "The transcript is very short, so this feedback is limited. Try recording at least 30 seconds."
        : `A ${hook >= 7 ? "strong" : "solid"} start${fillers.total ? ` with ${fillers.total} filler ${fillers.total === 1 ? "word" : "words"}` : " with no filler words"}. Focus on the tips below to sound even more confident.`,
    hook: {
      score: hook,
      comment: saysRole
        ? "You say who you are and what you do early, which hooks the viewer."
        : "Open with your name and role in the first sentence; right now viewers wait to learn what you do.",
    },
    clarity: {
      score: clarity,
      comment:
        avgSentence > 22
          ? "Some sentences run long. Break them up: one idea per sentence is easier to follow on video."
          : fillerRate > 3
            ? "Your points are clear, but filler words blur them. Pause instead."
            : "Clear and easy to follow.",
    },
    confidenceTips: tips.slice(0, 5),
    suggestedScript: buildSuggestedScript(profile),
  };
}
