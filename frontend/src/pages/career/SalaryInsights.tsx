import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { motion } from "framer-motion";
import { Info, Search } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input, fieldClasses } from "../../components/ui/Input";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { Divya } from "../../components/divya/Divya";
import { SalaryRangeChart } from "../../components/career/SalaryRangeChart";
import { useSalaryInsights } from "../../hooks/career/useCareerInsights";
import { formatMoney } from "../../lib/career/salary";
import { errorMessage } from "../../lib/errors";
import { fadeUp } from "../../lib/motion";
import { cn } from "../../lib/cn";
import { EXPERIENCE_BANDS, type ExperienceBand, type SalaryQuery, type SalaryReport } from "../../types/career/kit";

const EXPERIENCE_LABEL: Record<ExperienceBand, string> = {
  fresher: "Fresher / entry level",
  "0-1": "0–1 years",
  "1-2": "1–2 years",
  "2-3": "2–3 years",
  "3-5": "3–5 years",
  "5+": "5+ years",
};

const isBand = (v: string | null): v is ExperienceBand => !!v && (EXPERIENCE_BANDS as readonly string[]).includes(v);

type WithStats = SalaryReport & { p25: number; median: number; p75: number; min: number; max: number };
const hasStats = (r: SalaryReport): r is WithStats => r.median !== null && r.p25 !== null && r.p75 !== null && r.min !== null && r.max !== null;

export default function SalaryInsights() {
  const [params, setParams] = useSearchParams();
  const [role, setRole] = useState(params.get("q") ?? "");
  const [city, setCity] = useState(params.get("city") ?? "");
  const [experience, setExperience] = useState<ExperienceBand | "">(isBand(params.get("experience")) ? (params.get("experience") as ExperienceBand) : "");
  const [error, setError] = useState("");

  const submitted: SalaryQuery | null = params.get("q")
    ? { q: params.get("q") ?? "", city: params.get("city") ?? "", experience: isBand(params.get("experience")) ? (params.get("experience") as ExperienceBand) : undefined }
    : null;
  const { data, isPending, isFetching, isError, error: loadError, refetch } = useSalaryInsights(submitted);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (role.trim().length < 2) {
      setError("Enter a role, e.g. Frontend Developer.");
      return;
    }
    setError("");
    const next = new URLSearchParams();
    next.set("q", role.trim());
    if (city.trim()) next.set("city", city.trim());
    if (experience) next.set("experience", experience);
    setParams(next, { replace: true });
  }

  return (
    <Container>
      <PageHeader
        title="Salary insights"
        description="What employers list for a role, from real job listings that disclose pay. Nothing is predicted: if listings don't state a salary, they aren't counted."
      />

      <Card>
        <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1.2fr)_auto] lg:items-start">
          <Input label="Role" value={role} onChange={(e) => setRole(e.target.value)} maxLength={100} placeholder="e.g. Frontend Developer" error={error || undefined} />
          <Input label="City (optional)" value={city} onChange={(e) => setCity(e.target.value)} maxLength={60} placeholder="e.g. Bengaluru" />
          <div>
            <label htmlFor="salary-experience" className="mb-1.5 block text-sm font-medium text-fg">
              Experience (optional)
            </label>
            <select
              id="salary-experience"
              value={experience}
              onChange={(e) => setExperience(e.target.value as ExperienceBand | "")}
              className={cn(fieldClasses, "h-[42px] border-border")}
            >
              <option value="">Any experience</option>
              {EXPERIENCE_BANDS.map((b) => (
                <option key={b} value={b}>
                  {EXPERIENCE_LABEL[b]}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" loading={isFetching} leftIcon={<Search className="h-4 w-4" aria-hidden />} className="sm:col-span-2 lg:col-span-1 lg:mt-7">
            Show salaries
          </Button>
        </form>
      </Card>

      <section aria-labelledby="salary-results" aria-live="polite" aria-busy={isFetching || undefined} className="mt-8 min-w-0">
        <h2 id="salary-results" className="sr-only">
          Results
        </h2>
        {!submitted ? (
          <EmptyState
            illustration={<Divya mood="waving" size={104} />}
            title="Look up a role"
            description="Type a role and, if you like, a city. I'll show the pay range employers list for it, with how many listings the numbers come from."
          />
        ) : isPending ? (
          <div className="space-y-6" aria-hidden>
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : isError ? (
          <EmptyState
            title="Couldn't load salary insights"
            description={errorMessage(loadError) ?? undefined}
            action={
              <Button variant="secondary" onClick={() => void refetch()}>
                Try again
              </Button>
            }
          />
        ) : data && hasStats(data) ? (
          <Results report={data} />
        ) : data ? (
          <EmptyState
            illustration={<Divya mood="encouraging" size={104} />}
            title="Not enough salary data yet"
            description={`${data.sampleSize} ${data.matchedListings ? `${data.matchedListings} matching listing${data.matchedListings === 1 ? "" : "s"} in total.` : "No listings match this search."} Try a broader role or leave the city empty.`}
            action={
              <Link to={`/jobs?q=${encodeURIComponent(submitted.q ?? "")}`} className="text-sm font-medium text-accent-text underline-offset-4 hover:underline">
                Browse matching jobs
              </Link>
            }
          />
        ) : null}
      </section>
    </Container>
  );
}

function Results({ report }: { report: WithStats }) {
  const money = (n: number) => formatMoney(n, report.currency, false);
  return (
    <motion.div variants={fadeUp} initial="initial" animate="animate" className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>Typical yearly pay</CardTitle>
          <Badge tone="neutral">{report.currency}</Badge>
          <Badge tone="accent">Estimate</Badge>
        </div>
        <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-fg">
          {formatMoney(report.p25, report.currency)} – {formatMoney(report.p75, report.currency)}
        </p>
        <p className="mt-1 text-sm text-fg-muted">
          Middle half of listings. Median <span className="font-medium tabular-nums text-fg">{money(report.median)}</span>.
        </p>
        <p className="mt-4 flex gap-2 rounded-lg bg-surface-2 px-3 py-2.5 text-sm text-fg-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            {report.sampleSize} {report.disclosedListings} of {report.matchedListings} matching listings state a salary.
            {report.currencyNote ? ` ${report.currencyNote}` : ""}
          </span>
        </p>
      </Card>

      <SalaryRangeChart report={report} />

      <Card>
        <CardTitle>By company</CardTitle>
        <CardDescription>Median listed pay for companies with at least 2 listings that disclose salary.</CardDescription>
        {report.topCompanies.length ? (
          <div className="relative mt-4 overflow-x-auto">
            <table className="w-full min-w-[320px] text-left text-sm">
              <caption className="sr-only">Median yearly pay by company, in {report.currency}</caption>
              <thead className="text-fg-muted">
                <tr className="border-b border-border">
                  <th scope="col" className="py-2 font-medium">Company</th>
                  <th scope="col" className="py-2 text-right font-medium">Listings</th>
                  <th scope="col" className="py-2 text-right font-medium">Median</th>
                </tr>
              </thead>
              <tbody>
                {report.topCompanies.map((c) => (
                  <tr key={c.company} className="border-b border-border last:border-0">
                    <th scope="row" className="py-2 pr-3 font-normal text-fg">{c.company}</th>
                    <td className="py-2 text-right tabular-nums text-fg-muted">{c.count}</td>
                    <td className="py-2 text-right font-medium tabular-nums text-fg">{money(c.median)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 text-sm text-fg-muted">No company has 2 or more listings with a salary for this search yet.</p>
        )}
      </Card>
    </motion.div>
  );
}
