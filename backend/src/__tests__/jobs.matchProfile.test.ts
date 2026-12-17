import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { connectDB, disconnectDB } from "../config/db.js";
import { AnalysisModel } from "../models/Analysis.js";
import { ProfileModel } from "../models/Profile.js";
import { EMPTY_PROFILE } from "../services/jobs/match.js";
import { getMatchProfile, getMatchProfileWithSource } from "../services/jobs/matchProfile.js";
import { SAMPLE_RESUME } from "../data/samples.js";

beforeAll(connectDB);
afterAll(disconnectDB);

async function addAnalysis(userId: Types.ObjectId) {
  await AnalysisModel.create({
    userId,
    jobTitle: "Frontend Engineer",
    jobDescription: "x".repeat(100),
    resumeFileName: "cv.pdf",
    resumeText: SAMPLE_RESUME,
    score: 70,
    result: {},
    source: "mock",
    inputHash: "h",
  });
}

describe("getMatchProfile", () => {
  it("is empty for a user with no profile and no analysis", async () => {
    expect(await getMatchProfile(String(new Types.ObjectId()))).toEqual(EMPTY_PROFILE);
    expect(await getMatchProfile("not-an-id")).toEqual(EMPTY_PROFILE);
  });

  it("falls back to the latest analysis when there is no profile", async () => {
    const userId = new Types.ObjectId();
    await addAnalysis(userId);
    const p = await getMatchProfile(String(userId));
    expect(p.skills).toEqual(expect.arrayContaining(["React", "Node.js"]));
    expect(p.targetRoles).toEqual(["Frontend Engineer"]);
    expect(p.totalExperienceYears).toBeNull();
    expect((await getMatchProfileWithSource(String(userId))).source).toBe("analysis");
  });

  it("reports the analysis as the source while the profile is still empty", async () => {
    const userId = new Types.ObjectId();
    await addAnalysis(userId);
    await ProfileModel.create({ userId, personal: { fullName: "A", email: "a@b.co" } });
    const { profile, source } = await getMatchProfileWithSource(String(userId));
    expect(source).toBe("analysis");
    expect(profile.targetRoles).toEqual(["Frontend Engineer"]);
  });

  it("prefers the profile, scales a monthly salary to yearly, and fills gaps from the analysis", async () => {
    const userId = new Types.ObjectId();
    await addAnalysis(userId);
    await ProfileModel.create({
      userId,
      personal: { fullName: "A", email: "a@b.co", city: "Pune", preferredLocations: ["Bengaluru", "Pune"] },
      professional: { totalExperienceYears: 3 },
      preferences: { targetRoles: [], workModes: ["remote"], jobTypes: ["full_time"], salaryMin: 100000, salaryPeriod: "monthly", salaryCurrency: "INR" },
      skills: [{ name: "Go" }, { name: "Kubernetes" }],
    });

    const p = await getMatchProfile(String(userId));
    expect(p.skills).toEqual(["Go", "Kubernetes"]); // the user's confirmed skills, not the resume's
    expect(p.targetRoles).toEqual(["Frontend Engineer"]); // profile has none, so the analysis fills in
    expect(p.preferredLocations).toEqual(["Bengaluru", "Pune"]); // city merged without duplicates
    expect(p).toMatchObject({ totalExperienceYears: 3, workModes: ["remote"], jobTypes: ["full_time"], salaryMin: 1_200_000, salaryCurrency: "INR" });
    expect((await getMatchProfileWithSource(String(userId))).source).toBe("profile");
  });
});
