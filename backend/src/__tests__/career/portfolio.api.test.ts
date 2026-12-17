import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { connectDB, disconnectDB } from "../../config/db.js";
import { authRouter } from "../../routes/auth.routes.js";
import { portfolioRouter } from "../../routes/career/portfolio.routes.js";
import { publicPortfolioRouter } from "../../routes/career/publicPortfolio.routes.js";
import { errorHandler, notFound } from "../../middleware/errorHandler.js";
import { ProfileModel } from "../../models/Profile.js";
import { PortfolioModel } from "../../models/career/Portfolio.js";
import { UserModel } from "../../models/User.js";
import { dropUnsupportedNumbers, mockPortfolioAbout, slugify } from "../../services/career/portfolio.service.js";

/* Minimal app with the routers mounted the way routes/index.ts will mount them. */
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRouter);
app.use("/api/portfolio", portfolioRouter);
app.use("/api/public/portfolio", publicPortfolioRouter);
app.use("/api", notFound);
app.use(errorHandler);

const alice = request.agent(app);
const bob = request.agent(app);

const PHOTO = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).toString("base64")}`;

beforeAll(async () => {
  await connectDB();
  await PortfolioModel.init();
  await alice.post("/api/auth/signup").send({ name: "Asha Rao", email: "asha@portfolio.dev", password: "secret123" });
  await bob.post("/api/auth/signup").send({ name: "Bob Stone", email: "bob@portfolio.dev", password: "secret123" });
  // Alice's profile has everything, including contact details that must stay private by default.
  await alice.get("/api/portfolio");
  const user = await UserModel.findOne({ email: "asha@portfolio.dev" });
  await ProfileModel.updateOne(
    { userId: user!._id },
    {
      $set: {
        "personal.phone": "+91 98765 43210",
        "personal.photo": PHOTO,
        "personal.city": "Bengaluru",
        "personal.githubUrl": "https://github.com/asha",
        "personal.portfolioUrl": "javascript:alert(1)",
        "professional.currentTitle": "Frontend Developer",
        "professional.totalExperienceYears": 3,
        skills: [{ name: "React", level: "advanced" }, { name: "TypeScript", level: null }],
        experience: [{ title: "Frontend Developer", company: "BrightCart", location: "Remote", startDate: "2023-01", endDate: null, current: true, bullets: ["Built the checkout"] }],
        projects: [{ name: "ShopLens", description: "Price tracker", tech: ["React"], url: "https://shoplens.dev" }],
        education: [{ qualification: "B.Tech CSE", institution: "VIT", graduationYear: 2022, grade: "" }],
      },
    },
  );
});
afterAll(disconnectDB);

describe("portfolio API", () => {
  it("requires login for the owner routes", async () => {
    expect((await request(app).get("/api/portfolio")).status).toBe(401);
    expect((await request(app).post("/api/portfolio/publish")).status).toBe(401);
  });

  it("creates an unpublished draft from the profile, with email and phone hidden", async () => {
    const res = await alice.get("/api/portfolio");
    expect(res.status).toBe(200);
    expect(res.body.portfolio).toMatchObject({ slug: "asha-rao", published: false, accent: "violet", publicPath: "/p/asha-rao" });
    expect(res.body.portfolio.sections).toMatchObject({ email: false, phone: false, photo: true, skills: true });
    // The editor source has everything so the preview can toggle sections locally.
    expect(res.body.source).toMatchObject({ name: "Asha Rao", email: "asha@portfolio.dev", headline: "Frontend Developer" });
    // The same call again returns the same draft.
    expect((await alice.get("/api/portfolio")).body.portfolio.id).toBe(res.body.portfolio.id);
  });

  it("gives each user their own slug from their name", async () => {
    const res = await bob.get("/api/portfolio");
    expect(res.body.portfolio.slug).toBe("bob-stone");
  });

  it("validates PATCH and answers 409 for a slug that someone else owns", async () => {
    expect((await alice.patch("/api/portfolio").send({ slug: "-bad slug-" })).status).toBe(400);
    expect((await alice.patch("/api/portfolio").send({ published: true })).status).toBe(400);
    expect((await alice.patch("/api/portfolio").send({ about: "x".repeat(1201) })).status).toBe(400);
    expect((await alice.patch("/api/portfolio").send({ accent: "neon" })).status).toBe(400);
    expect((await alice.patch("/api/portfolio").send({})).status).toBe(400);

    const conflict = await alice.patch("/api/portfolio").send({ slug: "bob-stone" });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe("SLUG_TAKEN");

    const ok = await alice.patch("/api/portfolio").send({ slug: "Asha-Dev", headline: "Frontend engineer", about: "Hello there.", accent: "emerald", sections: { education: false } });
    expect(ok.status).toBe(200);
    expect(ok.body.portfolio).toMatchObject({ slug: "asha-dev", headline: "Frontend engineer", about: "Hello there.", accent: "emerald" });
    expect(ok.body.portfolio.sections).toMatchObject({ education: false, skills: true });
    // Keeping your own slug is not a conflict.
    expect((await alice.patch("/api/portfolio").send({ slug: "asha-dev" })).status).toBe(200);
  });

  it("returns 404 for unpublished and unknown portfolios", async () => {
    const res = await request(app).get("/api/public/portfolio/asha-dev");
    expect(res.status).toBe(404);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect((await request(app).get("/api/public/portfolio/nobody-here")).status).toBe(404);
    expect((await request(app).get("/api/public/portfolio/..%2F..")).status).toBe(404);
  });

  it("serves a published portfolio without hidden sections, contact details or unsafe links", async () => {
    const pub = await alice.post("/api/portfolio/publish");
    expect(pub.status).toBe(200);
    expect(pub.body.portfolio.published).toBe(true);
    expect(pub.body.portfolio.publishedAt).not.toBeNull();

    const res = await request(app).get("/api/public/portfolio/asha-dev");
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toMatch(/max-age=300/);
    const p = res.body.portfolio;
    expect(p).toMatchObject({ name: "Asha Rao", headline: "Frontend engineer", about: "Hello there.", accent: "emerald", location: "Bengaluru", photo: PHOTO });
    expect(p.skills.map((s: { name: string }) => s.name)).toEqual(["React", "TypeScript"]);
    expect(p.experience[0]).toMatchObject({ title: "Frontend Developer", company: "BrightCart", current: true });
    expect(p.links).toEqual([{ label: "GitHub", url: "https://github.com/asha" }]);
    // Hidden or private: not sent at all.
    expect(p).not.toHaveProperty("email");
    expect(p).not.toHaveProperty("phone");
    expect(p).not.toHaveProperty("education");
    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain("asha@portfolio.dev");
    expect(raw).not.toContain("98765");
    expect(raw).not.toContain("VIT");
    expect(raw).not.toContain("userId");
  });

  it("shows email and phone only when switched on, and hides more sections on request", async () => {
    await alice.patch("/api/portfolio").send({ sections: { email: true, phone: true, photo: false, skills: false, links: false } });
    const p = (await request(app).get("/api/public/portfolio/asha-dev")).body.portfolio;
    expect(p.email).toBe("asha@portfolio.dev");
    expect(p.phone).toBe("+91 98765 43210");
    expect(p).not.toHaveProperty("photo");
    expect(p).not.toHaveProperty("skills");
    expect(p).not.toHaveProperty("links");
  });

  it("unpublishes", async () => {
    const res = await alice.post("/api/portfolio/unpublish");
    expect(res.body.portfolio.published).toBe(false);
    expect((await request(app).get("/api/public/portfolio/asha-dev")).status).toBe(404);
  });

  it("writes a headline and About from the profile without a key (mock), using only profile facts", async () => {
    const res = await alice.post("/api/portfolio/generate-about");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ source: "mock", mockReason: "no_key" });
    expect(res.body.result.headline).toContain("Frontend Developer");
    expect(res.body.result.about).toContain("BrightCart");
    expect(res.body.result.about.length).toBeLessThanOrEqual(1200);
    // Suggestions only: nothing saved.
    expect((await alice.get("/api/portfolio")).body.portfolio.about).toBe("Hello there.");
  });
});

describe("portfolio helpers", () => {
  it("slugifies names into valid slugs", () => {
    expect(slugify("Asha Rao-Iyer!")).toBe("asha-rao-iyer");
    expect(slugify("José Núñez")).toBe("jose-nunez");
    expect(slugify("Al")).toBe("portfolio-al");
    expect(slugify("")).toBe("portfolio");
    expect(slugify("x".repeat(80)).length).toBeLessThanOrEqual(40);
  });

  it("drops sentences with numbers the profile doesn't contain", () => {
    const evidence = "Years of experience: 3\nRole: Developer | BrightCart";
    const text = "I have 3 years of experience. I grew revenue by 40%.\n\nI led a team of 12. I love React.";
    expect(dropUnsupportedNumbers(text, evidence)).toBe("I have 3 years of experience.\n\nI love React.");
  });

  it("builds the mock About only from facts", () => {
    const out = mockPortfolioAbout({
      personal: { fullName: "Ravi", email: "", phone: "", photo: null, city: "", preferredLocations: [], linkedinUrl: "", githubUrl: "", portfolioUrl: "" },
      professional: { currentTitle: "", employmentStatus: null, industry: "", jobCategory: "", totalExperienceYears: null, currentCompany: "", currentSalary: null, expectedSalary: null, noticePeriod: "", employmentTypes: [] },
      preferences: { targetRoles: ["Data Analyst"], preferredIndustries: [], preferredCompanies: [], workModes: [], jobTypes: [], salaryMin: null, salaryMax: null, salaryCurrency: "INR", salaryPeriod: "annual", willingToRelocate: false },
      education: [],
      certifications: [],
      skills: [{ name: "SQL", level: null }],
      experience: [],
      internships: [],
      projects: [],
    });
    expect(out.headline).toBe("Data Analyst · SQL");
    expect(out.about).toBe("I'm Ravi, a Data Analyst. I work with SQL. I'm looking for Data Analyst roles.");
  });
});
