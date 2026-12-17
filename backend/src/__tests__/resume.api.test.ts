import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { authRouter } from "../routes/auth.routes.js";
import { profileRouter } from "../routes/profile.routes.js";
import { analysisRouter } from "../routes/analysis.routes.js";
import { resumeRouter } from "../routes/resume.routes.js";
import { errorHandler, notFound } from "../middleware/errorHandler.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { SAMPLE_JOBS, SAMPLE_RESUME } from "../data/samples.js";
import { extractResume } from "../services/extract.service.js";
import { startsWithActionVerb } from "../services/ats.js";
import { makePdf } from "./helpers/makePdf.js";

// Same middleware as createApp(), with the resume router mounted the way routes/index.ts will mount it.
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
const PNG_1PX = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

const PROFILE = {
  personal: { fullName: "Priya Raman", phone: "+91 98765 43210", city: "Bengaluru", linkedinUrl: "linkedin.com/in/priyaraman", githubUrl: "github.com/priyar" },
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
      bullets: ["Responsible for the payments reconciliation service", "Built REST APIs in Spring Boot handling 2 million requests a day", "Worked on PostgreSQL query tuning"],
    },
  ],
  education: [{ qualification: "B.Tech Computer Science", institution: "VIT University", graduationYear: 2021, grade: "8.6 CGPA" }],
  projects: [{ name: "LedgerLite", description: "A double-entry bookkeeping API", tech: ["Java", "PostgreSQL"], url: "https://github.com/priyar/ledgerlite" }],
  achievements: ["Won the internal hackathon"],
};

type Section = { id: string; type: string; title: string; visible: boolean; items: Record<string, unknown>[] };
const find = (sections: Section[], type: string) => sections.find((s) => s.type === type)!;

beforeAll(async () => {
  await connectDB();
  await owner.post("/api/auth/signup").send({ name: "Priya Raman", email: "resume@test.dev", password: "secret123" });
  await other.post("/api/auth/signup").send({ name: "Someone Else", email: "other-resume@test.dev", password: "secret123" });
  expect((await owner.patch("/api/profile").send(PROFILE)).status).toBe(200);
  expect((await owner.post("/api/profile/photo").attach("photo", PNG_1PX, { filename: "me.png", contentType: "image/png" })).status).toBe(200);
});
afterAll(disconnectDB);

describe("resumes API", () => {
  let blankId = "";
  let profileId = "";

  it("requires login", async () => {
    expect((await request(app).get("/api/resumes")).status).toBe(401);
    expect((await request(app).post("/api/resumes").send({ mode: "blank" })).status).toBe(401);
  });

  it("creates a blank resume with the default sections", async () => {
    const res = await owner.post("/api/resumes").send({ mode: "blank" });
    expect(res.status).toBe(201);
    const r = res.body.resume;
    blankId = r.id;
    expect(r).toMatchObject({ title: "Untitled resume", templateId: "ats-professional", createdFrom: "blank", versionLabel: "v1", parentId: null });
    expect(r.theme).toMatchObject({ font: "helvetica", spacing: "normal", pageMode: "one", paperSize: "a4", fontScale: 1 });
    expect(r.sections.map((s: Section) => s.type)).toEqual(["header", "headline", "summary", "experience", "projects", "skills", "education"]);
    expect(find(r.sections, "header").items[0]).toMatchObject({ fullName: "Priya Raman", email: "resume@test.dev" });
    expect(r).not.toHaveProperty("userId");
  });

  it("creates a resume from the profile, in the template's section order, without inventing a summary", async () => {
    const res = await owner.post("/api/resumes").send({ mode: "profile", templateId: "modern-corporate" });
    expect(res.status).toBe(201);
    const r = res.body.resume;
    profileId = r.id;
    expect(r).toMatchObject({ title: "Backend Developer resume", templateId: "modern-corporate", createdFrom: "profile", targetRole: "Senior Backend Engineer" });
    expect(r.photo).toEqual({ show: true, shape: "circle" }); // template supports photos and the profile has one
    expect(JSON.stringify(r)).not.toContain("data:image"); // the image itself is never copied
    expect(find(r.sections, "header").items[0]).toMatchObject({
      fullName: "Priya Raman",
      phone: "+91 98765 43210",
      location: "Bengaluru",
      linkedinUrl: "https://linkedin.com/in/priyaraman",
    });
    expect(find(r.sections, "headline").items[0]!.text).toBe("Backend Developer");
    expect(find(r.sections, "summary").items[0]!.text).toBe("");
    expect(find(r.sections, "experience").items[0]).toMatchObject({ title: "Software Engineer", subtitle: "Finlytics", startDate: "2021-07", current: true });
    const skills = find(r.sections, "skills").items;
    expect(skills[0]).toMatchObject({ label: "Technical", skills: ["Java", "Spring Boot", "PostgreSQL", "Docker"] });
    expect(skills[1]).toMatchObject({ label: "Soft skills", skills: ["Communication"] });
    expect(find(r.sections, "education").items[0]).toMatchObject({ title: "B.Tech Computer Science", subtitle: "VIT University", endDate: "2021", description: "Grade: 8.6 CGPA" });
    expect(find(r.sections, "achievements").items[0]).toMatchObject({ title: "Won the internal hackathon" });
  });

  it("creates a resume from an uploaded PDF", async () => {
    const pdf = makePdf(SAMPLE_RESUME.split("\n").filter(Boolean));
    const res = await owner.post("/api/resumes").field("mode", "upload").attach("resume", pdf, { filename: "aarav-cv.pdf", contentType: "application/pdf" });
    expect(res.status).toBe(201);
    const r = res.body.resume;
    expect(r).toMatchObject({ title: "aarav-cv", createdFrom: "upload" });
    expect(res.body.import).toMatchObject({ source: "mock", mockReason: "no_key" });
    expect(find(r.sections, "header").items[0]).toMatchObject({ fullName: "Aarav Mehta", email: "aarav.mehta@example.com" });
    expect(find(r.sections, "summary").items[0]!.text).toMatch(/3 years of experience/);
    const exp = find(r.sections, "experience").items;
    expect(exp.map((e) => e.subtitle).join(" ")).toMatch(/BrightCart/);
    expect((exp[0]!.bullets as string[]).length).toBeGreaterThan(2);
    expect(find(r.sections, "skills").items[0]!.skills).toEqual(expect.arrayContaining(["React", "Node.js", "MongoDB"]));
    expect(find(r.sections, "education").items[0]!.title).toMatch(/Computer Engineering/);
  });

  it("rejects an upload without a file and an unsupported file", async () => {
    expect((await owner.post("/api/resumes").send({ mode: "upload" })).status).toBe(400);
    const txt = await owner.post("/api/resumes").field("mode", "upload").attach("resume", Buffer.from("hello"), { filename: "cv.txt", contentType: "text/plain" });
    expect(txt.status).toBe(400);
  });

  it("lists only the owner's resumes, with an ATS score", async () => {
    const mine = await owner.get("/api/resumes");
    expect(mine.status).toBe(200);
    expect(mine.body.resumes).toHaveLength(3);
    for (const r of mine.body.resumes) {
      expect(r.atsScore).toBeGreaterThanOrEqual(0);
      expect(r.analyses).toEqual([]);
    }
    expect((await other.get("/api/resumes")).body.resumes).toHaveLength(0);
  });

  it("isolates resumes between users (404 for every route)", async () => {
    const id = profileId;
    expect((await other.get(`/api/resumes/${id}`)).status).toBe(404);
    expect((await other.patch(`/api/resumes/${id}`).send({ title: "mine now" })).status).toBe(404);
    expect((await other.post(`/api/resumes/${id}/duplicate`)).status).toBe(404);
    expect((await other.get(`/api/resumes/${id}/text`)).status).toBe(404);
    expect((await other.get(`/api/resumes/${id}/ats`)).status).toBe(404);
    expect((await other.get(`/api/resumes/${id}/docx`)).status).toBe(404);
    expect((await other.post(`/api/resumes/${id}/ai/suggest`).send({ section: "summary" })).status).toBe(404);
    expect((await other.delete(`/api/resumes/${id}`)).status).toBe(404);
    expect((await owner.get("/api/resumes/not-an-id")).status).toBe(404);
    expect((await owner.get(`/api/resumes/${id}`)).body.resume.title).toBe("Backend Developer resume");
  });

  it("validates updates: plain text only, https links, caps, known templates and colours", async () => {
    const { sections } = (await owner.get(`/api/resumes/${blankId}`)).body.resume as { sections: Section[] };
    const withExp = (item: Record<string, unknown>) =>
      sections.map((s) => (s.type === "experience" ? { ...s, items: [{ ...s.items[0], ...item }] } : s));

    const html = await owner.patch(`/api/resumes/${blankId}`).send({ sections: withExp({ bullets: ["<b>Built</b> things"] }) });
    expect(html.status).toBe(400);
    expect(html.body.error.code).toBe("VALIDATION_ERROR");
    expect(JSON.stringify(html.body.error.details)).toMatch(/plain text/);

    expect((await owner.patch(`/api/resumes/${blankId}`).send({ sections: withExp({ url: "http://example.com" }) })).status).toBe(400);
    expect((await owner.patch(`/api/resumes/${blankId}`).send({ sections: withExp({ url: "javascript:alert(1)" }) })).status).toBe(400);
    expect((await owner.patch(`/api/resumes/${blankId}`).send({ sections: withExp({ bullets: Array.from({ length: 13 }, (_, i) => `Bullet ${i}`) }) })).status).toBe(400);
    expect((await owner.patch(`/api/resumes/${blankId}`).send({ sections: withExp({ title: "x".repeat(121) }) })).status).toBe(400);
    expect((await owner.patch(`/api/resumes/${blankId}`).send({ sections: [...sections, { ...sections[0], id: "second-header" }] })).status).toBe(400);
    expect((await owner.patch(`/api/resumes/${blankId}`).send({ sections: [...sections, { ...sections[1] }] })).status).toBe(400); // duplicate id
    expect((await owner.patch(`/api/resumes/${blankId}`).send({ templateId: "comic-sans" })).status).toBe(400);
    expect((await owner.patch(`/api/resumes/${blankId}`).send({ theme: { accent: "red" } })).status).toBe(400);
    expect((await owner.patch(`/api/resumes/${blankId}`).send({ theme: { font: "papyrus" } })).status).toBe(400);
    expect((await owner.patch(`/api/resumes/${blankId}`).send({ title: "<script>x</script>" })).status).toBe(400);

    // A valid partial update merges theme fields, adds https:// and drops empty bullet lines.
    const ok = await owner
      .patch(`/api/resumes/${blankId}`)
      .send({ title: "Backend CV", theme: { spacing: "compact" }, sections: withExp({ title: "Engineer", url: "github.com/priyar", bullets: ["Shipped a < 5 ms cache", ""] }) });
    expect(ok.status).toBe(200);
    expect(ok.body.resume.title).toBe("Backend CV");
    expect(ok.body.resume.theme).toMatchObject({ spacing: "compact", font: "helvetica", accent: "#1f2937" });
    expect(find(ok.body.resume.sections, "experience").items[0]).toMatchObject({ url: "https://github.com/priyar", bullets: ["Shipped a < 5 ms cache"] });
  });

  it("duplicates as a new version with lineage", async () => {
    const v2 = await owner.post(`/api/resumes/${profileId}/duplicate`);
    expect(v2.status).toBe(201);
    expect(v2.body.resume).toMatchObject({ parentId: profileId, rootId: profileId, versionLabel: "v2", createdFrom: "copy", title: "Backend Developer resume (v2)" });
    const original = (await owner.get(`/api/resumes/${profileId}`)).body.resume;
    expect(v2.body.resume.sections).toEqual(original.sections);

    const v3 = await owner.post(`/api/resumes/${v2.body.resume.id}/duplicate`);
    expect(v3.body.resume).toMatchObject({ parentId: v2.body.resume.id, rootId: profileId, versionLabel: "v3", title: "Backend Developer resume (v3)" });
  });

  it("renders plain text with standard headings and runs the ATS checks on it", async () => {
    const text = await owner.get(`/api/resumes/${profileId}/text`);
    expect(text.status).toBe(200);
    expect(text.headers["content-type"]).toMatch(/text\/plain/);
    expect(text.text.split("\n")[0]).toBe("Priya Raman");
    expect(text.text).toContain("linkedin.com/in/priyaraman");
    expect(text.text).toMatch(/^EXPERIENCE$/m);
    expect(text.text).toContain("Software Engineer, Finlytics, Bengaluru\nJul 2021 – Present");
    expect(text.text).toContain("• Built REST APIs in Spring Boot handling 2 million requests a day");
    expect(text.text).not.toMatch(/^SUMMARY$/m); // empty sections are left out

    const ats = await owner.get(`/api/resumes/${profileId}/ats`);
    expect(ats.status).toBe(200);
    expect(ats.body.report.checks).toHaveLength(8);
    const byId = Object.fromEntries(ats.body.report.checks.map((c: { id: string; status: string }) => [c.id, c.status]));
    expect(byId).toMatchObject({ email: "pass", phone: "pass", linkedin: "pass", sections: "pass", layout: "pass" });
  });

  it("hides sections that are switched off", async () => {
    const { sections } = (await owner.get(`/api/resumes/${profileId}`)).body.resume as { sections: Section[] };
    const hidden = sections.map((s) => (s.type === "projects" ? { ...s, visible: false } : s));
    await owner.patch(`/api/resumes/${profileId}`).send({ sections: hidden }).expect(200);
    expect((await owner.get(`/api/resumes/${profileId}/text`)).text).not.toContain("LedgerLite");
    await owner.patch(`/api/resumes/${profileId}`).send({ sections }).expect(200);
  });

  it("exports a DOCX with the person's name, and the photo only where the template allows it", async () => {
    const res = await owner.get(`/api/resumes/${profileId}/docx`).buffer(true).parse((r, cb) => {
      const chunks: Buffer[] = [];
      r.on("data", (c: Buffer) => chunks.push(c));
      r.on("end", () => cb(null, Buffer.concat(chunks)));
    });
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/wordprocessingml/);
    expect(res.headers["content-disposition"]).toMatch(/attachment; filename="Backend-Developer-resume.docx"/);
    const buf = res.body as Buffer;
    expect(buf.subarray(0, 2).toString()).toBe("PK");
    const { text } = await extractResume(buf);
    expect(text).toContain("Priya Raman");
    expect(text).toContain("EXPERIENCE");
    expect(buf.includes("word/media/")).toBe(true); // modern-corporate supports photos and photo.show is on

    // An ATS template never includes the photo, even with photo.show still on.
    await owner.patch(`/api/resumes/${profileId}`).send({ templateId: "ats-professional", photo: { show: true } }).expect(200);
    const ats = await owner.get(`/api/resumes/${profileId}/docx`).buffer(true).parse((r, cb) => {
      const chunks: Buffer[] = [];
      r.on("data", (c: Buffer) => chunks.push(c));
      r.on("end", () => cb(null, Buffer.concat(chunks)));
    });
    expect((ats.body as Buffer).subarray(0, 2).toString()).toBe("PK");
    expect((ats.body as Buffer).includes("word/media/")).toBe(false);
  });

  it("AI suggestions (mock mode) are grounded: no invented numbers or skills, action verbs, placeholders", async () => {
    const r = (await owner.get(`/api/resumes/${profileId}`)).body.resume;
    const source = `${(await owner.get(`/api/resumes/${profileId}/text`)).text}\nTotal experience: 4 years`;
    const sourceNumbers = new Set(source.match(/\d+(?:\.\d+)?/g));
    const numbersIn = (s: string) => (s.replace(/\[[^\]]*\]/g, " ").match(/\d+(?:\.\d+)?/g) ?? []);

    const summary = await owner.post(`/api/resumes/${profileId}/ai/suggest`).send({ section: "summary" });
    expect(summary.status).toBe(200);
    expect(summary.body).toMatchObject({ source: "mock", mockReason: "no_key", target: "summary" });
    expect(summary.body.suggestions.length).toBeGreaterThanOrEqual(2);
    expect(summary.body.suggestions[0].text).toMatch(/^Backend Developer with 4 years of experience in Java, Spring Boot, PostgreSQL and Docker\./);

    const exp = await owner.post(`/api/resumes/${profileId}/ai/suggest`).send({ section: "experience", itemIndex: 0 });
    expect(exp.status).toBe(200);
    const bullets = exp.body.suggestions as { text: string; original: string; needsReview: boolean }[];
    // The bullet with a real number already starts with an action verb, so it isn't rewritten.
    expect(bullets).toHaveLength(2);
    expect(bullets[0]).toMatchObject({ original: "Responsible for the payments reconciliation service" });
    expect(bullets[0]!.text).toMatch(/^Owned the payments reconciliation service, .*\[X%\]/);
    expect(bullets[1]).toMatchObject({ original: "Worked on PostgreSQL query tuning" });
    expect(bullets[1]!.text).toMatch(/^Developed PostgreSQL query tuning/);

    const project = await owner.post(`/api/resumes/${profileId}/ai/suggest`).send({ section: "project", itemIndex: 0 });
    expect(project.status).toBe(200);
    const skills = await owner.post(`/api/resumes/${profileId}/ai/suggest`).send({ section: "skills" });
    expect(skills.status).toBe(200);
    for (const s of skills.body.suggestions) expect(source.toLowerCase()).toContain(s.text.toLowerCase().split(" ")[0]);

    for (const s of [...summary.body.suggestions, ...bullets, ...project.body.suggestions, ...skills.body.suggestions]) {
      expect(s.needsReview).toBe(false);
      for (const n of numbersIn(s.text)) expect(sourceNumbers.has(n)).toBe(true);
    }
    for (const b of [...bullets, ...project.body.suggestions]) expect(startsWithActionVerb(b.text)).toBe(true);

    // Nothing was saved.
    expect((await owner.get(`/api/resumes/${profileId}`)).body.resume.sections).toEqual(r.sections);
    // Bad input
    expect((await owner.post(`/api/resumes/${profileId}/ai/suggest`).send({ section: "hobbies" })).status).toBe(400);
  });

  it("analyses the resume against a job and records it as resume performance", async () => {
    const jd = SAMPLE_JOBS[2]!.jd;
    const res = await owner.post(`/api/resumes/${profileId}/analyze`).send({ jobDescription: jd, jobTitle: "Backend Engineer" });
    expect(res.status).toBe(201);
    expect(res.body.analysis).toMatchObject({ resumeFileName: "Backend Developer resume", jobTitle: "Backend Engineer", source: "mock" });

    const history = await owner.get("/api/analyses");
    expect(history.body.analyses.map((a: { id: string }) => a.id)).toContain(res.body.analysis.id);

    const listed = (await owner.get("/api/resumes")).body.resumes.find((x: { id: string }) => x.id === profileId);
    expect(listed.analysisIds).toEqual([res.body.analysis.id]);
    expect(listed.analyses[0]).toMatchObject({ id: res.body.analysis.id, jobTitle: "Backend Engineer" });

    expect((await owner.post(`/api/resumes/${profileId}/analyze`).send({ jobDescription: "short" })).status).toBe(400);
    expect((await owner.post(`/api/resumes/${blankId}/analyze`).send({ jobDescription: jd })).status).toBe(400); // too little content
  });

  it("deletes a resume", async () => {
    await owner.delete(`/api/resumes/${blankId}`).expect(204);
    expect((await owner.get(`/api/resumes/${blankId}`)).status).toBe(404);
  });
});
