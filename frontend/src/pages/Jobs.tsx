import { useCallback, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { RefreshCw, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { Container, PageHeader } from "../components/layout/PageHeader";
import { Button } from "../components/ui/Button";
import { buttonClasses } from "../components/ui/buttonStyles";
import { EmptyState } from "../components/ui/EmptyState";
import { fieldClasses } from "../components/ui/Input";
import { JobCard, JobCardSkeletonList } from "../components/jobs/JobCard";
import { JobFilters } from "../components/jobs/JobFilters";
import { FiltersDrawer } from "../components/jobs/FiltersDrawer";
import { SavedSearches } from "../components/jobs/SavedSearches";
import { Pagination } from "../components/jobs/Pagination";
import { useJobFacets, useJobs, useSaveJob, useSavedJobIds } from "../hooks/useJobs";
import { useToast } from "../hooks/useToast";
import { ApiError } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { SORT_OPTIONS, activeFilterChips, compactFilters, jobFiltersToParams, parseJobFilters, readPage } from "../lib/jobsFilters";
import { timeAgo } from "../lib/jobsFormat";
import { cn } from "../lib/cn";
import type { Job, JobFilters as Filters, JobSort } from "../types/jobs";

export default function Jobs() {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  // The URL is the source of truth for filters and page.
  const filters = useMemo(() => parseJobFilters(new URLSearchParams(query)), [query]);
  const page = readPage(params);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const jobs = useJobs(filters, page);
  const facets = useJobFacets();
  const savedIds = useSavedJobIds();
  const save = useSaveJob();
  const toast = useToast();
  const [savingId, setSavingId] = useState<string | null>(null);

  const setFilters = useCallback((next: Filters) => setParams(jobFiltersToParams(next, 1)), [setParams]);
  const setPage = (p: number) => {
    setParams(jobFiltersToParams(filters, p));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const chips = activeFilterChips(filters);
  const { sort: _sort, ...withoutSort } = filters;
  const hasFilters = Object.keys(compactFilters(withoutSort)).length > 0;
  const clearAll = () => setFilters(filters.sort ? { sort: filters.sort } : {});

  function onSave(job: Job) {
    setSavingId(job.id);
    save.mutate(job, {
      onSuccess: () => toast(`Saved “${job.title}” to your applications`),
      onError: (err) =>
        toast(
          err instanceof ApiError && err.status === 404 ? "Saving jobs isn't available yet. Please try again later." : (errorMessage(err) ?? "Couldn't save the job."),
          "error",
        ),
      onSettled: () => setSavingId(null),
    });
  }

  const data = jobs.data;
  const requestedSort: JobSort = filters.sort ?? "best_match";
  const filterPanel = (
    <>
      <SavedSearches filters={filters} onApply={(f) => setFilters(f)} canSave={hasFilters} />
      <div className="mt-5">
        <JobFilters filters={filters} onChange={setFilters} facets={facets.data} />
      </div>
    </>
  );

  return (
    <Container>
      <PageHeader
        title="Explore jobs"
        description="Real openings from company career boards and public job boards, each linked to its original listing. Scores explain how well each one fits your resume."
      />

      <div className="grid gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside aria-label="Filters" className="hidden lg:block">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-card border border-border bg-surface p-4 shadow-card">{filterPanel}</div>
        </aside>

        <FiltersDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} resultCount={data?.total}>
          {filterPanel}
        </FiltersDrawer>

        <section aria-label="Job results" className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Button variant="secondary" size="sm" className="lg:hidden" onClick={() => setDrawerOpen(true)} leftIcon={<SlidersHorizontal className="h-4 w-4" aria-hidden />}>
              Filters{chips.length ? ` (${chips.length})` : ""}
            </Button>
            <p className="text-sm text-fg-muted" role="status">
              {data ? `${data.total.toLocaleString()} job${data.total === 1 ? "" : "s"}` : jobs.isPending ? "Loading jobs…" : ""}
              {data?.lastRefreshedAt && <span className="text-fg-subtle"> · updated {timeAgo(data.lastRefreshedAt)}</span>}
            </p>
            <div className="ml-auto flex items-center gap-2">
              <label htmlFor="jobs-sort" className="text-sm text-fg-muted">
                Sort
              </label>
              <select
                id="jobs-sort"
                value={requestedSort}
                onChange={(e) => setFilters({ ...filters, sort: e.target.value === "best_match" ? undefined : (e.target.value as JobSort) })}
                className={cn(fieldClasses, "w-44 border-border py-2")}
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {chips.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
              {chips.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setFilters(c.remove(filters))}
                  className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent-text hover:opacity-90"
                  aria-label={`Remove filter ${c.label}`}
                >
                  {c.label}
                  <X className="h-3 w-3" aria-hidden />
                </button>
              ))}
              <button type="button" onClick={clearAll} className="text-xs font-medium text-fg-muted underline-offset-4 hover:text-fg hover:underline">
                Clear all
              </button>
            </div>
          )}

          {data && !data.profile.hasData && data.sourcesHaveRun && (
            <div className="mb-4 flex flex-col gap-3 rounded-card border border-border bg-accent-soft/60 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
              <p className="text-fg">
                <Sparkles className="mr-1.5 inline h-4 w-4 text-accent-text" aria-hidden />
                Match scores use your profile and resume. Add your skills and preferences, or run one analysis, and every job here gets an explained score{requestedSort === "best_match" ? "; until then, jobs are sorted by latest" : ""}.
              </p>
              <div className="flex flex-wrap gap-2 sm:shrink-0">
                <Link to="/profile" className={buttonClasses({ size: "sm" })}>
                  Complete my profile
                </Link>
                <Link to="/analyze" className={buttonClasses({ size: "sm", variant: "secondary" })}>
                  Analyse my resume
                </Link>
              </div>
            </div>
          )}

          {jobs.isPending ? (
            <JobCardSkeletonList />
          ) : jobs.isError ? (
            <EmptyState
              title="Couldn't load jobs"
              description={errorMessage(jobs.error) ?? "Please check your connection and try again."}
              action={
                <Button variant="secondary" onClick={() => jobs.refetch()} leftIcon={<RefreshCw className="h-4 w-4" aria-hidden />}>
                  Try again
                </Button>
              }
            />
          ) : !data!.sourcesHaveRun ? (
            <EmptyState
              title="No jobs fetched yet"
              description="Jobs come only from real sources (company career boards on Greenhouse, Lever and Ashby, plus Remotive and Arbeitnow), and the first fetch hasn't run yet. They refresh automatically every few hours. We never show made-up listings, so this page stays empty until then."
            />
          ) : data!.jobs.length === 0 ? (
            <EmptyState
              title={hasFilters ? "No jobs match these filters" : "No open jobs right now"}
              description={
                hasFilters
                  ? "Try removing a filter. Salary and experience filters only match listings that state them."
                  : "The sources returned no open listings on their last refresh. Check back later."
              }
              action={
                hasFilters ? (
                  <Button variant="secondary" onClick={clearAll}>
                    Clear all filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              {data!.rankedFrom && requestedSort === "best_match" && (
                <p className="mb-3 text-xs text-fg-subtle">Ranked from the {data!.rankedFrom.toLocaleString()} most recent matches. Add filters to narrow it down.</p>
              )}
              <div className={cn("space-y-4 transition-opacity", jobs.isPlaceholderData && "opacity-60")}>
                {data!.jobs.map((job) => (
                  <JobCard key={job.id} job={job} saved={savedIds.data?.has(job.id) ?? false} saving={savingId === job.id} onSave={onSave} />
                ))}
              </div>
              <Pagination page={data!.page} totalPages={data!.totalPages} onPage={setPage} />
            </>
          )}
        </section>
      </div>
    </Container>
  );
}
