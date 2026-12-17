import { useId, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Building2, ChevronDown, ExternalLink, Info, PackageOpen, Search } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { Divya } from "../../components/divya/Divya";
import { CompanyLogo } from "../../components/jobs/CompanyLogo";
import { useCompanies } from "../../hooks/career/useCareerInsights";
import { timeAgo } from "../../lib/jobsFormat";
import { errorMessage } from "../../lib/errors";
import { cn } from "../../lib/cn";
import { staggerContainer, fadeUp } from "../../lib/motion";
import type { CompaniesResponse, CompanyGroup } from "../../types/career/kit";

const SOURCE_NAME: Record<string, string> = { greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby" };

function basisText(data: CompaniesResponse, q: string): string {
  if (data.basis === "query") return `Openings matching “${q}” are counted and listed first.`;
  if (data.basis === "profile") {
    const parts = [
      data.terms.titlePhrases.length ? `your target roles (${data.terms.titlePhrases.slice(0, 3).join(", ")})` : "",
      data.terms.skills.length ? `your skills (${data.terms.skills.slice(0, 4).join(", ")}${data.terms.skills.length > 4 ? "…" : ""})` : "",
    ].filter(Boolean);
    return `Matching openings are the ones that fit ${parts.join(" or ")}.`;
  }
  return "Search for a role or skill, or add target roles to your profile, to see which openings match you.";
}

export default function Companies() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [draft, setDraft] = useState(q);
  const [onlyMatching, setOnlyMatching] = useState(false);
  const { data, isPending, isFetching, isError, error, refetch } = useCompanies(q);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next = new URLSearchParams();
    if (draft.trim()) next.set("q", draft.trim());
    setParams(next, { replace: true });
  }

  const list = data ? (onlyMatching && data.basis !== "none" ? data.companies.filter((c) => c.matchingOpenings > 0) : data.companies) : [];

  return (
    <Container>
      <PageHeader
        title="Companies hiring"
        description="Direct from company careers pages. These openings come from each company's own job board, so you apply on the company's site rather than through a job portal."
      />

      <Card className="space-y-4">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-end" role="search">
          <Input
            label="Role or skill"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={100}
            placeholder="e.g. React, Data Analyst"
            hint="Leave empty to match against your profile."
            className="min-w-0 flex-1"
          />
          <Button type="submit" loading={isFetching} leftIcon={<Search className="h-4 w-4" aria-hidden />} className="sm:mb-[26px]">
            Find companies
          </Button>
        </form>
        <p className="flex gap-2 rounded-lg bg-surface-2 px-3 py-2.5 text-sm text-fg-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            Listings are read from the companies' public careers boards (via Greenhouse, Lever and Ashby). Applying there sends your application straight to the
            company. Check the posting on their site before you apply, as roles can close at any time.
          </span>
        </p>
      </Card>

      <section aria-labelledby="companies-results" aria-busy={isFetching || undefined} className="mt-8 min-w-0">
        <h2 id="companies-results" className="sr-only">
          Companies
        </h2>
        {isPending ? (
          <div className="grid gap-4 md:grid-cols-2" aria-hidden>
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-36 w-full" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState
            title="Couldn't load companies"
            description={errorMessage(error) ?? undefined}
            action={
              <Button variant="secondary" onClick={() => void refetch()}>
                Try again
              </Button>
            }
          />
        ) : !data.companies.length ? (
          <EmptyState
            illustration={<Divya mood="encouraging" size={104} />}
            title="No company boards loaded yet"
            description="Company openings appear here after the job sources have been refreshed. Meanwhile, you can browse every job on the Jobs page."
            action={
              <Link to="/jobs" className="text-sm font-medium text-accent-text underline-offset-4 hover:underline">
                Explore jobs
              </Link>
            }
          />
        ) : (
          <>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-fg-muted" aria-live="polite">
                {data.totalOpenings} openings at {data.totalCompanies} companies. {basisText(data, q)}
              </p>
              {data.basis !== "none" && (
                <label className="inline-flex shrink-0 items-center gap-2 text-sm text-fg">
                  <input type="checkbox" checked={onlyMatching} onChange={(e) => setOnlyMatching(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
                  Only companies with matches
                </label>
              )}
            </div>
            {list.length ? (
              <motion.ul variants={staggerContainer(0.04)} initial="initial" animate="animate" className="grid gap-4 md:grid-cols-2">
                {list.map((c) => (
                  <CompanyCard key={c.company} company={c} showMatches={data.basis !== "none"} />
                ))}
              </motion.ul>
            ) : (
              <EmptyState
                illustration={<Divya mood="encouraging" size={96} />}
                title="No matching openings"
                description="None of the company boards have an opening that matches right now. Try a broader search."
              />
            )}
          </>
        )}
      </section>
    </Container>
  );
}

function CompanyCard({ company: c, showMatches }: { company: CompanyGroup; showMatches: boolean }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const panelId = useId();
  const latest = timeAgo(c.latestPostedAt);
  const shown = showMatches && c.matchingOpenings > 0 ? c.jobs.filter((j) => j.matches) : c.jobs.slice(0, 8);

  return (
    <motion.li variants={fadeUp} className="min-w-0">
      <Card className="flex h-full flex-col p-5">
        <div className="flex items-start gap-3">
          <CompanyLogo name={c.company} logoUrl={c.logoUrl} size={44} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-semibold text-fg">{c.company}</h3>
            <p className="mt-0.5 text-xs text-fg-muted">
              Careers board via {SOURCE_NAME[c.source] ?? c.source}
              {latest ? ` · newest ${latest}` : ""}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge tone="neutral">
            <Building2 className="h-3.5 w-3.5" aria-hidden />
            {c.openings} {c.openings === 1 ? "opening" : "openings"}
          </Badge>
          {showMatches && (
            <Badge tone={c.matchingOpenings ? "success" : "neutral"}>
              {c.matchingOpenings} {c.matchingOpenings === 1 ? "match" : "matches"} for you
            </Badge>
          )}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls={panelId}
            leftIcon={<ChevronDown className={cn("h-4 w-4 transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />}
          >
            {open ? "Hide openings" : showMatches && c.matchingOpenings ? "Show matching openings" : "Show openings"}
            <span className="sr-only"> at {c.company}</span>
          </Button>
          {c.careersUrl && (
            <a
              href={c.careersUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-accent-text underline-offset-4 hover:underline"
            >
              Careers page
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              <span className="sr-only"> for {c.company} (opens in a new tab)</span>
            </a>
          )}
        </div>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              id={panelId}
              initial={reduce ? false : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <ul className="mt-4 divide-y divide-border border-t border-border">
                {shown.map((j) => (
                  <li key={j.id} className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <div className="min-w-0">
                      <Link to={`/jobs/${j.id}`} className="block break-words text-sm font-medium text-fg underline-offset-4 hover:underline">
                        {j.title}
                      </Link>
                      <p className="truncate text-xs text-fg-muted">{[j.location, timeAgo(j.postedAt)].filter(Boolean).join(" · ")}</p>
                    </div>
                    <a
                      href={j.applyUrl || j.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-accent-text underline-offset-4 hover:underline"
                    >
                      Apply on {c.company}'s site
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
              {c.openings > shown.length && (
                <p className="flex items-center gap-1.5 pt-2 text-xs text-fg-muted">
                  <PackageOpen className="h-3.5 w-3.5" aria-hidden />
                  {c.openings - shown.length} more on their careers page.
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </motion.li>
  );
}
