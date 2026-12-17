/**
 * Deterministic interview questions and answer feedback, used when Gemini isn't available
 * (no key, quota, timeout) and in tests. Rule-based but sensible:
 *  - questions are built from the skills the JD asks for (and the resume's gaps),
 *  - feedback looks at length, specificity, STAR cues and coverage of the question's ideal points.
 * Nothing here invents facts about the candidate: sample answers use [placeholders].
 */
import type { QuestionType } from "../../models/career/InterviewSession.js";
import type { AiFeedback, AiQuestions, Star } from "../../schemas/career/interview.schema.js";
import { findTerms, textMentions } from "../keywords.service.js";

export type MockQuestionInput = {
  jobDescription: string;
  resumeText?: string;
  jobTitle?: string;
  missingKeywords?: string[];
  count: number;
  mix?: QuestionType[];
};

type Q = AiQuestions["questions"][number];

const technical = (skill: string): Q => ({
  type: "technical",
  text: `This role uses ${skill}. Walk me through how you have used it, or how you would approach a real task with it.`,
  whyAsked: `${skill} appears in the job description, so the interviewer wants to see hands-on understanding, not just the buzzword.`,
  idealPoints: [
    `A concrete example or task where ${skill} is used`,
    "The trade-offs or alternatives you considered",
    "How you tested or verified the result",
    "What you would do differently next time",
  ],
});

const gapQuestion = (skill: string): Q => ({
  type: "technical",
  text: `Your resume doesn't mention ${skill}, but the job does. How would you get up to speed with it in your first month?`,
  whyAsked: `${skill} is listed in the job description but missing from your resume: expect a question that probes the gap honestly.`,
  idealPoints: [
    "Be honest about your current level",
    "Related experience that transfers",
    "A concrete learning plan (docs, small project)",
    "How you would deliver value while learning",
  ],
});

const behavioural: Q[] = [
  {
    type: "behavioural",
    text: "Tell me about a time you had to deliver something under a tight deadline. What did you do?",
    whyAsked: "Checks how you prioritise and communicate under pressure.",
    idealPoints: ["Situation and deadline context", "How you prioritised the work", "Communication with your team or stakeholders", "Measurable result"],
  },
  {
    type: "behavioural",
    text: "Describe a disagreement with a teammate about a technical decision. How was it resolved?",
    whyAsked: "Shows collaboration, listening and how you handle conflict.",
    idealPoints: ["The disagreement and why it mattered", "How you listened to the other view", "Evidence or data used to decide", "Outcome and relationship afterwards"],
  },
  {
    type: "behavioural",
    text: "Tell me about a bug or mistake you caused. How did you handle it?",
    whyAsked: "Tests ownership and learning from failure.",
    idealPoints: ["Take ownership of the mistake", "How you found and fixed it", "Impact on users or the team", "What you changed to prevent it happening again"],
  },
  {
    type: "behavioural",
    text: "Give an example of when you learned a new technology quickly to finish a task.",
    whyAsked: "The team wants people who ramp up fast.",
    idealPoints: ["Why you needed to learn it", "How you learned (docs, prototypes, asking)", "What you built", "Result and what you'd reuse"],
  },
];

const hr: Q[] = [
  {
    type: "hr",
    text: "Tell me about yourself.",
    whyAsked: "Almost every interview opens with this; it frames the rest of the conversation.",
    idealPoints: ["Current role or studies", "Two or three relevant strengths", "A highlight project or result", "Why this role is the next step"],
  },
  {
    type: "hr",
    text: "Where do you see yourself in two to three years?",
    whyAsked: "Checks motivation and whether the role fits your goals.",
    idealPoints: ["Growth in skills relevant to the role", "Taking on more ownership", "Staying realistic and team-focused"],
  },
  {
    type: "hr",
    text: "What are your salary expectations and notice period?",
    whyAsked: "Practical screening question; vague answers slow things down.",
    idealPoints: ["A researched range", "Flexibility for the full package", "Clear notice period or joining date"],
  },
];

const role = (title: string, company?: string): Q[] => [
  {
    type: "role",
    text: `Why do you want this ${title ? `${title} role` : "role"}${company ? ` at ${company}` : ""}?`,
    whyAsked: "Interviewers look for genuine interest in the job and the team, not a generic answer.",
    idealPoints: ["Something specific about the role or product", "How your skills match the job description", "What you want to learn here"],
  },
  {
    type: "role",
    text: `What would you focus on in your first 90 days as a ${title || "member of this team"}?`,
    whyAsked: "Shows whether you understand what the job actually involves.",
    idealPoints: ["Learning the codebase, product and people", "An early, small win", "Questions you'd ask the team", "How you'd measure success"],
  },
];

/** Picks `count` questions, rotating through the requested types so the mix stays balanced. */
export function mockQuestions(input: MockQuestionInput): AiQuestions {
  const jdTerms = findTerms(input.jobDescription);
  const gaps = (input.missingKeywords?.length
    ? input.missingKeywords
    : input.resumeText
      ? jdTerms.filter((t) => !textMentions(input.resumeText!, t))
      : []
  ).slice(0, 3);
  const strengths = jdTerms.filter((t) => !gaps.includes(t));
  // Alternate strengths and gaps so a short interview still probes one honest gap.
  const techPool: Q[] = [];
  for (let i = 0; i < 5; i++) {
    if (strengths[i]) techPool.push(technical(strengths[i]!));
    if (gaps[i]) techPool.push(gapQuestion(gaps[i]!));
  }
  if (!techPool.length) techPool.push(technical("the main tools in this job description"));

  const pools: Record<QuestionType, Q[]> = {
    technical: techPool,
    behavioural,
    hr,
    role: role(input.jobTitle ?? ""),
  };
  // Technical questions come up most in real interviews, so they appear twice in the rotation.
  const order: QuestionType[] = ["technical", "behavioural", "technical", "role", "hr"];
  const allowed = order.filter((t) => !input.mix || input.mix.includes(t));
  const used: Record<QuestionType, number> = { technical: 0, behavioural: 0, hr: 0, role: 0 };
  const out: Q[] = [];
  for (let i = 0; out.length < input.count && i < 100; i++) {
    const type = allowed[i % allowed.length]!;
    const q = pools[type][used[type]++];
    if (q) out.push(q);
    if (allowed.every((t) => used[t] >= pools[t].length)) break;
  }
  return { questions: out };
}

/* ── Feedback ─────────────────────────────────────────────────────────────── */

const STOP = new Set(
  "a an the and or of to in on for with your you how what why when about from that this into it its be is are was were as at by any have has had would will can could do did done".split(" "),
);

const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9+#.]/g, "").replace(/(ing|ed|es|s)$/, "");

function tokens(text: string): string[] {
  return text
    .split(/[\s,/()–-]+/)
    .map(norm)
    .filter((w) => w.length > 2 && !STOP.has(w));
}

/** A point counts as covered when at least half of its meaningful words (min 1) appear in the answer. */
export function pointCovered(point: string, answer: string): boolean {
  const want = [...new Set(tokens(point))];
  if (!want.length) return true;
  const have = new Set(tokens(answer));
  const hits = want.filter((w) => have.has(w)).length;
  return hits >= Math.max(1, Math.ceil(want.length / 2));
}

const STAR_CUES: Record<keyof Star, RegExp> = {
  situation: /\b(when|situation|context|background|at my (last|previous|current)|while (i was )?working|during|in my (last|previous|current|final)|project)\b/i,
  task: /\b(task|goal|responsib\w*|needed to|had to|my job was|objective|challenge|asked to|deadline)\b/i,
  action: /\b(i|we) (built|led|implemented|decided|created|wrote|designed|organi[sz]ed|set up|talked|reached|proposed|refactored|migrated|added|fixed|debugged|automated|introduced|reviewed|planned|split|prioriti[sz]ed|learned|used)\b/i,
  result: /\b(result\w*|outcome|reduc\w*|increas\w*|improv\w*|saved|cut|led to|percent|delivered|shipped|launched|on time|learn(ed|t))\b|\d+\s?%/i,
};

export function detectStar(answer: string): Star {
  return {
    situation: STAR_CUES.situation.test(answer),
    task: STAR_CUES.task.test(answer),
    action: STAR_CUES.action.test(answer),
    result: STAR_CUES.result.test(answer),
  };
}

export type FeedbackQuestion = { type: QuestionType; text: string; idealPoints: string[] };

export function mockFeedback(q: FeedbackQuestion, answer: string): AiFeedback {
  const words = answer.trim().split(/\s+/).filter(Boolean).length;
  const covered = q.idealPoints.filter((p) => pointCovered(p, answer));
  const missingPoints = q.idealPoints.filter((p) => !covered.includes(p));
  const coverage = q.idealPoints.length ? covered.length / q.idealPoints.length : 0.5;
  const hasNumbers = /\d/.test(answer);
  const firstPerson = /\b(i|my|we)\b/i.test(answer);
  const techTerms = findTerms(answer);
  const star = q.type === "behavioural" ? detectStar(answer) : null;
  const starCount = star ? Object.values(star).filter(Boolean).length : 0;

  // Length: 0–3 points. Spoken answers of ~60–300 words (about 30s–2min) work best.
  const lengthPts = words < 20 ? 0.5 : words < 50 ? 1.5 : words <= 320 ? 3 : 2;
  // Specifics: 0–3 points (STAR structure for behavioural, concrete detail otherwise).
  const specificPts = star
    ? starCount * 0.75
    : Math.min(3, (hasNumbers ? 1 : 0) + (firstPerson ? 1 : 0) + Math.min(1, techTerms.length * 0.5));
  const score = Math.min(10, Math.max(0, Math.round(lengthPts + coverage * 4 + specificPts)));

  const strengths: string[] = [];
  const improvements: string[] = [];
  if (covered.length) strengths.push(`Covers ${covered.length} of ${q.idealPoints.length} points the interviewer listens for.`);
  if (hasNumbers) strengths.push("Uses numbers, which makes the impact concrete.");
  if (firstPerson && q.type !== "hr") strengths.push("Talks about what you did personally.");
  if (techTerms.length && q.type === "technical") strengths.push(`Names specific tools (${techTerms.slice(0, 3).join(", ")}).`);
  if (star && starCount === 4) strengths.push("Clear STAR structure: situation, task, action and result.");
  if (words >= 50 && words <= 320) strengths.push("Good length for a spoken answer.");

  if (words < 50) improvements.push("Expand the answer: aim for 60–250 words (about one to two minutes spoken).");
  if (words > 320) improvements.push("Tighten it: keep the answer under two minutes and lead with the main point.");
  if (star) {
    const missing = (Object.keys(star) as (keyof Star)[]).filter((k) => !star[k]);
    if (missing.length) improvements.push(`Add the missing STAR part${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.`);
  }
  if (!hasNumbers && q.type !== "hr") improvements.push("Add a measurable detail (time saved, users, %, size of the team).");
  if (missingPoints.length) improvements.push(`Mention: ${missingPoints[0]!.toLowerCase()}.`);
  if (!strengths.length) strengths.push("You answered the question directly; now build it out with specifics.");

  const sampleAnswer =
    q.type === "behavioural"
      ? `In [project or job], [situation in one sentence]. I was responsible for [your task]. I [two or three concrete actions you took]. As a result, [measurable outcome], and I learned [lesson].`
      : `${q.idealPoints.map((p) => `• ${p}: [your real example]`).join("\n")}\nKeep it specific to your own experience; use only what you have actually done.`;

  return {
    score,
    star,
    strengths: strengths.slice(0, 4),
    improvements: improvements.slice(0, 4),
    missingPoints,
    sampleAnswer,
  };
}
