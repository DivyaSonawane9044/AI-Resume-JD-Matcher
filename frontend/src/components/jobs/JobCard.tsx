import { Link } from "react-router";
import { Bookmark, BookmarkCheck, Briefcase, Clock, MapPin, ShieldCheck, Wallet } from "lucide-react";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";
import { EMPLOYMENT_LABEL, WORK_MODE_LABEL, formatExperience, formatSalary, timeAgo } from "../../lib/jobsFormat";
import type { Job } from "../../types/jobs";
import { CompanyLogo } from "./CompanyLogo";
import { MatchRing } from "./MatchRing";
import { RiskBadge } from "./RiskFlags";
import { SourceBadge } from "./SourceBadge";
import { FreshnessBadge } from "../career/FreshnessBadge";

type Props = { job: Job; saved: boolean; saving: boolean; onSave: (job: Job) => void };

/** One listing. Salary and experience appear only when the listing states them. */
export function JobCard({ job, saved, saving, onSave }: Props) {
  const salary = formatSalary(job.salary);
  const experience = formatExperience(job.experienceMin, job.experienceMax);
  const posted = timeAgo(job.postedAt);
  const verified = timeAgo(job.lastVerifiedAt);
  const employment = EMPLOYMENT_LABEL[job.employmentType];

  return (
    <article className="group relative rounded-card border border-border bg-surface p-5 shadow-card transition-[border-color,box-shadow] duration-150 hover:border-border-strong">
      <div className="flex gap-4">
        <CompanyLogo name={job.company.name} logoUrl={job.company.logoUrl} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-fg-muted">{job.company.name}</p>
          <h3 className="mt-0.5 text-base font-semibold leading-snug tracking-tight text-fg">
            <Link to={`/jobs/${job.id}`} className="rounded outline-offset-2 hover:text-accent-text">
              {job.title}
            </Link>
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-fg-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="truncate">{job.location || "Location not stated"}</span>
          </p>
        </div>
        <div className="shrink-0">
          <MatchRing match={job.match} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {job.workMode !== "unknown" && <Badge tone="accent">{WORK_MODE_LABEL[job.workMode]}</Badge>}
        {employment && (
          <Badge>
            <Briefcase className="h-3 w-3" aria-hidden />
            {employment}
          </Badge>
        )}
        {experience && <Badge>{experience}</Badge>}
        {salary && (
          <Badge tone="success">
            <Wallet className="h-3 w-3" aria-hidden />
            {salary}
          </Badge>
        )}
        <RiskBadge flags={job.riskFlags} />
        {job.freshness && <FreshnessBadge freshness={job.freshness} />}
      </div>

      {job.skills.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Skills mentioned">
          {job.skills.slice(0, 8).map((s) => (
            <li
              key={s}
              className={
                job.match.skills.matched.includes(s)
                  ? "rounded-md bg-success-soft px-2 py-0.5 text-xs font-medium text-success"
                  : "rounded-md bg-surface-2 px-2 py-0.5 text-xs text-fg-muted"
              }
            >
              {s}
            </li>
          ))}
          {job.skills.length > 8 && <li className="px-1 py-0.5 text-xs text-fg-subtle">+{job.skills.length - 8} more</li>}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-subtle">
          <SourceBadge job={job} />
          {posted && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden /> Posted {posted}
            </span>
          )}
          {verified && (
            <span className="inline-flex items-center gap-1" title={new Date(job.lastVerifiedAt).toLocaleString()}>
              <ShieldCheck className="h-3 w-3" aria-hidden /> Verified {verified}
            </span>
          )}
        </div>
        <Button
          variant={saved ? "secondary" : "ghost"}
          size="sm"
          loading={saving}
          disabled={saved}
          onClick={() => onSave(job)}
          leftIcon={saved ? <BookmarkCheck className="h-4 w-4" aria-hidden /> : <Bookmark className="h-4 w-4" aria-hidden />}
          aria-label={saved ? `Saved ${job.title}` : `Save ${job.title} at ${job.company.name}`}
        >
          {saved ? "Saved" : "Save"}
        </Button>
      </div>
    </article>
  );
}

export function JobCardSkeletonList({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading jobs">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-card border border-border bg-surface p-5">
          <div className="flex gap-4">
            <Skeleton className="h-11 w-11 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-40" />
            </div>
            <Skeleton className="h-13 w-13 rounded-full" />
          </div>
          <div className="mt-4 flex gap-2">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
