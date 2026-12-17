import type { ReactNode } from "react";
import { Briefcase, CalendarClock, ExternalLink, Lock, MapPin, Pencil, Plus, Timer, Wallet } from "lucide-react";
import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { cn } from "../../lib/cn";
import {
  JOB_SEARCH_STATUS_OPTIONS,
  JOB_TYPE_OPTIONS,
  LANGUAGE_PROFICIENCY_OPTIONS,
  SKILL_LEVEL_OPTIONS,
  WORK_MODE_OPTIONS,
  formatExperience,
  formatMonth,
  formatSalary,
  labelOf,
} from "../../lib/profile";
import type { Completeness, Entry, Profile, StepId } from "../../types/profile";
import { CompletenessRing } from "./CompletenessRing";

type EditFn = (step: StepId) => void;

/* ─── Building blocks ──────────────────────────────────────────────────────── */

export function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick} aria-label={`Edit ${label}`} leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden />} className="print:hidden">
      Edit
    </Button>
  );
}

/** A titled profile section with an Edit button and an empty state that invites adding. */
export function SectionCard({
  title,
  step,
  onEdit,
  empty,
  emptyText,
  children,
  icon,
  testId,
}: {
  title: string;
  step: StepId;
  onEdit: EditFn;
  empty: boolean;
  emptyText: string;
  children?: ReactNode;
  icon?: ReactNode;
  testId?: string;
}) {
  const headingId = `section-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <Card className={cn("p-5 sm:p-6 print:break-inside-avoid print:border-0 print:p-0 print:shadow-none", empty && "print:hidden")} data-testid={testId}>
      <section aria-labelledby={headingId}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={headingId} className="flex items-center gap-2 text-base font-semibold tracking-tight text-fg">
            {icon && <span className="text-fg-muted print:hidden">{icon}</span>}
            {title}
          </h2>
          <EditButton label={title} onClick={() => onEdit(step)} />
        </div>
        {empty ? (
          <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-fg-muted">{emptyText}</p>
            <Button variant="secondary" size="sm" onClick={() => onEdit(step)} leftIcon={<Plus className="h-4 w-4" aria-hidden />} className="print:hidden">
              Add
            </Button>
          </div>
        ) : (
          children
        )}
      </section>
    </Card>
  );
}

const dateRange = (start: string, end: string | null, current?: boolean) => {
  const from = formatMonth(start);
  const to = current ? "Present" : formatMonth(end);
  return [from, to].filter(Boolean).join(" – ");
};

function Timeline({ items }: { items: { key: string; title: string; subtitle: string; meta: string; body?: ReactNode }[] }) {
  return (
    <ol className="space-y-5">
      {items.map((it) => (
        <li key={it.key} className="relative border-l-2 border-border pl-4 print:break-inside-avoid">
          <p className="font-medium text-fg">{it.title}</p>
          {it.subtitle && <p className="text-sm text-fg-muted">{it.subtitle}</p>}
          {it.meta && <p className="mt-0.5 text-xs text-fg-subtle">{it.meta}</p>}
          {it.body}
        </li>
      ))}
    </ol>
  );
}

const entryItems = (list: Entry[], prefix: string) =>
  list.map((e, i) => ({
    key: `${prefix}-${i}`,
    title: e.title || "Untitled role",
    subtitle: [e.company, e.location].filter(Boolean).join(" · "),
    meta: dateRange(e.startDate, e.endDate, e.current),
    body: e.bullets.length ? (
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-fg">
        {e.bullets.map((b, j) => (
          <li key={j}>{b}</li>
        ))}
      </ul>
    ) : undefined,
  }));

function Chips({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((s) => (
        <li key={s}>
          <Badge>{s}</Badge>
        </li>
      ))}
    </ul>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-2.5 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-sm text-fg-muted">{label}</dt>
      <dd className="text-sm text-fg">{children}</dd>
    </div>
  );
}

/* ─── Header ───────────────────────────────────────────────────────────────── */

/**
 * Photo, name, headline and key facts. Current CTC and notice period appear only when set,
 * marked as private; CTC is left out of the printout unless `printSalary` is on.
 */
export function ProfileHeaderCard({
  profile,
  completeness,
  onEdit,
  printSalary,
}: {
  profile: Profile;
  completeness: Completeness;
  onEdit: EditFn;
  printSalary: boolean;
}) {
  const p = profile.personal;
  const pro = profile.professional;
  const currency = profile.preferences.salaryCurrency;
  const headline = [pro.currentTitle, pro.currentCompany].filter(Boolean).join(" at ");
  const experience = formatExperience(pro.totalExperienceYears);
  const status = labelOf(JOB_SEARCH_STATUS_OPTIONS, profile.preferences.jobSearchStatus);
  const hasCtc = pro.currentSalary != null;
  const hasNotice = !!pro.noticePeriod;
  const initials = p.fullName.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";

  return (
    <Card className="p-5 sm:p-6 print:border-0 print:p-0 print:shadow-none" data-testid="profile-header">
      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-start">
          {p.photo ? (
            <img src={p.photo} alt={`${p.fullName || "Your"} profile photo`} className="h-24 w-24 shrink-0 rounded-full border border-border object-cover" />
          ) : (
            <span aria-hidden className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-surface-2 text-2xl font-semibold text-fg-muted print:hidden">
              {initials}
            </span>
          )}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold tracking-tight text-fg">{p.fullName || "Your name"}</h2>
              {status && <Badge tone={profile.preferences.jobSearchStatus === "not_looking" ? "neutral" : "success"}>{status}</Badge>}
            </div>
            {headline ? (
              <p className="flex items-center gap-1.5 text-fg-muted">
                <Briefcase className="h-4 w-4 shrink-0" aria-hidden /> {headline}
              </p>
            ) : (
              <p className="text-sm text-fg-muted print:hidden">Add your current title so recruiters know what you do.</p>
            )}
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-muted">
              {p.city && (
                <li className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" aria-hidden /> {p.city}
                </li>
              )}
              {experience && (
                <li className="flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden /> {experience} experience
                </li>
              )}
              {p.email && <li>{p.email}</li>}
              {p.phone && <li>{p.phone}</li>}
            </ul>

            {(hasCtc || hasNotice) && (
              <div className="mt-3 rounded-lg border border-border bg-surface-2/60 p-3" data-testid="private-details">
                <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  {hasCtc && (
                    <div className={cn("flex items-center gap-1.5", !printSalary && "print:hidden")} data-testid="current-ctc">
                      <Wallet className="h-3.5 w-3.5 text-fg-muted" aria-hidden />
                      <dt className="text-fg-muted">Current CTC</dt>
                      <dd className="font-medium text-fg">{formatSalary(pro.currentSalary!, currency, profile.preferences.salaryPeriod)}</dd>
                    </div>
                  )}
                  {hasNotice && (
                    <div className="flex items-center gap-1.5" data-testid="notice-period">
                      <Timer className="h-3.5 w-3.5 text-fg-muted" aria-hidden />
                      <dt className="text-fg-muted">Notice period</dt>
                      <dd className="font-medium text-fg">{pro.noticePeriod}</dd>
                    </div>
                  )}
                </dl>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-fg-muted print:hidden">
                  <Lock className="h-3 w-3" aria-hidden /> Only you can see this
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-1 pt-1 print:hidden">
              <EditButton label="personal details" onClick={() => onEdit("personal")} />
              <EditButton label="professional details" onClick={() => onEdit("professional")} />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 md:flex-col md:text-center print:hidden">
          <CompletenessRing score={completeness.score} size={104} strokeWidth={9} />
          <p className="text-sm text-fg-muted md:max-w-[8rem]">
            {completeness.missing.length ? "Profile strength" : "Profile complete"}
          </p>
        </div>
      </div>
    </Card>
  );
}

/* ─── Sections ─────────────────────────────────────────────────────────────── */

const LINKS = [
  ["linkedinUrl", "LinkedIn"],
  ["githubUrl", "GitHub"],
  ["portfolioUrl", "Portfolio"],
  ["dribbbleUrl", "Dribbble"],
  ["behanceUrl", "Behance"],
  ["otherUrl", "Other"],
] as const;

export function SocialLinksCard({ profile, onEdit }: { profile: Profile; onEdit: EditFn }) {
  const links = LINKS.map(([key, label]) => ({ label, url: profile.personal[key] ?? "" })).filter((l) => l.url);
  return (
    <SectionCard title="Links" step="personal" onEdit={onEdit} empty={!links.length} emptyText="Add LinkedIn, GitHub, a portfolio or other profiles." testId="links-card">
      <ul className="grid gap-2 sm:grid-cols-2">
        {links.map((l) => (
          <li key={l.label}>
            <a
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm transition-colors hover:border-border-strong hover:bg-surface-2"
            >
              <span className="min-w-0">
                <span className="block font-medium text-fg">{l.label}</span>
                <span className="block truncate text-xs text-fg-muted">{l.url.replace(/^https:\/\/(www\.)?/, "")}</span>
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-fg-muted group-hover:text-fg print:hidden" aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

export function JobPreferencesCard({ profile, onEdit, printSalary }: { profile: Profile; onEdit: EditFn; printSalary: boolean }) {
  const pr = profile.preferences;
  const status = JOB_SEARCH_STATUS_OPTIONS.find((o) => o.value === pr.jobSearchStatus);
  const openTo = [...pr.jobTypes.map((v) => labelOf(JOB_TYPE_OPTIONS, v)), ...pr.workModes.map((v) => labelOf(WORK_MODE_OPTIONS, v))];
  const salary =
    pr.salaryMin != null || pr.salaryMax != null
      ? [pr.salaryMin, pr.salaryMax]
          .filter((n): n is number => n != null)
          .map((n) => formatSalary(n, pr.salaryCurrency, pr.salaryPeriod).replace(/ \/ (year|month)$/, ""))
          .join(" – ") + ` / ${pr.salaryPeriod === "monthly" ? "month" : "year"}`
      : "";
  const empty =
    !status && !openTo.length && !pr.targetRoles.length && !profile.personal.preferredLocations.length && !pr.preferredIndustries.length && !salary;

  return (
    <SectionCard title="Job preferences" step="preferences" onEdit={onEdit} empty={empty} emptyText="Tell us what you're looking for to get better job matches." testId="preferences-card">
      <dl className="divide-y divide-border">
        {status && (
          <Row label="Status">
            <Badge tone={status.value === "not_looking" ? "neutral" : "success"}>{status.label}</Badge>
          </Row>
        )}
        {pr.targetRoles.length > 0 && (
          <Row label="Target roles">
            <Chips items={pr.targetRoles} />
          </Row>
        )}
        {openTo.length > 0 && (
          <Row label="Open to">
            <Chips items={openTo} />
          </Row>
        )}
        <Row label="Willing to relocate">{pr.willingToRelocate ? "Yes" : "No"}</Row>
        {profile.personal.preferredLocations.length > 0 && (
          <Row label="Preferred locations">
            <Chips items={profile.personal.preferredLocations} />
          </Row>
        )}
        {pr.preferredIndustries.length > 0 && (
          <Row label="Industries">
            <Chips items={pr.preferredIndustries} />
          </Row>
        )}
        {pr.preferredCompanies.length > 0 && (
          <Row label="Dream companies">
            <Chips items={pr.preferredCompanies} />
          </Row>
        )}
        {salary && (
          <div className={cn(!printSalary && "print:hidden")} data-testid="expected-ctc">
            <Row label="Expected CTC">
              {salary}
              <span className="ml-2 inline-flex items-center gap-1 text-xs text-fg-muted print:hidden">
                <Lock className="h-3 w-3" aria-hidden /> Only you can see this
              </span>
            </Row>
          </div>
        )}
      </dl>
    </SectionCard>
  );
}

export function SkillsCard({ profile, onEdit }: { profile: Profile; onEdit: EditFn }) {
  const languages = profile.languages ?? [];
  return (
    <SectionCard title="Skills & languages" step="skills" onEdit={onEdit} empty={!profile.skills.length && !languages.length} emptyText="Add the skills and languages you'd want an employer to know about.">
      <div className="space-y-4">
        {profile.skills.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Skills">
            {profile.skills.map((s) => (
              <li key={s.name}>
                <Badge tone="accent">
                  {s.name}
                  {s.level && <span className="font-normal opacity-80">· {labelOf(SKILL_LEVEL_OPTIONS, s.level)}</span>}
                </Badge>
              </li>
            ))}
          </ul>
        )}
        {languages.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-medium text-fg">Languages</h3>
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {languages.map((l) => (
                <li key={l.name}>
                  <span className="text-fg">{l.name}</span>
                  {l.proficiency && <span className="text-fg-muted"> · {labelOf(LANGUAGE_PROFICIENCY_OPTIONS, l.proficiency)}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </SectionCard>
  );
}

export function ExperienceCard({ profile, onEdit }: { profile: Profile; onEdit: EditFn }) {
  const { experience, internships } = profile;
  return (
    <SectionCard title="Experience" step="experience" onEdit={onEdit} empty={!experience.length && !internships.length} emptyText="Add your jobs and internships, or import them from your resume.">
      <div className="space-y-6">
        {experience.length > 0 && <Timeline items={entryItems(experience, "exp")} />}
        {internships.length > 0 && (
          <div>
            <h3 className="mb-3 text-sm font-medium text-fg">Internships</h3>
            <Timeline items={entryItems(internships, "int")} />
          </div>
        )}
      </div>
    </SectionCard>
  );
}

export function EducationCard({ profile, onEdit }: { profile: Profile; onEdit: EditFn }) {
  return (
    <SectionCard title="Education" step="education" onEdit={onEdit} empty={!profile.education.length} emptyText="Add your degrees or diplomas.">
      <Timeline
        items={profile.education.map((e, i) => ({
          key: `edu-${i}`,
          title: e.qualification || e.institution,
          subtitle: e.qualification ? e.institution : "",
          meta: [e.graduationYear ? `Graduated ${e.graduationYear}` : "", e.grade].filter(Boolean).join(" · "),
        }))}
      />
    </SectionCard>
  );
}

export function CertificationsCard({ profile, onEdit }: { profile: Profile; onEdit: EditFn }) {
  return (
    <SectionCard title="Certifications" step="education" onEdit={onEdit} empty={!profile.certifications.length} emptyText="Add courses or certifications you've completed.">
      <ul className="divide-y divide-border">
        {profile.certifications.map((c, i) => (
          <li key={i} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-fg">{c.name}</p>
              <p className="text-xs text-fg-muted">{[c.issuer, c.year].filter(Boolean).join(" · ")}</p>
            </div>
            {c.url && (
              <a href={c.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-accent-text underline-offset-4 hover:underline">
                View credential <ExternalLink className="h-3.5 w-3.5 print:hidden" aria-hidden />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

export function ProjectsCard({ profile, onEdit }: { profile: Profile; onEdit: EditFn }) {
  return (
    <SectionCard title="Projects" step="experience" onEdit={onEdit} empty={!profile.projects.length} emptyText="Show what you've built.">
      <ul className="grid gap-3 sm:grid-cols-2">
        {profile.projects.map((p, i) => (
          <li key={i} className="rounded-lg border border-border p-3 print:break-inside-avoid">
            <p className="font-medium text-fg">
              {p.url ? (
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                  {p.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                p.name
              )}
            </p>
            {p.description && <p className="mt-1 text-sm text-fg-muted">{p.description}</p>}
            {p.tech.length > 0 && <p className="mt-2 text-xs text-fg-subtle">{p.tech.join(" · ")}</p>}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

export function PositionsCard({ profile, onEdit }: { profile: Profile; onEdit: EditFn }) {
  const positions = profile.positions ?? [];
  return (
    <SectionCard title="Positions of responsibility" step="experience" onEdit={onEdit} empty={!positions.length} emptyText="Club, society, volunteering or student leadership roles.">
      <Timeline
        items={positions.map((p, i) => ({
          key: `pos-${i}`,
          title: p.title,
          subtitle: p.organisation,
          meta: dateRange(p.startDate, p.endDate, !p.endDate && !!p.startDate),
          body: p.description ? <p className="mt-1.5 text-sm text-fg">{p.description}</p> : undefined,
        }))}
      />
    </SectionCard>
  );
}

export function AwardsCard({ profile, onEdit }: { profile: Profile; onEdit: EditFn }) {
  const awards = profile.awards ?? [];
  return (
    <SectionCard title="Awards & achievements" step="experience" onEdit={onEdit} empty={!awards.length && !profile.achievements.length} emptyText="Add awards, honours, scholarships or other achievements.">
      <div className="space-y-4">
        {awards.length > 0 && (
          <ul className="divide-y divide-border">
            {awards.map((a, i) => (
              <li key={i} className="py-2.5">
                <p className="text-sm font-medium text-fg">{a.title}</p>
                <p className="text-xs text-fg-muted">{[a.issuer, a.year].filter(Boolean).join(" · ")}</p>
                {a.description && <p className="mt-1 text-sm text-fg">{a.description}</p>}
              </li>
            ))}
          </ul>
        )}
        {profile.achievements.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-medium text-fg">Achievements</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm text-fg">
              {profile.achievements.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </SectionCard>
  );
}
