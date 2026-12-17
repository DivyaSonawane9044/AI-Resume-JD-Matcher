import type { Profile } from "../../types/profile";

/**
 * A starter teleprompter script from the profile, shown before the first AI feedback.
 * Uses only facts in the profile (never salary); missing facts are left out.
 */
export function draftScriptFromProfile(p: Profile | undefined): string {
  if (!p) return "";
  const name = p.personal.fullName.trim();
  const title = p.professional.currentTitle.trim() || p.preferences.targetRoles[0]?.trim() || "";
  const years = p.professional.totalExperienceYears;
  const company = p.experience.find((e) => e.current)?.company.trim() || p.professional.currentCompany.trim();
  const skills = p.skills.map((s) => s.name.trim()).filter(Boolean).slice(0, 4);
  const project = p.projects.find((x) => x.name.trim())?.name.trim();
  const targets = p.preferences.targetRoles.map((r) => r.trim()).filter(Boolean).slice(0, 2);
  const list = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

  return [
    `Hi, ${name ? `I'm ${name}` : "thanks for watching"}${title ? `, ${/^[aeiou]/i.test(title) ? "an" : "a"} ${title}` : ""}.`,
    years ? `I have ${years} ${years === 1 ? "year" : "years"} of experience${company ? `, most recently at ${company}` : ""}.` : company ? `I currently work at ${company}.` : "",
    skills.length ? `My core skills are ${list(skills)}.` : "",
    project ? `One project I'm proud of is ${project}.` : "",
    targets.length ? `I'm looking for ${list(targets)} roles where I can keep learning and add value from day one.` : "",
    "Thank you for watching. I'd love to talk about how I can help your team.",
  ]
    .filter(Boolean)
    .join(" ");
}
