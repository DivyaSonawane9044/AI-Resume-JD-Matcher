import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { connectDB, disconnectDB } from "../config/db.js";
import { apiRouter } from "../routes/index.js";
import { profileRouter } from "../routes/profile.routes.js";
import { errorHandler, notFound } from "../middleware/errorHandler.js";
import { SAMPLE_RESUME } from "../data/samples.js";
import { makePdf } from "./helpers/makePdf.js";

/**
 * Builds the app with /api/profile mounted here, so these tests don't depend on routes/index.ts.
 * Mounted before apiRouter, so it also works once the integrator adds the real mount line.
 */
function buildApp() {
  const app = express();
  app.use(express.json({ limit: "200kb" }));
  app.use(cookieParser());
  app.use("/api/profile", profileRouter);
  app.use("/api", apiRouter);
  app.use("/api", notFound);
  app.use(errorHandler);
  return app;
}

const app = buildApp();
const agent = request.agent(app);
const resumePdf = makePdf(SAMPLE_RESUME.split("\n").filter(Boolean));

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.alloc(64, 3)]);

beforeAll(async () => {
  await connectDB();
  await agent.post("/api/auth/signup").send({ name: "Priya Sharma", email: "priya@test.dev", password: "secret123" });
});
afterAll(disconnectDB);

describe("profile API", () => {
  it("requires login", async () => {
    expect((await request(app).get("/api/profile")).status).toBe(401);
    expect((await request(app).patch("/api/profile").send({})).status).toBe(401);
  });

  it("creates an empty profile on first request, prefilled from the account", async () => {
    const res = await agent.get("/api/profile");
    expect(res.status).toBe(200);
    const { profile, completeness } = res.body;
    expect(profile.personal).toMatchObject({ fullName: "Priya Sharma", email: "priya@test.dev", photo: null });
    expect(profile.skills).toEqual([]);
    expect(profile.onboarding).toMatchObject({ completedSteps: [], currentStep: "personal", completedAt: null });
    expect(completeness.score).toBe(6); // only the name
    expect(completeness.missing[0]).toMatchObject({ step: "personal" });

    // Same profile on the next request, not a second one
    expect((await agent.get("/api/profile")).body.profile.id).toBe(profile.id);
  });

  it("saves a step, merges sub-fields and records onboarding progress", async () => {
    const res = await agent.patch("/api/profile").send({
      personal: { phone: " +91 98765 43210 ", city: "Pune", linkedinUrl: "linkedin.com/in/priya", preferredLocations: ["Pune", "pune", "Remote"] },
      onboarding: { completedStep: "personal", currentStep: "professional" },
    });
    expect(res.status).toBe(200);
    const { personal, onboarding } = res.body.profile;
    expect(personal).toMatchObject({
      fullName: "Priya Sharma", // untouched
      phone: "+91 98765 43210", // trimmed
      linkedinUrl: "https://linkedin.com/in/priya", // https added
      preferredLocations: ["Pune", "Remote"], // de-duplicated
    });
    expect(onboarding).toMatchObject({ completedSteps: ["personal"], currentStep: "professional" });

    const skills = await agent.patch("/api/profile").send({
      skills: [{ name: "React", level: "advanced" }, { name: "react" }, { name: "SQL" }],
      onboarding: { completedStep: "skills", completed: true },
    });
    expect(skills.body.profile.skills).toEqual([
      { name: "React", level: "advanced" },
      { name: "SQL", level: null },
    ]);
    expect(skills.body.profile.onboarding.completedAt).not.toBeNull();
    expect(skills.body.completeness.score).toBeGreaterThan(20);
  });

  it("rejects invalid fields with VALIDATION_ERROR details", async () => {
    const bad = async (body: object) => {
      const res = await agent.patch("/api/profile").send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
      return res.body.error.details as { path: string; message: string }[];
    };

    expect((await bad({ personal: { linkedinUrl: "https://evil.com/in/priya" } }))[0]!.path).toBe("personal.linkedinUrl");
    expect((await bad({ personal: { githubUrl: "https://linkedin.com/x" } }))[0]!.path).toBe("personal.githubUrl");
    expect((await bad({ personal: { portfolioUrl: "http://priya.dev" } }))[0]!.path).toBe("personal.portfolioUrl");
    expect((await bad({ personal: { portfolioUrl: "javascript:alert(1)" } }))[0]!.path).toBe("personal.portfolioUrl");
    expect((await bad({ personal: { email: "nope" } }))[0]!.path).toBe("personal.email");
    expect((await bad({ personal: { dribbbleUrl: "https://behance.net/me" } }))[0]!.path).toBe("personal.dribbbleUrl");
    expect((await bad({ personal: { behanceUrl: "https://notbehance.net/me" } }))[0]!.path).toBe("personal.behanceUrl");
    expect((await bad({ personal: { otherUrl: "http://me.dev" } }))[0]!.path).toBe("personal.otherUrl");
    expect((await bad({ preferences: { jobSearchStatus: "maybe" } }))[0]!.path).toBe("preferences.jobSearchStatus");
    expect((await bad({ languages: [{ name: "English", proficiency: "excellent" }] }))[0]!.path).toBe("languages.0.proficiency");
    expect((await bad({ languages: [{ name: "  " }] }))[0]!.path).toBe("languages.0.name");
    expect((await bad({ awards: [{ title: "A", issuer: "", year: 1800, description: "" }] }))[0]!.path).toBe("awards.0.year");
    expect(
      (await bad({ positions: [{ title: "Lead", organisation: "Club", startDate: "2022-05", endDate: "2021-01", description: "" }] }))[0]!.path,
    ).toBe("positions.0.endDate");
    expect((await bad({ professional: { employmentStatus: "retired" } }))[0]!.path).toBe("professional.employmentStatus");
    expect((await bad({ preferences: { salaryMin: 20, salaryMax: 10 } }))[0]!.path).toBe("preferences.salaryMin");
    expect((await bad({ preferences: { workModes: ["space"] } }))[0]!.path).toMatch(/^preferences\.workModes/);
    expect((await bad({ skills: Array.from({ length: 61 }, (_, i) => ({ name: `S${i}` })) }))[0]!.path).toBe("skills");
    expect((await bad({ personal: { fullName: "x".repeat(81) } }))[0]!.path).toBe("personal.fullName");
    expect((await bad({ isAdmin: true })).length).toBeGreaterThan(0); // unknown keys
    expect((await bad({ personal: { userId: "x" } })).length).toBeGreaterThan(0);
    const exp = await bad({
      experience: [{ title: "Dev", company: "A", location: "", startDate: "2023-05", endDate: "2022-01", current: false, bullets: [] }],
    });
    expect(exp[0]!.path).toBe("experience.0.endDate");
  });

  it("checks salaryMin ≤ salaryMax against the stored value when only one is sent", async () => {
    await agent.patch("/api/profile").send({ preferences: { salaryMin: 10, salaryMax: 20 } }).expect(200);
    const res = await agent.patch("/api/profile").send({ preferences: { salaryMin: 30 } });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe("preferences.salaryMin");
    expect((await agent.get("/api/profile")).body.profile.preferences.salaryMin).toBe(10); // not saved
  });

  it("isolates profiles between users", async () => {
    const other = request.agent(app);
    await other.post("/api/auth/signup").send({ name: "Rahul Verma", email: "rahul@test.dev", password: "secret123" });
    await other.patch("/api/profile").send({ personal: { city: "Delhi" } }).expect(200);

    const mine = (await agent.get("/api/profile")).body.profile;
    const theirs = (await other.get("/api/profile")).body.profile;
    expect(theirs.id).not.toBe(mine.id);
    expect(theirs.personal).toMatchObject({ fullName: "Rahul Verma", city: "Delhi" });
    expect(mine.personal.city).toBe("Pune");
    // There is no way to address another user's profile: the body can't carry a userId
    expect((await other.patch("/api/profile").send({ userId: mine.id })).status).toBe(400);
  });

  it("returns completeness on its own endpoint", async () => {
    const res = await agent.get("/api/profile/completeness");
    expect(res.status).toBe(200);
    expect(res.body.completeness.score).toBeGreaterThan(0);
    expect(res.body.completeness.score).toBeLessThan(100);
    expect(res.body.completeness.missing).toContainEqual({ field: "education", label: "Education", step: "education", weight: 10 });
  });

  it("round-trips social links, job search status and the new sections", async () => {
    const res = await agent.patch("/api/profile").send({
      personal: { dribbbleUrl: "dribbble.com/priya", behanceUrl: "https://www.behance.net/priya", otherUrl: "https://medium.com/@priya" },
      preferences: { jobSearchStatus: "actively_looking" },
      positions: [{ title: " Treasurer ", organisation: "Robotics Club", startDate: "2019-07", endDate: "", description: "Managed a budget" }],
      awards: [{ title: "Hackathon winner", issuer: "Smart India Hackathon", year: 2020, description: "" }],
      languages: [{ name: "English", proficiency: "fluent" }, { name: "english" }, { name: "Hindi" }],
    });
    expect(res.status).toBe(200);
    const fresh = (await agent.get("/api/profile")).body;
    expect(fresh.profile.personal).toMatchObject({
      dribbbleUrl: "https://dribbble.com/priya",
      behanceUrl: "https://www.behance.net/priya",
      otherUrl: "https://medium.com/@priya",
    });
    expect(fresh.profile.preferences.jobSearchStatus).toBe("actively_looking");
    expect(fresh.profile.positions).toEqual([
      { title: "Treasurer", organisation: "Robotics Club", startDate: "2019-07", endDate: null, description: "Managed a budget" },
    ]);
    expect(fresh.profile.awards).toEqual([{ title: "Hackathon winner", issuer: "Smart India Hackathon", year: 2020, description: "" }]);
    expect(fresh.profile.languages).toEqual([
      { name: "English", proficiency: "fluent" },
      { name: "Hindi", proficiency: null },
    ]);
    const missing = fresh.completeness.missing.map((m: { field: string }) => m.field);
    expect(missing).not.toContain("languages");
    expect(missing).not.toContain("positions");
    expect(missing).not.toContain("preferences.jobSearchStatus");
  });

  it("suggests skills from the known skill list", async () => {
    const res = await agent.get("/api/profile/skill-suggestions").query({ q: "rea" });
    expect(res.status).toBe(200);
    expect(res.body.suggestions[0]).toBe("React");
    expect(res.body.suggestions).toContain("React Native");
    expect((await agent.get("/api/profile/skill-suggestions").query({ q: "postgres" })).body.suggestions).toEqual(["PostgreSQL"]);
    expect((await agent.get("/api/profile/skill-suggestions")).body.suggestions.length).toBeGreaterThan(0);
  });
});

describe("profile photo", () => {
  const attach = (buf: Buffer, filename: string, contentType: string) =>
    agent.post("/api/profile/photo").attach("photo", buf, { filename, contentType });

  it("stores PNG, JPEG and WebP as data URLs, detected from their bytes", async () => {
    const png = await attach(PNG, "me.png", "image/png");
    expect(png.status).toBe(200);
    expect(png.body.profile.personal.photo).toMatch(/^data:image\/png;base64,/);

    // The declared type is ignored; the bytes decide
    expect((await attach(JPEG, "me.png", "image/png")).body.profile.personal.photo).toMatch(/^data:image\/jpeg;base64,/);
    expect((await attach(WEBP, "me.webp", "image/webp")).body.profile.personal.photo).toMatch(/^data:image\/webp;base64,/);
  });

  it("rejects other types, disguised files and files over 1 MB", async () => {
    const svg = await attach(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), "me.png", "image/png");
    expect(svg.status).toBe(400);
    expect(svg.body.error.message).toMatch(/PNG, JPEG or WebP/);

    const gif = await attach(Buffer.from("GIF89a" + "x".repeat(50)), "me.gif", "image/gif");
    expect(gif.status).toBe(400);

    const big = await attach(Buffer.concat([PNG, Buffer.alloc(1024 * 1024)]), "big.png", "image/png");
    expect(big.status).toBe(413);

    expect((await agent.post("/api/profile/photo")).status).toBe(400); // no file
    // The last good photo is still there
    expect((await agent.get("/api/profile")).body.profile.personal.photo).toMatch(/^data:image\/webp/);
  });

  it("removes the photo", async () => {
    const res = await agent.delete("/api/profile/photo");
    expect(res.status).toBe(200);
    expect(res.body.profile.personal.photo).toBeNull();
  });
});

describe("resume import", () => {
  const pdf = { filename: "resume.pdf", contentType: "application/pdf" };

  it("returns suggestions from a PDF without saving them", async () => {
    const before = (await agent.get("/api/profile")).body.profile;
    const res = await agent.post("/api/profile/import").attach("resume", resumePdf, pdf);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ source: "mock", mockReason: "no_key", model: null });
    const s = res.body.suggestions;
    expect(s.personal).toMatchObject({
      fullName: "Aarav Mehta",
      email: "aarav.mehta@example.com",
      githubUrl: "https://github.com/aaravm",
      city: "Pune",
    });
    expect(s.professional).toMatchObject({ currentTitle: "Software Engineer", totalExperienceYears: 3 });
    expect(s.skills).toEqual(expect.arrayContaining(["React", "TypeScript", "Node.js", "MongoDB"]));
    expect(s.experience).toHaveLength(2);
    expect(s.experience[0]).toMatchObject({ title: "Software Engineer", company: "BrightCart (E-commerce)", startDate: "2023", current: true });
    expect(s.experience[0].bullets[0]).toMatch(/^Built a React and TypeScript checkout flow/);
    expect(s.experience[1]).toMatchObject({ title: "Junior Developer", company: "PixelLabs", startDate: "2021", endDate: "2023" });
    expect(s.education[0]).toMatchObject({ qualification: "B.E. Computer Engineering", institution: "University of Pune", graduationYear: 2021 });
    expect(s.projects.map((p: { name: string }) => p.name)).toEqual(["TaskFlow", "Portfolio site"]);
    expect(s.projects[0].tech).toEqual(expect.arrayContaining(["React", "MongoDB", "WebSockets"]));

    // Nothing was saved
    const after = (await agent.get("/api/profile")).body.profile;
    expect(after.personal.fullName).toBe(before.personal.fullName);
    expect(after.experience).toEqual([]);
  });

  it("rejects a missing file and a non-resume file", async () => {
    expect((await agent.post("/api/profile/import")).status).toBe(400);
    const fake = await agent.post("/api/profile/import").attach("resume", Buffer.from("MZ not a pdf ".repeat(20)), pdf);
    expect(fake.status).toBe(400);
    expect(fake.body.error.message).toMatch(/PDF or DOCX/);
  });

  it("suggestions can be saved through PATCH as they are", async () => {
    const { suggestions: s } = (await agent.post("/api/profile/import").attach("resume", resumePdf, pdf)).body;
    const res = await agent.patch("/api/profile").send({
      experience: s.experience,
      education: s.education,
      projects: s.projects,
      skills: s.skills.map((name: string) => ({ name })),
    });
    expect(res.status).toBe(200);
    expect(res.body.profile.experience[0].endDate).toBeNull(); // current role
    expect(res.body.profile.experience[1].endDate).toBe("2023");
  });
});
