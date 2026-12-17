import type { Request, Response } from "express";
import { AnalysisModel } from "../../models/Analysis.js";
import { RoadmapModel, toRoadmapDTO } from "../../models/career/Roadmap.js";
import { createRoadmapSchema, gapsRequestSchema, skillStatusSchema } from "../../schemas/career/roadmap.schema.js";
import { findTerms, textMentions } from "../../services/keywords.service.js";
import { planRoadmap } from "../../services/career/roadmap.service.js";
import { analysesImprovedBy, rankSkillGaps, type GapSourceAnalysis } from "../../services/career/skillGap.js";
import { AppError } from "../../utils/AppError.js";

async function userAnalyses(userId: string) {
  const items = await AnalysisModel.find({ userId })
    .sort({ createdAt: -1 })
    .limit(100)
    .select("jobTitle score createdAt result.missingKeywords")
    .lean();
  return items.map((a) => ({
    id: String(a._id),
    jobTitle: a.jobTitle || "Untitled role",
    score: a.score,
    createdAt: a.createdAt,
    missingKeywords: (a.result?.missingKeywords as string[] | undefined) ?? [],
  })) satisfies (GapSourceAnalysis & { score: number })[];
}

const latestRoadmap = (userId: string) => RoadmapModel.findOne({ userId }).sort({ createdAt: -1 });

/** GET (analyses only) or POST with { jobDescriptions } to add pasted target JDs. */
export async function gaps(req: Request, res: Response) {
  const { jobDescriptions } = gapsRequestSchema.parse(req.method === "POST" ? req.body : {});
  const [analyses, roadmap] = await Promise.all([userAnalyses(req.userId!), latestRoadmap(req.userId!)]);

  let targetKeywords: string[][] = [];
  if (jobDescriptions.length) {
    // A pasted JD's skills only count as gaps if the latest resume doesn't already mention them.
    const latest = await AnalysisModel.findOne({ userId: req.userId }).sort({ createdAt: -1 }).select("resumeText").lean();
    const resume = latest?.resumeText ?? "";
    targetKeywords = jobDescriptions.map((jd) => findTerms(jd).filter((t) => !resume || !textMentions(resume, t)));
  }

  const learned = roadmap?.skills.filter((s) => s.status === "learned").map((s) => s.name) ?? [];
  res.json({
    gaps: rankSkillGaps({ analyses, targetKeywords, learned }),
    analysesCount: analyses.length,
    learned,
  });
}

export async function create(req: Request, res: Response) {
  const input = createRoadmapSchema.parse(req.body);
  const analyses = await userAnalyses(req.userId!);
  const ranked = rankSkillGaps({ analyses, limit: 200 });
  const freq = (name: string) => ranked.find((g) => g.name.toLowerCase() === name.toLowerCase())?.frequency ?? 0;

  const plan = await planRoadmap(input);
  const roadmap = await RoadmapModel.create({
    userId: req.userId,
    targetRole: input.targetRole,
    hoursPerWeek: input.hoursPerWeek,
    skills: plan.skills.map((s) => ({ name: s.name, frequency: freq(s.name), status: "todo", weekPlan: s.weekPlan })),
    source: plan.source,
    mockReason: plan.source === "mock" ? plan.mockReason : null,
  });
  res.status(201).json({ roadmap: toRoadmapDTO(roadmap) });
}

export async function latest(req: Request, res: Response) {
  const roadmap = await latestRoadmap(req.userId!);
  res.json({ roadmap: roadmap ? toRoadmapDTO(roadmap) : null });
}

export async function updateSkill(req: Request, res: Response) {
  const { status } = skillStatusSchema.parse(req.body);
  const name = String(req.params.name ?? "").trim().toLowerCase();
  const roadmap = await latestRoadmap(req.userId!);
  const skill = roadmap?.skills.find((s) => s.name.toLowerCase() === name);
  if (!roadmap || !skill) throw AppError.notFound("That skill isn't in your roadmap.");

  skill.status = status;
  await roadmap.save();

  const wouldImprove =
    status === "learned"
      ? analysesImprovedBy(skill.name, await userAnalyses(req.userId!)).map((a) => ({ id: a.id, jobTitle: a.jobTitle, score: a.score }))
      : [];
  res.json({ roadmap: toRoadmapDTO(roadmap), wouldImprove });
}
