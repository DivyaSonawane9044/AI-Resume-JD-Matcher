import { describe, expect, it } from "vitest";
import { mockCoverLetter, reviewCoverLetter, splitSentences } from "../../services/career/coverLetter.js";
import { filterEvidencedSkills, mockLinkedin } from "../../services/career/linkedin.js";
import { linkedinAiSchema } from "../../schemas/career/linkedin.schema.js";
import { coverLetterAiSchema } from "../../schemas/career/coverLetter.schema.js";
import { SAMPLE_JOBS, SAMPLE_RESUME } from "../../data/samples.js";

describe("reviewCoverLetter (fact-check guard)", () => {
  it("passes sentences whose numbers and skills are all in the resume", () => {
    const notes = reviewCoverLetter(
      { paragraphs: ["I built a React and TypeScript checkout flow used by 40,000 monthly customers. I set up CI/CD with GitHub Actions."] },
      SAMPLE_RESUME,
    );
    expect(notes).toEqual([]);
  });

  it("flags invented numbers and skills, per sentence and paragraph", () => {
    const notes = reviewCoverLetter(
      {
        paragraphs: [
          "I enjoy building products.",
          "I improved conversion by 35% using React. I also ran our Kubernetes clusters on AWS. Thanks for reading.",
        ],
      },
      SAMPLE_RESUME,
    );
    expect(notes).toHaveLength(2);
    expect(notes[0]).toMatchObject({ paragraph: 1, sentence: "I improved conversion by 35% using React." });
    expect(notes[0]!.notes[0]).toMatch(/numbers that aren't in your resume \(35\)/);
    expect(notes[1]!.sentence).toMatch(/Kubernetes/);
    expect(notes[1]!.notes[0]).toMatch(/Mentions AWS, Kubernetes/);
  });

  it("allows numbers from the company/role context and treats 40,000 and 40000 the same", () => {
    expect(reviewCoverLetter({ paragraphs: ["I'd love to join as SDE 2. My checkout served 40000 customers."] }, SAMPLE_RESUME, "Acme SDE 2")).toEqual([]);
  });

  it("splits sentences without breaking on decimals or tech names", () => {
    expect(splitSentences("I use Node.js daily. Lighthouse score 98.5 on my site! Done")).toEqual([
      "I use Node.js daily.",
      "Lighthouse score 98.5 on my site!",
      "Done",
    ]);
  });

  it("builds a mock letter that passes its own guard, for every tone and length", () => {
    for (const tone of ["formal", "friendly", "enthusiastic"] as const) {
      for (const length of ["short", "standard"] as const) {
        const mock = coverLetterAiSchema.parse(
          mockCoverLetter({ resume: SAMPLE_RESUME, jd: SAMPLE_JOBS[1]!.jd, company: "Acme", role: "Full Stack Developer", tone, length }),
        );
        expect(mock.letter.paragraphs).toHaveLength(length === "short" ? 3 : 4);
        expect(mock.letter.signature).toBe("Aarav Mehta");
        expect(mock.highlights.length).toBeGreaterThan(0);
        expect(reviewCoverLetter(mock.letter, SAMPLE_RESUME, "Acme Full Stack Developer")).toEqual([]);
      }
    }
  });
});

describe("LinkedIn skill filter", () => {
  const input = { headline: "Developer", about: "I build web apps with React and Node.js, and review code daily.", skills: ["React"] };

  it("keeps only skills evidenced in the input and not already listed", () => {
    expect(filterEvidencedSkills(["Node.js", "React", "Kubernetes", "node.js", "Code review"], input)).toEqual(["Node.js"]);
  });

  it("mock output respects LinkedIn's length limits", () => {
    const long = { ...input, about: "React ".repeat(430).trim(), headline: "x".repeat(220), targetRole: "Senior Frontend Engineer" };
    const out = linkedinAiSchema.parse(mockLinkedin(long));
    expect(out.headlines).toHaveLength(3);
    out.headlines.forEach((h) => expect(h.length).toBeLessThanOrEqual(220));
    expect(out.about.length).toBeLessThanOrEqual(2600);
  });
});
