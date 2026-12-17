import { Link, useNavigate, useParams } from "react-router";
import { AlertTriangle, ArrowLeft, Bookmark, BookmarkCheck, Briefcase, Clock, ExternalLink, FileSearch, MapPin, PackageCheck, ShieldCheck, Target, Wallet } from "lucide-react";
import { Container } from "../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { buttonClasses } from "../components/ui/buttonStyles";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import { CompanyLogo } from "../components/jobs/CompanyLogo";
import { MatchBreakdown } from "../components/jobs/MatchBreakdown";
import { MatchRing } from "../components/jobs/MatchRing";
import { RiskFlagList } from "../components/jobs/RiskFlags";
import { SourceBadge } from "../components/jobs/SourceBadge";
import { FreshnessBadge } from "../components/career/FreshnessBadge";
import { ApplicationOutlook } from "../components/career/ApplicationOutlook";
import { useJob, useSaveJob, useSavedJobIds } from "../hooks/useJobs";
import { useToast } from "../hooks/useToast";
import { ApiError } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { EMPLOYMENT_LABEL, WORK_MODE_LABEL, formatExperience, formatSalary, timeAgo } from "../lib/jobsFormat";

/** The Analyze page accepts up to 12,000 characters of job description. */
const JD_MAX = 12_000;

export default function JobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, isPending, isError, error, refetch } = useJob(id);
  const savedIds = useSavedJobIds();
  const save = useSaveJob();
  const toast = useToast();

  if (isPending) {
    return (
      <Container>
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-64" />
        </div>
      </Container>
    );
  }

  if (isError || !data) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <Container>
        <EmptyState
          title={notFound ? "Job not found" : "Couldn't load this job"}
          description={notFound ? "It may have been removed by its source." : (errorMessage(error) ?? "Please try again.")}
          action={
            notFound ? (
              <Link to="/jobs" className={buttonClasses({ variant: "secondary" })}>
                Back to jobs
              </Link>
            ) : (
              <Button variant="secondary" onClick={() => refetch()}>
                Try again
              </Button>
            )
          }
        />
      </Container>
    );
  }

  const { job, moreFromCompany, profile } = data;
  const salary = formatSalary(job.salary);
  const experience = formatExperience(job.experienceMin, job.experienceMax);
  const employment = EMPLOYMENT_LABEL[job.employmentType];
  const saved = savedIds.data?.has(job.id) ?? false;

  function onSave() {
    save.mutate(job, {
      onSuccess: () => toast("Saved to your applications"),
      onError: (err) =>
        toast(
          err instanceof ApiError && err.status === 404 ? "Saving jobs isn't available yet. Please try again later." : (errorMessage(err) ?? "Couldn't save the job."),
          "error",
        ),
    });
  }

  function analyze() {
    const header = `${job.title} at ${job.company.name}${job.location ? ` (${job.location})` : ""}\nSource: ${job.originalUrl}\n\n`;
    navigate("/analyze", { state: { jobDescription: (header + job.description).slice(0, JD_MAX), jobTitle: job.title.slice(0, 120) } });
  }

  return (
    <Container>
      <Link to="/jobs" className="mb-6 inline-flex items-center gap-1.5 rounded text-sm font-medium text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All jobs
      </Link>

      {job.status !== "active" && (
        <div role="alert" className="mb-6 flex gap-2.5 rounded-lg bg-warning-soft px-4 py-3 text-sm text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            {job.status === "expired"
              ? "This job is no longer listed by its source. It has probably been filled or closed."
              : `This listing hasn't been confirmed by its source since ${new Date(job.lastVerifiedAt).toLocaleDateString()}. It may be closed; check the original before applying.`}
          </span>
        </div>
      )}

      <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <CompanyLogo name={job.company.name} logoUrl={job.company.logoUrl} size={64} />
        <div className="min-w-0 flex-1">
          <p className="text-fg-muted">
            {job.company.name}
            {job.company.domain && <span className="text-fg-subtle"> · {job.company.domain}</span>}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{job.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4" aria-hidden />
              {job.location || "Location not stated"}
            </span>
            {job.workMode !== "unknown" && <Badge tone="accent">{WORK_MODE_LABEL[job.workMode]}</Badge>}
            {employment && (
              <Badge>
                <Briefcase className="h-3 w-3" aria-hidden />
                {employment}
              </Badge>
            )}
            {experience && <Badge>{experience} experience</Badge>}
            {salary && (
              <Badge tone="success">
                <Wallet className="h-3 w-3" aria-hidden />
                {salary}
              </Badge>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-subtle">
            <SourceBadge job={job} />
            {job.postedAt && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" aria-hidden /> Posted {timeAgo(job.postedAt)}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3" aria-hidden /> Verified {timeAgo(job.lastVerifiedAt)}
            </span>
            {job.deadline && <span>Apply by {new Date(job.deadline).toLocaleDateString()}</span>}
            {job.freshness && <FreshnessBadge freshness={job.freshness} />}
          </div>
        </div>
        <div className="hidden sm:block">
          <MatchRing match={job.match} size={72} />
        </div>
      </header>

      <div className="mt-6 flex flex-wrap gap-3">
        <a href={job.applyUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses({ size: "lg" })}>
          Apply on {job.sourceName}
          <ExternalLink className="h-4 w-4" aria-hidden />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        <Button
          variant="secondary"
          size="lg"
          loading={save.isPending}
          disabled={saved}
          onClick={onSave}
          leftIcon={saved ? <BookmarkCheck className="h-4 w-4" aria-hidden /> : <Bookmark className="h-4 w-4" aria-hidden />}
        >
          {saved ? "Saved" : "Save"}
        </Button>
        <Button variant="ghost" size="lg" onClick={analyze} leftIcon={<FileSearch className="h-4 w-4" aria-hidden />}>
          Analyze my resume against this job
        </Button>
        <Link to={`/kit?jobId=${job.id}`} className={buttonClasses({ variant: "ghost", size: "lg" })}>
          <PackageCheck className="h-4 w-4" aria-hidden /> Prepare application
        </Link>
        <Link to={`/resumes/tailor?jobId=${job.id}`} className={buttonClasses({ variant: "ghost", size: "lg" })}>
          <Target className="h-4 w-4" aria-hidden /> Optimize my resume for this job
        </Link>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="min-w-0">
          <CardTitle>About the role</CardTitle>
          <CardDescription>
            From the original listing on{" "}
            <a href={job.attribution.url} target="_blank" rel="noopener noreferrer" className="font-medium text-accent-text underline-offset-4 hover:underline">
              {job.attribution.name}
            </a>
            {job.source === "adzuna" ? ". Adzuna shares a short summary; read the full description there." : "."}
          </CardDescription>
          <div className="mt-5 whitespace-pre-line break-words text-sm leading-relaxed text-fg">{job.description || "The source didn't include a description."}</div>
        </Card>

        <div className="space-y-6">
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle>Your match</CardTitle>
                <CardDescription>
                  {!profile.hasData
                    ? "Complete your profile or analyse your resume to get a score for this job."
                    : profile.source === "profile"
                      ? "Based on your profile (skills, experience, locations and pay you set)."
                      : `Based on your latest resume analysis${profile.targetRoles[0] ? ` (${profile.targetRoles[0]})` : ""}. Complete your profile to include experience, location and salary.`}
                </CardDescription>
              </div>
              <span className="text-2xl font-semibold tabular-nums text-fg" aria-label={job.match.overall === null ? "No score" : `Overall match ${job.match.overall}%`}>
                {job.match.overall === null ? "–" : `${job.match.overall}%`}
              </span>
            </div>
            <MatchBreakdown match={job.match} className="mt-5" />
            {profile.source !== "profile" && (
              <Link to="/profile" className={buttonClasses({ size: "sm", className: "mt-5" })}>
                Complete my profile
              </Link>
            )}
          </Card>

          {job.outlook && (
            <Card>
              <ApplicationOutlook outlook={job.outlook} />
            </Card>
          )}

          {job.riskFlags.length > 0 && (
            <Card>
              <CardTitle>Things to check</CardTitle>
              <CardDescription>Automatic warnings, with what triggered them. Use your judgement.</CardDescription>
              <div className="mt-4">
                <RiskFlagList flags={job.riskFlags} />
              </div>
            </Card>
          )}

          {moreFromCompany.length > 0 && (
            <Card>
              <CardTitle>More at {job.company.name}</CardTitle>
              <ul className="mt-3 divide-y divide-border">
                {moreFromCompany.map((o) => (
                  <li key={o.id} className="py-2.5">
                    <Link to={`/jobs/${o.id}`} className="block rounded text-sm font-medium text-fg hover:text-accent-text">
                      {o.title}
                    </Link>
                    <p className="text-xs text-fg-muted">
                      {[o.location, o.workMode !== "unknown" ? WORK_MODE_LABEL[o.workMode] : null, timeAgo(o.postedAt)].filter(Boolean).join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </Container>
  );
}
