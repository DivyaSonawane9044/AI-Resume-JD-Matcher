import { Check, CircleSlash, Plus, Target } from "lucide-react";
import { Card, CardDescription, CardTitle } from "../../ui/Card";
import type { TailorPreview, TailorTerm } from "../../../types/resume";
import { cn } from "../../../lib/cn";

const TYPE_LABELS: Record<string, string> = { experience: "Experience", internships: "Internship", projects: "Project", volunteer: "Volunteering" };

function Chip({ term, tone }: { term: TailorTerm; tone: "matched" | "add" | "missing" }) {
  return (
    <li
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        tone === "matched" && "border-transparent bg-success-soft text-success",
        tone === "add" && "border-transparent bg-accent-soft text-accent-text",
        tone === "missing" && "border-dashed border-border-strong bg-surface text-fg-muted",
      )}
    >
      {tone === "matched" ? <Check className="h-3.5 w-3.5" aria-hidden /> : tone === "add" ? <Plus className="h-3.5 w-3.5" aria-hidden /> : <CircleSlash className="h-3.5 w-3.5" aria-hidden />}
      {term.term}
      {term.importance === "preferred" && <span className="font-normal opacity-75">· nice to have</span>}
    </li>
  );
}

function Group({ title, hint, terms, tone, empty, testId }: { title: string; hint: string; terms: TailorTerm[]; tone: "matched" | "add" | "missing"; empty: string; testId: string }) {
  return (
    <section aria-label={title} data-testid={testId}>
      <h3 className="text-sm font-semibold text-fg">
        {title} <span className="font-normal text-fg-subtle">({terms.length})</span>
      </h3>
      <p className="mt-0.5 text-xs text-fg-muted">{hint}</p>
      {terms.length ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {terms.map((t) => (
            <Chip key={t.term} term={t} tone={tone} />
          ))}
        </ul>
      ) : (
        <p className="mt-2.5 text-xs italic text-fg-subtle">{empty}</p>
      )}
    </section>
  );
}

/** Step 2: what the job asks for against what you have, and which of your items fit it best. */
export function SkillMatch({ preview }: { preview: TailorPreview }) {
  const { matched, addedFromProfile, missing } = preview.skills;
  const total = matched.length + addedFromProfile.length + missing.length;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Card className="min-w-0">
        <CardTitle>Skills this job asks for</CardTitle>
        <CardDescription>
          {total ? `${matched.length + addedFromProfile.length} of ${total} are yours. Only skills you already have are ever added.` : "We couldn't find specific skills in this job description."}
        </CardDescription>
        <div className="mt-5 space-y-5">
          <Group title="Matched" hint="Already on this resume." terms={matched} tone="matched" empty="None yet." testId="skills-matched" />
          <Group title="Will add from your profile" hint="In your profile but not on this resume, so they're safe to add." terms={addedFromProfile} tone="add" empty="Nothing to add from your profile." testId="skills-add" />
          <Group
            title="Missing"
            hint="Not added: you'd need to learn or show this. They aren't in your resume or profile, so nothing will claim them."
            terms={missing}
            tone="missing"
            empty="No gaps. You cover everything we found."
            testId="skills-missing"
          />
        </div>
      </Card>
      <Card className="min-w-0">
        <CardTitle className="flex items-center gap-2">
          <Target className="h-4 w-4 text-brand" aria-hidden /> Most relevant to this job
        </CardTitle>
        <CardDescription>Your experience and projects, ranked by how much of the job they cover.</CardDescription>
        {preview.relevantItems.length ? (
          <ol className="mt-4 space-y-3">
            {preview.relevantItems.map((r, i) => (
              <li key={`${r.sectionId}-${r.itemIndex}`} className="flex gap-3">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-semibold text-fg-muted">{i + 1}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-fg">{r.title}</p>
                  <p className="text-xs text-fg-subtle">
                    {TYPE_LABELS[r.sectionType] ?? r.sectionType} · {r.matchedTerms.join(", ")}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 text-sm text-fg-muted">None of your entries mention this job's skills yet. The suggestions below focus on your summary and skills.</p>
        )}
      </Card>
    </div>
  );
}
