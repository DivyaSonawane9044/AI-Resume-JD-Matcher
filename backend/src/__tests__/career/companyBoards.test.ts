import { describe, expect, it } from "vitest";
import { buildMatchTerms, careersUrl, groupByCompany, jobMatches, type BoardListing } from "../../services/career/companyBoards.js";

const days = (n: number) => new Date(Date.UTC(2026, 11, 16) - n * 86_400_000);
const job = (id: string, company: string, title: string, over: Partial<BoardListing> = {}): BoardListing => ({
  id,
  source: "greenhouse",
  feed: `greenhouse:${company.toLowerCase()}`,
  title,
  skills: [],
  location: "Remote",
  company: { name: company, domain: null, logoUrl: null },
  originalUrl: `https://boards.greenhouse.io/${company.toLowerCase()}/jobs/${id}`,
  applyUrl: `https://boards.greenhouse.io/${company.toLowerCase()}/jobs/${id}#app`,
  postedAt: days(1),
  ...over,
});

describe("company boards", () => {
  it("derives the careers board from the feed, falling back to the listing's host", () => {
    expect(careersUrl({ source: "greenhouse", feed: "greenhouse:stripe", originalUrl: "https://stripe.com/jobs/1" })).toBe("https://boards.greenhouse.io/stripe");
    expect(careersUrl({ source: "lever", feed: "lever:paytm", originalUrl: "x" })).toBe("https://jobs.lever.co/paytm");
    expect(careersUrl({ source: "ashby", feed: "ashby:linear", originalUrl: "x" })).toBe("https://jobs.ashbyhq.com/linear");
    expect(careersUrl({ source: "ashby", feed: "ashby", originalUrl: "https://jobs.example.com/a/b?c=1" })).toBe("https://jobs.example.com");
    expect(careersUrl({ source: "ashby", feed: "ashby", originalUrl: "javascript:alert(1)" })).toBeNull();
  });

  it("uses the search box first, then the profile", () => {
    expect(buildMatchTerms(" react ", { targetRoles: ["Backend Developer"], skills: ["Go"] })).toMatchObject({ basis: "query", titlePhrases: ["react"], skills: ["react"] });
    expect(buildMatchTerms("", { targetRoles: ["Backend Developer"], skills: ["Go"] })).toMatchObject({ basis: "profile", titlePhrases: ["Backend Developer"], skills: ["Go"] });
    expect(buildMatchTerms(undefined, { targetRoles: [], skills: [] }).basis).toBe("none");
  });

  it("matches every word of a phrase in the title, or an exact skill", () => {
    const terms = { titlePhrases: ["frontend developer"], skills: ["React"] };
    expect(jobMatches({ title: "Senior Frontend Developer", skills: [] }, terms)).toBe(true);
    expect(jobMatches({ title: "Frontend Lead", skills: [] }, terms)).toBe(false);
    expect(jobMatches({ title: "UI Engineer", skills: ["react"] }, terms)).toBe(true);
    expect(jobMatches({ title: "Anything", skills: [] }, { titlePhrases: [], skills: [] })).toBe(false);
  });

  it("groups by company, sorts by matching openings and lists matches first", () => {
    const groups = groupByCompany(
      [
        job("1", "Acme", "Backend Engineer", { postedAt: days(1) }),
        job("2", "Acme", "Data Analyst", { postedAt: days(5) }),
        job("3", "Acme", "Office Manager", { postedAt: days(0), company: { name: "acme", domain: "acme.com", logoUrl: "https://logo/acme.png" } }),
        job("4", "Globex", "Frontend Engineer", { skills: ["React"], postedAt: days(9) }),
        job("5", "Globex", "React Native Engineer", { postedAt: days(3) }),
      ],
      { titlePhrases: ["engineer"], skills: ["React"] },
    );
    expect(groups.map((g) => [g.company, g.openings, g.matchingOpenings])).toEqual([
      ["Globex", 2, 2],
      ["Acme", 3, 1],
    ]);
    const acme = groups[1]!;
    expect(acme.jobs.map((j) => j.id)).toEqual(["1", "3", "2"]);
    expect(acme.jobs[0]!.matches).toBe(true);
    expect(acme.logoUrl).toBe("https://logo/acme.png");
    expect(acme.latestPostedAt).toEqual(days(0));
    expect(acme.careersUrl).toBe("https://boards.greenhouse.io/acme");
  });
});
