import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Info, NotebookPen, RotateCcw, Search } from "lucide-react";
import { Container, PageHeader } from "../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input, fieldClasses } from "../components/ui/Input";
import { Skeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { Divya } from "../components/divya/Divya";
import { FilterChips } from "../components/platforms/FilterChips";
import { PlatformCard } from "../components/platforms/PlatformCard";
import { LogApplicationDialog } from "../components/platforms/LogApplicationDialog";
import { buildSearchLink, filterPlatforms, type PlatformFilterState } from "../components/platforms/platformLinks";
import { usePlatforms } from "../hooks/usePlatforms";
import { errorMessage } from "../lib/errors";
import { cn } from "../lib/cn";
import { fadeUp, staggerContainer } from "../lib/motion";
import type { Platform, PlatformsResponse } from "../types/network";

const shortName = (name: string) => name.replace(/\s*\(.*\)$/, "").replace(/^Y Combinator: /, "");

export default function ApplyHub() {
  const query = usePlatforms();

  return (
    <Container>
      <PageHeader
        title="Apply from one place"
        description="Real job sites, government portals and company career pages, each with a search link built from your target role and location."
      />
      <div role="note" className="mb-6 flex gap-2.5 rounded-lg border border-border bg-surface-2 px-4 py-3 text-sm text-fg">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden />
        <p>
          <strong className="font-semibold">We don't apply for you or connect to these sites. Links open the platform's own search.</strong>{" "}
          <span className="text-fg-muted">Applied somewhere? Log it so it shows in your Applications tracker.</span>
        </p>
      </div>

      {query.isPending ? (
        <HubSkeleton />
      ) : query.isError ? (
        <EmptyState
          illustration={<Divya mood="encouraging" size={88} decorative />}
          title="Couldn't load the platforms"
          description={errorMessage(query.error) ?? undefined}
          action={<Button onClick={() => query.refetch()}>Try again</Button>}
        />
      ) : (
        <Hub data={query.data} />
      )}
    </Container>
  );
}

function HubSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading platforms">
      <Skeleton className="mb-6 h-36 w-full rounded-card" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-72 rounded-card" />
        ))}
      </div>
    </div>
  );
}

/** Rendered once data is loaded, so the role/location editor starts from the server's prefill. */
function Hub({ data }: { data: PlatformsResponse }) {
  const [role, setRole] = useState(data.query.role);
  const [location, setLocation] = useState(data.query.location);
  const [filters, setFilters] = useState<PlatformFilterState>({ q: "", categories: [], experienceLevels: [], regions: [] });
  const [logging, setLogging] = useState<{ platform?: Platform } | null>(null);

  const categoryLabels = useMemo(() => Object.fromEntries(data.facets.categories.map((f) => [f.id, f.label])), [data.facets]);
  const experienceLabels = useMemo(() => Object.fromEntries(data.facets.experienceLevels.map((f) => [f.id, f.label])), [data.facets]);
  const visible = useMemo(() => filterPlatforms(data.platforms, filters), [data.platforms, filters]);
  const platformNames = useMemo(
    () => [...new Set(data.platforms.filter((p) => !p.categories.includes("company")).map((p) => shortName(p.name))), "Company site", "Referral"],
    [data.platforms],
  );

  const profileRole = data.query.profileRole;
  const profileLocation = data.query.profileLocation;
  const edited = role !== profileRole || location !== profileLocation;
  const anyFilter = filters.q || filters.categories.length || filters.experienceLevels.length || filters.regions.length;

  return (
    <>
      <Card className="mb-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>What are you searching for?</CardTitle>
            <CardDescription>
              Every link below updates as you type.
              {!profileRole && " Add target roles to your profile to prefill this next time."}
            </CardDescription>
          </div>
          {edited && (profileRole || profileLocation) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setRole(profileRole);
                setLocation(profileLocation);
              }}
              leftIcon={<RotateCcw className="h-4 w-4" aria-hidden />}
            >
              Use my profile
            </Button>
          )}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Role" placeholder="e.g. Frontend Developer" value={role} onChange={(e) => setRole(e.target.value)} maxLength={120} />
          <Input
            label="Location"
            placeholder="e.g. Bengaluru, or Remote"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            maxLength={120}
            hint="Leave empty to search everywhere."
          />
        </div>
      </Card>

      <div className="mb-6 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
            <label htmlFor="platform-search" className="sr-only">
              Search platforms
            </label>
            <input
              id="platform-search"
              type="search"
              placeholder="Search platforms"
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              className={cn(fieldClasses, "border-border pl-9")}
            />
          </div>
          <Button variant="brand" onClick={() => setLogging({})} leftIcon={<NotebookPen className="h-4 w-4" aria-hidden />}>
            Log an application
          </Button>
        </div>
        <FilterChips label="Type" options={data.facets.categories} selected={filters.categories} onChange={(categories) => setFilters((f) => ({ ...f, categories }))} />
        <FilterChips
          label="Experience"
          options={data.facets.experienceLevels}
          selected={filters.experienceLevels}
          onChange={(experienceLevels) => setFilters((f) => ({ ...f, experienceLevels }))}
        />
        <FilterChips label="Region" options={data.facets.regions} selected={filters.regions} onChange={(regions) => setFilters((f) => ({ ...f, regions }))} />
        <p className="text-sm text-fg-muted" aria-live="polite">
          {visible.length} of {data.platforms.length} platforms
          {anyFilter ? (
            <Button variant="ghost" size="sm" className="ml-2" onClick={() => setFilters({ q: "", categories: [], experienceLevels: [], regions: [] })}>
              Clear filters
            </Button>
          ) : null}
        </p>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          illustration={<Divya mood="encouraging" size={88} decorative />}
          title="No platforms match these filters"
          description="Try removing a filter or two."
          action={
            <Button variant="secondary" onClick={() => setFilters({ q: "", categories: [], experienceLevels: [], regions: [] })}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <motion.ul variants={staggerContainer(0.03)} initial="initial" animate="animate" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((p) => (
            <motion.li key={p.id} variants={fadeUp}>
              <PlatformCard
                platform={p}
                link={buildSearchLink(p.search, role, location)}
                location={location}
                categoryLabels={categoryLabels}
                experienceLabels={experienceLabels}
                onLog={(platform) => setLogging({ platform })}
              />
            </motion.li>
          ))}
        </motion.ul>
      )}

      {logging && (
        <LogApplicationDialog
          platforms={platformNames}
          defaultTitle={role.trim()}
          defaultPlatform={logging.platform ? (logging.platform.categories.includes("company") ? "Company site" : shortName(logging.platform.name)) : ""}
          defaultCompany={logging.platform?.categories.includes("company") ? logging.platform.name : ""}
          onClose={() => setLogging(null)}
        />
      )}
    </>
  );
}
