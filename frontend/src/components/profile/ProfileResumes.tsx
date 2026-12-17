import { Link } from "react-router";
import { ChevronRight, FileText, Plus, RotateCw } from "lucide-react";
import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { buttonClasses } from "../ui/buttonStyles";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { useProfileResumes } from "../../hooks/useProfile";
import { errorMessage } from "../../lib/errors";
import { formatDate } from "../../lib/score";

/** The user's resumes, from GET /api/resumes. If that API isn't there (404), invites creating one. */
export function ProfileResumes() {
  const { data, isPending, isError, error, refetch, isRefetching } = useProfileResumes();

  if (isPending) {
    return (
      <div aria-busy="true" aria-label="Loading your resumes" className="space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-20 w-full rounded-card" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <EmptyState
        title="We couldn't load your resumes"
        description={errorMessage(error) ?? undefined}
        action={
          <Button onClick={() => refetch()} loading={isRefetching} leftIcon={<RotateCw className="h-4 w-4" aria-hidden />}>
            Try again
          </Button>
        }
      />
    );
  }
  if (!data || !data.length) {
    return (
      <EmptyState
        illustration={
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent-text">
            <FileText className="h-6 w-6" aria-hidden />
          </span>
        }
        title="No resumes yet"
        description="Build an ATS-friendly resume from your profile in a couple of minutes."
        action={
          <Link to="/resumes" className={buttonClasses()}>
            <Plus className="h-4 w-4" aria-hidden /> Create your first resume
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Link to="/resumes" className={buttonClasses({ variant: "secondary", size: "sm" })}>
          <Plus className="h-4 w-4" aria-hidden /> New resume
        </Link>
      </div>
      <ul className="space-y-3" aria-label="Your resumes">
        {data.map((r) => (
          <li key={r.id}>
            <Card className="p-0">
              <Link
                to={`/resumes/${r.id}`}
                className="group flex items-center gap-4 rounded-card p-4 transition-colors hover:bg-surface-2 sm:p-5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-text">
                  <FileText className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-fg">{r.title}</span>
                  <span className="block truncate text-sm text-fg-muted">
                    {[r.targetRole, r.updatedAt ? `Updated ${formatDate(r.updatedAt)}` : ""].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {r.atsScore != null && <Badge tone={r.atsScore >= 75 ? "success" : r.atsScore >= 50 ? "warning" : "danger"}>ATS {r.atsScore}</Badge>}
                <ChevronRight className="h-4 w-4 shrink-0 text-fg-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
