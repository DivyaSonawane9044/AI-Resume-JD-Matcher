import { useState, type FormEvent, type ReactNode } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, ExternalLink, GitFork, Info, Star, TrendingUp, Users } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { FormAlert } from "../../components/ui/Alert";
import { Input } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { Divya } from "../../components/divya/Divya";
import { LanguagesChart } from "../../components/career/code/LanguagesChart";
import { useCodingProfile, useCodingStats, useSaveCodingProfile } from "../../hooks/career/useCodingProfiles";
import { useToast } from "../../hooks/useToast";
import { handleError, normaliseHandle, PLATFORM_INFO } from "../../lib/career/codingHandles";
import { cn } from "../../lib/cn";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { fadeUp, staggerContainer } from "../../lib/motion";
import { formatDate } from "../../lib/score";
import { CODING_PLATFORMS, type CodingHandles, type CodeforcesStats, type GithubStats, type PlatformStats } from "../../types/career/codingProfiles";

export default function CodingProfiles() {
  const profile = useCodingProfile();
  const hasHandles = !!profile.data && CODING_PLATFORMS.some((p) => profile.data.handles[p]);
  const stats = useCodingStats(hasHandles);

  return (
    <Container>
      <PageHeader
        title="Coding profiles"
        description="Add your handles once. We show public stats where the platform has an official API, and a link everywhere else."
      />
      <motion.div variants={staggerContainer(0.06)} initial="initial" animate="animate" className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <motion.div variants={fadeUp} className="min-w-0">
          {profile.isPending ? (
            <Skeleton className="h-[30rem]" />
          ) : profile.isError ? (
            <p role="alert" className="text-sm text-danger">
              {errorMessage(profile.error)}
            </p>
          ) : (
            <HandlesForm handles={profile.data.handles} suggestedGithub={profile.data.suggested.github} />
          )}
        </motion.div>

        <motion.section variants={fadeUp} aria-labelledby="cp-stats" className="min-w-0 space-y-4">
          <h2 id="cp-stats" className="sr-only">
            Your stats
          </h2>
          {!hasHandles ? (
            profile.isPending ? null : (
              <EmptyState
                illustration={<Divya mood="waving" size={88} />}
                title="Show off your practice"
                description="Add a GitHub or Codeforces handle to see your public stats here. LeetCode, HackerRank and CodeChef get a profile link."
              />
            )
          ) : stats.isPending ? (
            <div className="space-y-4" aria-busy="true">
              <Skeleton className="h-64" />
              <Skeleton className="h-40" />
            </div>
          ) : stats.isError ? (
            <p role="alert" className="text-sm text-danger">
              {errorMessage(stats.error) ?? "Couldn't load your stats."}
            </p>
          ) : (
            stats.data.platforms.map((p) => <PlatformCard key={p.platform} data={p} />)
          )}
        </motion.section>
      </motion.div>
    </Container>
  );
}

function HandlesForm({ handles, suggestedGithub }: { handles: CodingHandles; suggestedGithub: string | null }) {
  const [values, setValues] = useState<CodingHandles>(handles);
  const [touched, setTouched] = useState(false);
  const save = useSaveCodingProfile();
  const toast = useToast();
  const server = fieldErrors(save.error);
  const local = Object.fromEntries(CODING_PLATFORMS.map((p) => [p, touched ? handleError(p, values[p]) : null]));
  const changed = CODING_PLATFORMS.some((p) => normaliseHandle(p, values[p]) !== handles[p]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (CODING_PLATFORMS.some((p) => handleError(p, values[p]))) return;
    const body = Object.fromEntries(CODING_PLATFORMS.map((p) => [p, normaliseHandle(p, values[p])])) as CodingHandles;
    save.mutate(body, {
      onSuccess: (data) => {
        setValues(data.handles);
        toast("Coding profiles saved.");
      },
    });
  }

  return (
    <Card>
      <CardTitle>Your handles</CardTitle>
      <CardDescription>Paste a username or your profile link. Leave a field empty to remove it.</CardDescription>
      <form onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
        <FormAlert message={save.isError && !Object.keys(server).length ? errorMessage(save.error) : null} />
        {CODING_PLATFORMS.map((p) => (
          <div key={p}>
            <Input
              label={PLATFORM_INFO[p].label}
              name={p}
              value={values[p]}
              onChange={(e) => setValues((v) => ({ ...v, [p]: e.target.value }))}
              onBlur={() => setTouched(true)}
              placeholder={`e.g. ${PLATFORM_INFO[p].example}`}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              maxLength={200}
              error={local[p] ?? server[p]}
            />
            {p === "github" && suggestedGithub && !values.github && (
              <button
                type="button"
                onClick={() => setValues((v) => ({ ...v, github: suggestedGithub }))}
                className="mt-1.5 rounded text-sm font-medium text-accent-text underline-offset-4 hover:underline"
              >
                Use “{suggestedGithub}” from your profile
              </button>
            )}
          </div>
        ))}
        <Button type="submit" className="w-full" loading={save.isPending} disabled={!changed && !save.isError}>
          Save handles
        </Button>
      </form>
    </Card>
  );
}

const STATUS_BADGE: Record<PlatformStats["status"], { tone: "success" | "warning" | "danger" | "neutral"; label: string }> = {
  ok: { tone: "success", label: "Public stats" },
  link_only: { tone: "neutral", label: "Link only" },
  not_found: { tone: "danger", label: "Not found" },
  rate_limited: { tone: "warning", label: "Try later" },
  error: { tone: "warning", label: "Unavailable" },
};

function PlatformCard({ data }: { data: PlatformStats }) {
  const badge = data.stale ? { tone: "warning" as const, label: "Last saved stats" } : STATUS_BADGE[data.status];
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle>{data.label}</CardTitle>
          <a
            href={data.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded text-sm font-medium text-accent-text underline-offset-4 hover:underline"
          >
            <span className="truncate">@{data.handle}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge tone={badge.tone}>{badge.label}</Badge>
          {data.fetchedAt && (
            <span className="text-xs text-fg-muted">Updated {formatDate(data.fetchedAt, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
          )}
        </div>
      </div>

      {data.message && (
        <p className={cn("mt-4 flex gap-2 rounded-lg px-3 py-2 text-sm", data.status === "ok" || data.status === "link_only" ? "bg-surface-2 text-fg-muted" : "bg-warning-soft text-warning")}>
          {data.status === "link_only" ? <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
          <span>{data.message}</span>
        </p>
      )}

      {data.platform === "github" && data.stats && <GithubBody stats={data.stats} />}
      {data.platform === "codeforces" && data.stats && <CodeforcesBody stats={data.stats} />}
    </Card>
  );
}

function Stat({ label, value, icon }: { label: string; value: string | number; icon?: ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg bg-surface-2 px-3 py-2.5">
      <dt className="flex items-center gap-1.5 text-xs text-fg-muted">
        {icon}
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-lg font-semibold tabular-nums text-fg">{value}</dd>
    </div>
  );
}

function GithubBody({ stats }: { stats: GithubStats }) {
  return (
    <div className="mt-4 space-y-5">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Public repos" value={stats.publicRepos} icon={<GitFork className="h-3.5 w-3.5" aria-hidden />} />
        <Stat label="Followers" value={stats.followers} icon={<Users className="h-3.5 w-3.5" aria-hidden />} />
        <Stat label="Following" value={stats.following} />
        <Stat label="Stars (own repos)" value={stats.totalStars} icon={<Star className="h-3.5 w-3.5" aria-hidden />} />
      </dl>
      {stats.topLanguages.length > 0 ? (
        <LanguagesChart languages={stats.topLanguages} reposAnalysed={stats.reposAnalysed} />
      ) : (
        <p className="text-sm text-fg-muted">No language data yet: GitHub hasn't detected a main language in your own public repositories.</p>
      )}
      {stats.recentRepos.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-fg">Recently updated</h4>
          <ul className="mt-2 divide-y divide-border">
            {stats.recentRepos.map((r) => (
              <li key={r.url} className="flex min-w-0 items-start gap-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="font-medium text-fg [overflow-wrap:anywhere] hover:text-accent-text hover:underline">
                    {r.name}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  {r.description && <p className="line-clamp-2 text-xs text-fg-muted">{r.description}</p>}
                </div>
                <div className="shrink-0 text-right text-xs text-fg-muted">
                  {r.language && <span className="block">{r.language}</span>}
                  {r.stars > 0 && (
                    <span className="inline-flex items-center gap-0.5 tabular-nums">
                      <Star className="h-3 w-3" aria-hidden />
                      {r.stars}
                      <span className="sr-only">stars</span>
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const titleCase = (s: string | null) => (s ? s.replace(/\b\w/g, (c) => c.toUpperCase()) : "Unrated");

function CodeforcesBody({ stats }: { stats: CodeforcesStats }) {
  const recent = [...stats.ratingHistory].reverse().slice(0, 5);
  return (
    <div className="mt-4 space-y-5">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Rating" value={stats.rating ?? "—"} icon={<TrendingUp className="h-3.5 w-3.5" aria-hidden />} />
        <Stat label="Max rating" value={stats.maxRating ?? "—"} />
        <Stat label="Rank" value={titleCase(stats.rank)} />
        <Stat label="Rated contests" value={stats.contests} />
      </dl>
      {stats.lastContest && (
        <p className="text-sm text-fg">
          Last contest: <span className="font-medium">{stats.lastContest.name}</span>, rank {stats.lastContest.rank.toLocaleString("en-US")} (
          <span className={stats.lastContest.ratingChange >= 0 ? "text-success" : "text-danger"}>
            {stats.lastContest.ratingChange >= 0 ? "+" : ""}
            {stats.lastContest.ratingChange}
          </span>
          ) on {formatDate(stats.lastContest.date)}.
        </p>
      )}
      {recent.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[320px] text-left text-sm">
            <caption className="mb-1 text-left text-sm font-semibold text-fg">Recent rating changes</caption>
            <thead className="text-fg-muted">
              <tr className="border-b border-border">
                <th scope="col" className="py-1.5 font-medium">Contest</th>
                <th scope="col" className="py-1.5 font-medium">Date</th>
                <th scope="col" className="py-1.5 text-right font-medium">Rating</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((r, i) => (
                <tr key={`${r.contest}-${i}`} className="border-b border-border last:border-0">
                  <th scope="row" className="py-1.5 pr-2 font-normal text-fg">{r.contest}</th>
                  <td className="whitespace-nowrap py-1.5 pr-2 text-fg-muted">{formatDate(r.date, { day: "numeric", month: "short", year: "2-digit" })}</td>
                  <td className="py-1.5 text-right tabular-nums text-fg">{r.rating}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
