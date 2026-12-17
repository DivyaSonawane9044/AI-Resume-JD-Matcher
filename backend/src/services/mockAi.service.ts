import type { AiAnalysis } from "../schemas/analysis.schema.js";
import type { ChatLanguage } from "../schemas/chat.schema.js";
import { keywordCoverage } from "./keywords.service.js";
import { aiProfileSchema, type AiProfile } from "../schemas/profile.schema.js";
import { findPhone } from "./ats.js";
import {
  isInternship,
  parseAwards,
  parseCertifications,
  parseEducationBlock,
  parseExperienceBlock,
  parseHeader,
  parseLanguages,
  parsePositions,
  parseProjects,
  parseSkills,
  splitSections,
  statedExperienceYears,
  stripBullet,
  toBlocks,
} from "./profileImport.js";

/**
 * Realistic offline analysis built from the actual resume + JD text, so the app is
 * fully usable without an API key (and when the free tier is rate limited).
 */
export function mockAnalysis(resume: string, jd: string, jobTitleHint = ""): AiAnalysis {
  const { matched, missing, coverage } = keywordCoverage(resume, jd);
  const jobTitle = jobTitleHint || guessJobTitle(jd);

  const quantified = (resume.match(/\d+\s?(%|x|\+|k|ms|users|customers|hours)/gi) ?? []).length;
  const hasProjects = /\bprojects?\b/i.test(resume);
  const experienceScore = clamp(45 + quantified * 6 + Math.min(matched.length, 8) * 3);
  const projectsScore = clamp(hasProjects ? 55 + Math.min(matched.length, 6) * 5 : 35);
  const skillsScore = clamp(coverage);
  const score = clamp(Math.round(skillsScore * 0.5 + experienceScore * 0.3 + projectsScore * 0.2));

  const top = missing.slice(0, 3);
  return {
    jobTitle,
    company: "",
    summary:
      score >= 75
        ? `Strong fit for the ${jobTitle || "role"}. Your resume covers most of the core requirements${top.length ? `; adding ${listify(top)} would make it even stronger` : ""}.`
        : score >= 50
          ? `Partial fit for the ${jobTitle || "role"}. You match ${matched.length} of the key skills, but the job also asks for ${listify(top) || "a few things your resume doesn't show"}.`
          : `Your resume and this ${jobTitle || "role"} don't overlap much yet. Focus first on ${listify(top) || "the core skills in the job description"}, and show measurable results.`,
    score,
    matchedKeywords: matched,
    missingKeywords: missing,
    sections: {
      skills: {
        score: skillsScore,
        feedback: `Your resume mentions ${matched.length} of the ${matched.length + missing.length} skills this job description asks for.`,
        strengths: matched.slice(0, 4).map((k) => `Lists ${k}, which the role requires`),
        improvements: missing.slice(0, 4).map((k) => `Add ${k} if you have used it, ideally with a concrete example`),
      },
      experience: {
        score: experienceScore,
        feedback:
          quantified >= 3
            ? "Your experience shows measurable impact. Make sure the most relevant achievements come first."
            : "Your experience describes responsibilities more than results. Add numbers: users served, time saved, performance gains.",
        strengths: quantified ? [`${quantified} bullet points include measurable results`] : ["Clear job titles and timeline"],
        improvements: [
          "Start each bullet with a strong action verb",
          "Mirror the job description's wording where it is true for you",
          ...(quantified < 3 ? ["Quantify at least three achievements"] : []),
        ],
      },
      projects: {
        score: projectsScore,
        feedback: hasProjects
          ? "Your projects help. Link them to the job's requirements and mention the tech stack used."
          : "No projects section found. A short section with one or two relevant projects would strengthen your fit.",
        strengths: hasProjects ? ["Includes hands-on projects"] : [],
        improvements: [
          top[0] ? `Build or highlight a project that uses ${top[0]}` : "Highlight your most relevant project first",
          "Add a live demo or GitHub link",
        ],
      },
    },
    bulletRewrites: pickBullets(resume)
      .slice(0, 3)
      .map((original) => ({ original, ...improveBullet(original) })),
  };
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const listify = (l: string[]) => (l.length <= 1 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);

function guessJobTitle(jd: string): string {
  const m = jd.match(/\b((?:senior|junior|lead|staff|principal)?\s*(?:full[- ]stack|front[- ]?end|back[- ]?end|software|web|mobile|data|ml|devops|cloud)\s*(?:engineer|developer|scientist|analyst))\b/i);
  return m?.[1] ? m[1].replace(/\s+/g, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase()) : "";
}

/** Real bullet lines (•, -, *), preferring ones without numbers: they gain the most from a rewrite. */
function pickBullets(resume: string): string[] {
  const bullets = resume
    .split("\n")
    .filter((l) => /^\s*[•\-*▪◦●]\s+/.test(l))
    .map((l) => l.replace(/^\s*[•\-*▪◦●]\s+/, "").trim())
    .filter((l) => l.length >= 30 && l.length <= 220 && /^[A-Z]/.test(l));
  return [...bullets.filter((b) => !/\d/.test(b)), ...bullets.filter((b) => /\d/.test(b))];
}

// Weak openers → stronger phrasing that doesn't claim more than the original did.
const WEAK_OPENERS: [RegExp, string][] = [
  [/^responsible for\s+/i, "Owned "],
  [/^worked on\s+/i, "Delivered "],
  [/^helped( to)?\s+/i, "Partnered with the team to "],
  [/^involved in\s+/i, "Contributed to "],
  [/^assisted (with|in)\s+/i, "Supported "],
];

/** Strengthens the opener and adds a metric placeholder. Never adds skills the candidate didn't list. */
function improveBullet(bullet: string): { improved: string; reason: string } {
  let text = bullet.replace(/\.$/, "");
  let reason = "Adds a measurable outcome, which recruiters scan for first.";
  for (const [re, replacement] of WEAK_OPENERS) {
    if (re.test(text)) {
      text = text.replace(re, replacement);
      reason = "Replaces a passive opener with an ownership verb and adds a measurable outcome.";
      break;
    }
  }
  const outcome = /\d/.test(text) ? "" : ", improving [key metric] by [X%]";
  return { improved: `${text}${outcome}.`, reason };
}

/* ─── Resume → profile import ──────────────────────────────────────────────── */

/**
 * Offline profile suggestions from resume text: contact details by pattern, skills via findTerms,
 * and experience / education / projects by splitting the text at its section headings.
 * Copies only what is literally in the resume; anything it can't find stays empty.
 */
export function mockProfileFromResume(resume: string): AiProfile {
  const { header, sections } = splitSections(resume);
  const head = parseHeader(header, resume);

  const roles = toBlocks(sections.experience ?? []).map(parseExperienceBlock).filter((e) => e.title || e.company);
  const jobs = roles.filter((e) => !isInternship(e));
  const internships = [
    ...toBlocks(sections.internships ?? []).map(parseExperienceBlock).filter((e) => e.title || e.company),
    ...roles.filter(isInternship),
  ];
  const latest = jobs.find((j) => j.current) ?? jobs[0];

  return aiProfileSchema.parse({
    personal: {
      fullName: head.fullName,
      email: head.email,
      phone: findPhone(resume) ?? "",
      city: head.city,
      linkedinUrl: head.linkedinUrl,
      githubUrl: head.githubUrl,
      portfolioUrl: head.portfolioUrl,
      dribbbleUrl: head.dribbbleUrl,
      behanceUrl: head.behanceUrl,
    },
    professional: {
      currentTitle: latest?.title || head.title,
      currentCompany: latest?.current ? latest.company : "",
      totalExperienceYears: statedExperienceYears(resume),
    },
    skills: parseSkills(sections.skills ?? [], resume),
    experience: jobs,
    internships,
    education: toBlocks(sections.education ?? []).map(parseEducationBlock).filter((e) => e.qualification || e.institution),
    projects: parseProjects(sections.projects ?? []),
    certifications: parseCertifications(sections.certifications ?? []),
    positions: parsePositions(sections.positions ?? []),
    awards: parseAwards(sections.awards ?? []),
    languages: parseLanguages(sections.languages ?? []),
    achievements: (sections.achievements ?? []).map(stripBullet).filter(Boolean),
  });
}

/* ─── Chat ─────────────────────────────────────────────────────────────────── */

type ChatContext = { score: number; jobTitle: string; matched: string[]; missing: string[]; summary: string; bullets: { original: string; improved: string }[] };

/** Greeting line for the mock reply in the chosen language (the rule-based answer itself stays in English). */
const MOCK_LANGUAGE_PREFIX: Record<ChatLanguage, string> = {
  en: "",
  hi: "नमस्ते! (AI उपलब्ध नहीं है, इसलिए यह उत्तर अंग्रेज़ी में है।)",
  mr: "नमस्कार! (AI उपलब्ध नाही, म्हणून हे उत्तर इंग्रजीत आहे.)",
  hinglish: "Namaste! (AI abhi available nahi hai, isliye yeh reply English mein hai.)",
};

/** Rule-based answers for the chatbot when Gemini isn't available. */
export function mockChatReply(message: string, ctx: ChatContext, language: ChatLanguage = "en"): string {
  const prefix = MOCK_LANGUAGE_PREFIX[language];
  const reply = mockChatReplyEnglish(message, ctx);
  return prefix ? `${prefix}\n\n${reply}` : reply;
}

function mockChatReplyEnglish(message: string, ctx: ChatContext): string {
  const q = message.toLowerCase();
  const missing = ctx.missing.slice(0, 4);

  if (/(why|low|score|improve|increase)/.test(q)) {
    return [
      `Your match score is **${ctx.score}/100** for the ${ctx.jobTitle || "role"}.`,
      missing.length
        ? `The biggest gap is keywords: the job asks for **${listify(missing)}**, and I couldn't find them in your resume.`
        : "Your keyword coverage is good, so the score mostly depends on how clearly your experience shows impact.",
      "",
      "To raise it:",
      ...(missing.length ? [`1. Add ${missing[0]} wherever you've genuinely used it.`] : []),
      `${missing.length ? 2 : 1}. Quantify results: numbers make bullets stronger.`,
      `${missing.length ? 3 : 2}. Mirror the job description's wording for skills you already have.`,
    ].join("\n");
  }
  if (/(rewrite|bullet|reword|rephrase)/.test(q)) {
    const b = ctx.bullets[0];
    return b
      ? `Here's a stronger version of one of your bullets:\n\n**Before:** ${b.original}\n\n**After:** ${b.improved}\n\nReplace the [X%] placeholder with your real number. Never invent metrics.`
      : "Paste the bullet you'd like rewritten and I'll make it more impact-focused.";
  }
  if (/(missing|keyword|skill)/.test(q)) {
    return missing.length
      ? `Missing keywords: **${listify(ctx.missing.slice(0, 8))}**. Add only the ones you've actually used, in context ("Built X with ${missing[0]}") rather than in a list.`
      : `You already match the main keywords: ${listify(ctx.matched.slice(0, 6))}.`;
  }
  if (/(strength|good|well)/.test(q)) {
    return `Your strongest points for this role: ${listify(ctx.matched.slice(0, 5)) || "your overall experience"}. Lead your summary with them.`;
  }
  return `${ctx.summary}\n\nYou can ask me things like "why is my score low?", "which keywords am I missing?" or "rewrite my first bullet".`;
}
