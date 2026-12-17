import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { Types } from "mongoose";
import { authRouter } from "../routes/auth.routes.js";
import { profileRouter } from "../routes/profile.routes.js";
import { analysisRouter } from "../routes/analysis.routes.js";
import { resumeRouter } from "../routes/resume.routes.js";
import { errorHandler, notFound } from "../middleware/errorHandler.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { JobListingModel } from "../models/JobListing.js";
import { AnalysisModel } from "../models/Analysis.js";
import { buildChanges, compareSkills, extractJdTerms, groundTailoredText, removeTerm, type AiTailor } from "../services/resume/tailor.js";
import type { ResumeSection } from "../schemas/resume.schema.js";

/** When set, generateJson returns this instead of the normal (no key) mock: a model trying to invent things. */
const malicious = vi.hoisted(() => ({ current: null as null | ((prompt: string) => unknown) }));
vi.mock("../services/llm/generate.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/llm/generate.js")>();
  return {
    ...real,
    generateJson: (opts: Parameters<typeof real.generateJson>[0]) =>
      malicious.current
        ? Promise.resolve({ data: opts.schema.parse(malicious.current(opts.prompt)), source: "gemini", model: "evil-model", cached: false })
        : real.generateJson(opts),
  };
});

const app = express();
app.use(express.json({ limit: "200kb" }));
app.use(cookieParser());
app.use("/api/auth", authRouter);
app.use("/api/profile", profileRouter);
app.use("/api/analyses", analysisRouter);
app.use("/api/resumes", resumeRouter);
app.use("/api", notFound);
app.use(errorHandler);

const owner = request.agent(app);
const other = request.agent(app);

const PROFILE = {
  personal: { fullName: "Priya Raman", city: "Bengaluru" },
  professional: { currentTitle: "Backend Developer", totalExperienceYears: 4 },
  preferences: { targetRoles: ["Senior Backend Engineer"] },
  skills: [{ name: "Java" }, { name: "Spring Boot" }, { name: "PostgreSQL" }, { name: "Docker" }, { name: "Communication" }],
  experience: [
    {
      title: "Software Engineer",
      company: "Finlytics",
      location: "Bengaluru",
      startDate: "2021-07",
      endDate: null,
      current: true,
      bullets: ["Responsible for the payments reconciliation service in Java", "Built REST APIs in Spring Boot handling 2 million requests a day", "Worked on PostgreSQL query tuning"],
    },
  ],
  education: [{ qualification: "B.Tech Computer Science", institution: "VIT University", graduationYear: 2021, grade: "8.6 CGPA" }],
  projects: [{ name: "LedgerLite", description: "A double-entry bookkeeping API", tech: ["Java", "PostgreSQL"], url: "https://github.com/priyar/ledgerlite" }],
  achievements: ["Won the internal hackathon"],
};

const JD = `Senior Backend Engineer at Acme Payments.
We build the ledger that moves money for thousands of merchants.
Requirements:
- 4+ years building services in Java and Spring Boot
- Strong PostgreSQL and REST APIs experience
- Docker and Kubernetes in production
Nice to have:
- Kafka
- AWS`;

type Section = { id: string; type: string; items: Record<string, unknown>[] };
type Change = { id: string; kind: string; original: string; improved: string; needsReview: boolean; reviewNotes: string[] };
let resumeId = "";
let jobId = "";

beforeAll(async () => {
  await connectDB();
  await owner.post("/api/auth/signup").send({ name: "Priya Raman", email: "tailor@test.dev", password: "secret123" });
  await other.post("/api/auth/signup").send({ name: "Someone Else", email: "other-tailor@test.dev", password: "secret123" });
  expect((await owner.patch("/api/profile").send(PROFILE)).status).toBe(200);
  const created = await owner.post("/api/resumes").send({ mode: "profile" });
  expect(created.status).toBe(201);
  resumeId = created.body.resume.id;
  // Docker stays in the profile but comes off this resume, so it is "in profile, safe to add".
  const sections: Section[] = (created.body.resume.sections as Section[]).map((s) =>
    s.type === "skills" ? { ...s, items: s.items.map((g) => ({ ...g, skills: (g.skills as string[]).filter((x) => x !== "Docker") })) } : s,
  );
  const summary = sections.find((s) => s.type === "summary")!;
  summary.items[0]!.text = "Backend developer who builds reliable Java services.";
  expect((await owner.patch(`/api/resumes/${resumeId}`).send({ sections })).status).toBe(200);

  const now = new Date();
  const url = "https://boards.greenhouse.io/acme/jobs/tailor-1";
  const job = await JobListingModel.create({
    source: "greenhouse",
    feed: "greenhouse:acme",
    sourceJobId: "tailor-1",
    originalUrl: url,
    applyUrl: url,
    attribution: { name: "Acme careers (via Greenhouse)", url },
    company: { name: "Acme", domain: "acme.com", logoUrl: null },
    title: "Senior Backend Engineer",
    skills: ["Java", "Kubernetes"],
    description: `<p>${JD.replace(/\n/g, "<br>")}</p>`,
    firstSeenAt: now,
    fetchedAt: now,
    lastVerifiedAt: now,
    dedupeKey: "acme|senior backend engineer|tailor-1",
  });
  jobId = String(job._id);
});
afterAll(disconnectDB);
beforeEach(() => {
  malicious.current = null;
});

describe("tailor: pure helpers", () => {
  it("splits required from nice-to-have skills", () => {
    const terms = extractJdTerms({ description: JD, skills: [] });
    const by = (i: string) => terms.filter((t) => t.importance === i).map((t) => t.term);
    expect(by("required")).toEqual(expect.arrayContaining(["Java", "Spring Boot", "PostgreSQL", "REST APIs", "Docker", "Kubernetes"]));
    expect(by("preferred")).toEqual(expect.arrayContaining(["Kafka", "AWS"]));
    expect(by("preferred")).not.toContain("Java");
  });

  it("groups skills into matched / in profile / truly missing", () => {
    const cmp = compareSkills(extractJdTerms({ description: JD, skills: [] }), "Java, Spring Boot, PostgreSQL", "Skills: Docker");
    expect(cmp.matched.map((t) => t.term)).toEqual(expect.arrayContaining(["Java", "Spring Boot", "PostgreSQL"]));
    expect(cmp.addedFromProfile.map((t) => t.term)).toEqual(["Docker"]);
    expect(cmp.missing.map((t) => t.term)).toEqual(expect.arrayContaining(["Kubernetes", "Kafka", "AWS"]));
  });

  it("removes a skill and tidies the sentence", () => {
    expect(removeTerm("Deployed services with Docker and Kubernetes.", "Kubernetes")).toBe("Deployed services with Docker.");
    expect(removeTerm("Skilled in Java, Kubernetes, and PostgreSQL.", "Kubernetes")).toBe("Skilled in Java, and PostgreSQL.");
    expect(removeTerm("Ran k8s clusters on AWS", "Kubernetes")).not.toMatch(/k8s/i);
  });

  it("grounding: removes truly-missing skills, flags invented numbers", () => {
    const g = groundTailoredText("Scaled Java services on Kubernetes, cutting latency by 40%", "Java services, 2 million requests", ["Kubernetes"]);
    expect(g.text).not.toMatch(/kubernetes/i);
    expect(g.needsReview).toBe(true);
    expect(g.reviewNotes.join(" ")).toMatch(/Removed Kubernetes/);
    expect(g.reviewNotes.join(" ")).toMatch(/40/);
    // Placeholders are fine.
    expect(groundTailoredText("Scaled Java services, cutting latency by [X%]", "Java services", []).needsReview).toBe(false);
  });

  it("a malicious model output never gets Kubernetes in and flags 40%", () => {
    const sections = [
      { id: "s", type: "summary", title: "Summary", visible: true, items: [{ id: "x", text: "Java developer." }] },
      {
        id: "e",
        type: "experience",
        title: "Experience",
        visible: true,
        items: [{ id: "i", title: "Engineer", subtitle: "Finlytics", location: "", startDate: "", endDate: "", current: true, url: "", description: "", bullets: ["Worked on Java services"], tags: [] }],
      },
      { id: "k", type: "skills", title: "Skills", visible: true, items: [{ id: "g", label: "Technical", skills: ["Java"] }] },
    ] as unknown as ResumeSection[];
    const terms = extractJdTerms({ description: JD, skills: [] });
    const cmp = compareSkills(terms, "Java developer. Worked on Java services. Java", "Skills: Java, Docker");
    const ai: AiTailor = {
      summary: "Java and Kubernetes expert who cut costs by 40%.",
      bullets: [{ sectionId: "e", itemIndex: 0, bulletIndex: 0, improved: "Migrated Java services to Kubernetes, improving uptime by 40%", reason: "" }],
      projects: [],
      skillsOrder: ["Kubernetes", "Java"],
    };
    const changes = buildChanges(sections, ai, terms, cmp, "Java developer. Worked on Java services. Skills: Java, Docker");
    expect(changes.length).toBeGreaterThanOrEqual(3);
    for (const c of changes) {
      expect(c.improved).not.toMatch(/kubernetes/i);
      if (c.kind !== "skills") {
        expect(c.needsReview).toBe(true);
        expect(c.reviewNotes.join(" ")).toMatch(/40/);
      }
    }
    const skills = changes.find((c) => c.kind === "skills")!;
    expect(skills.skillGroups![0]!.skills).toEqual(["Java", "Docker"]); // Docker from the profile; never Kubernetes
  });
});

describe("tailor API", () => {
  it("requires login and ownership", async () => {
    expect((await request(app).post(`/api/resumes/${resumeId}/tailor`).send({ jobId })).status).toBe(401);
    expect((await other.post(`/api/resumes/${resumeId}/tailor`).send({ jobId })).status).toBe(404);
    expect((await other.post(`/api/resumes/${resumeId}/tailor/apply`).send({ jobId, acceptedChangeIds: ["summary"] })).status).toBe(404);
  });

  it("404s for an unknown job and 400s without a job", async () => {
    expect((await owner.post(`/api/resumes/${resumeId}/tailor`).send({ jobId: String(new Types.ObjectId()) })).status).toBe(404);
    expect((await owner.post(`/api/resumes/${resumeId}/tailor`).send({ jobId: "nope" })).status).toBe(404);
    expect((await owner.post(`/api/resumes/${resumeId}/tailor`).send({ jobDescription: "too short" })).status).toBe(400);
  });

  it("previews a tailored resume: adds in-profile skills, never truly-missing ones, saves nothing", async () => {
    const res = await owner.post(`/api/resumes/${resumeId}/tailor`).send({ jobId });
    expect(res.status).toBe(200);
    const b = res.body;
    expect(b).toMatchObject({ source: "mock", mockReason: "no_key", jobId, job: { title: "Senior Backend Engineer", company: "Acme" } });
    expect(b.skills.matched.map((t: { term: string }) => t.term)).toEqual(expect.arrayContaining(["Java", "Spring Boot", "PostgreSQL"]));
    expect(b.skills.addedFromProfile.map((t: { term: string }) => t.term)).toEqual(["Docker"]);
    expect(b.skills.missing.map((t: { term: string }) => t.term)).toEqual(expect.arrayContaining(["Kubernetes", "Kafka", "AWS"]));

    const tailoredSkills = (b.tailored.sections as Section[]).find((s) => s.type === "skills")!.items[0]!.skills as string[];
    expect(tailoredSkills).toContain("Docker");
    const text = JSON.stringify(b.tailored);
    for (const missing of ["Kubernetes", "Kafka", "AWS"]) expect(text).not.toContain(missing);

    const ids = (b.changes as Change[]).map((c) => c.id);
    expect(ids).toContain("summary");
    expect(ids).toContain("skills");
    expect(ids.some((id) => id.startsWith("b:"))).toBe(true);
    const summary = (b.changes as Change[]).find((c) => c.id === "summary")!;
    expect(summary.improved).toMatch(/Docker/); // in-profile keyword added to the summary
    expect(b.relevantItems[0]).toMatchObject({ sectionType: "experience" });
    expect(b.scores.before).toHaveProperty("ats");
    expect(b.scores.after.keywordCoverage).toBeGreaterThan(b.scores.before.keywordCoverage);

    const saved = await owner.get(`/api/resumes/${resumeId}`);
    expect(JSON.stringify(saved.body.resume)).not.toContain("Hands-on with");
  });

  it("strips what a malicious model adds when the user has none of it", async () => {
    malicious.current = () => ({
      summary: "Backend developer running Kubernetes at scale; reduced costs by 40%.",
      bullets: [],
      projects: [],
      skillsOrder: [],
    });
    const res = await owner.post(`/api/resumes/${resumeId}/tailor`).send({ jobDescription: JD, jobTitle: "Senior Backend Engineer" });
    expect(res.status).toBe(200);
    const summary = (res.body.changes as Change[]).find((c) => c.id === "summary")!;
    expect(summary.improved).not.toMatch(/kubernetes/i);
    expect(summary.needsReview).toBe(true);
    expect(summary.reviewNotes.join(" ")).toMatch(/40/);
  });

  it("apply creates a new version with only the accepted changes, lineage and two analyses", async () => {
    const preview = await owner.post(`/api/resumes/${resumeId}/tailor`).send({ jobId });
    const changes = preview.body.changes as Change[];
    const bullet = changes.find((c) => c.id.startsWith("b:"))!;
    const res = await owner
      .post(`/api/resumes/${resumeId}/tailor/apply`)
      .send({ jobId, acceptedChangeIds: ["skills", bullet.id], edits: { [bullet.id]: "Owned the Java payments reconciliation service on Kubernetes" } });
    expect(res.status).toBe(201);
    const r = res.body.resume;
    expect(r).toMatchObject({ parentId: resumeId, rootId: resumeId, createdFrom: "tailored", jobId, jobTitle: "Senior Backend Engineer", versionLabel: "Tailored: Senior Backend Engineer @ Acme" });
    const sections = r.sections as Section[];
    expect((sections.find((s) => s.type === "skills")!.items[0]!.skills as string[])).toContain("Docker");
    expect(sections.find((s) => s.type === "summary")!.items[0]!.text).toBe("Backend developer who builds reliable Java services."); // not accepted
    const bullets = sections.find((s) => s.type === "experience")!.items[0]!.bullets as string[];
    expect(bullets[0]).toMatch(/^Owned the Java payments reconciliation service/);
    expect(JSON.stringify(sections)).not.toMatch(/kubernetes/i); // edits are grounded too

    expect(res.body.before.analysisId).not.toBe(res.body.after.analysisId);
    expect(typeof res.body.before.score).toBe("number");
    expect(typeof res.body.after.score).toBe("number");
    expect(await AnalysisModel.countDocuments({ _id: { $in: [res.body.before.analysisId, res.body.after.analysisId] } })).toBe(2);

    const original = await owner.get(`/api/resumes/${resumeId}`);
    expect(original.body.resume.sections.find((s: Section) => s.type === "skills").items[0].skills).not.toContain("Docker"); // original untouched
  });

  it("apply needs at least one known change", async () => {
    expect((await owner.post(`/api/resumes/${resumeId}/tailor/apply`).send({ jobId, acceptedChangeIds: [] })).status).toBe(400);
    expect((await owner.post(`/api/resumes/${resumeId}/tailor/apply`).send({ jobId, acceptedChangeIds: ["made-up"] })).status).toBe(400);
  });
});
