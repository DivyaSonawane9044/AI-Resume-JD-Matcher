import { Link } from "react-router";
import { useAnalyses } from "../../hooks/useAnalyses";
import { fieldClasses } from "../ui/Input";
import { Skeleton } from "../ui/Skeleton";
import { Button } from "../ui/Button";
import { cn } from "../../lib/cn";

const dateFmt = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

/** Lets the user reuse the resume (and job description) from one of their past analyses. */
export function AnalysisPicker({
  value,
  onChange,
  error,
  id = "analysis-picker",
}: {
  value: string;
  onChange: (id: string) => void;
  error?: string;
  id?: string;
}) {
  const { data, isPending, isError, refetch } = useAnalyses();

  if (isPending) {
    return (
      <div aria-busy="true">
        <p className="mb-1.5 text-sm font-medium text-fg">Analysis</p>
        <Skeleton className="h-11 w-full" />
      </div>
    );
  }
  if (isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-danger-soft px-3.5 py-3 text-sm text-danger">
        Couldn't load your analyses.
        <Button size="sm" variant="secondary" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (!data.length) {
    return (
      <p className="rounded-lg border border-dashed border-border-strong px-3.5 py-4 text-sm text-fg-muted">
        You don't have any analyses yet.{" "}
        <Link to="/analyze" className="font-medium text-accent-text underline-offset-4 hover:underline">
          Run one
        </Link>{" "}
        or paste your resume instead.
      </p>
    );
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg">
        Analysis
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-help`}
        className={cn(fieldClasses, "h-11", error ? "border-danger" : "border-border")}
      >
        <option value="">Choose an analysis…</option>
        {data.map((a) => (
          <option key={a.id} value={a.id}>
            {[a.jobTitle || "Untitled role", a.company, `${a.score}/100`, dateFmt.format(new Date(a.createdAt))].filter(Boolean).join(" · ")}
          </option>
        ))}
      </select>
      <p id={`${id}-help`} className={cn("mt-1.5 text-sm", error ? "text-danger" : "text-fg-muted")}>
        {error ?? "Uses the resume and job description from that analysis."}
      </p>
    </div>
  );
}
