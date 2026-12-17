import { Divya } from "../components/divya/Divya";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Search, Trash2 } from "lucide-react";
import { Container, PageHeader } from "../components/layout/PageHeader";
import { EmptyState } from "../components/ui/EmptyState";
import { Button } from "../components/ui/Button";
import { buttonClasses } from "../components/ui/buttonStyles";
import { fieldClasses } from "../components/ui/Input";
import { Skeleton } from "../components/ui/Skeleton";
import { AnalysisRow } from "../components/history/AnalysisRow";
import { useAnalyses, useDeleteAnalysis } from "../hooks/useAnalyses";
import { useToast } from "../hooks/useToast";
import { cn } from "../lib/cn";

type Sort = "newest" | "oldest" | "highest" | "lowest";

export default function History() {
  const { data, isPending, isError, refetch } = useAnalyses();
  const del = useDeleteAnalysis();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = (data ?? []).filter((a) => !q || `${a.jobTitle} ${a.company}`.toLowerCase().includes(q));
    const by: Record<Sort, (a: (typeof filtered)[number], b: (typeof filtered)[number]) => number> = {
      newest: (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt),
      oldest: (a, b) => +new Date(a.createdAt) - +new Date(b.createdAt),
      highest: (a, b) => b.score - a.score,
      lowest: (a, b) => a.score - b.score,
    };
    return filtered.sort(by[sort]);
  }, [data, query, sort]);

  return (
    <Container>
      <PageHeader title="History" description="Every analysis you've run, with its date, job title and score." />

      {isPending ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          title="Couldn't load your history"
          description="Please check your connection."
          action={<Button variant="secondary" onClick={() => refetch()}>Try again</Button>}
        />
      ) : !data.length ? (
        <EmptyState
          illustration={<Divya mood="idle" size={104} />}
          title="Nothing here yet"
          description="Your past analyses will appear here."
          action={
            <Link to="/analyze" className={buttonClasses()}>
              Run your first analysis
            </Link>
          }
        />
      ) : (
        <>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <label htmlFor="history-search" className="sr-only">Search by job title or company</label>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden />
              <input
                id="history-search"
                type="search"
                placeholder="Search by job title or company"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className={cn(fieldClasses, "border-border pl-9")}
              />
            </div>
            <div>
              <label htmlFor="history-sort" className="sr-only">Sort analyses</label>
              <select
                id="history-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className={cn(fieldClasses, "border-border pr-8 sm:w-48")}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="highest">Highest score</option>
                <option value="lowest">Lowest score</option>
              </select>
            </div>
          </div>

          <p className="mb-3 text-sm text-fg-muted" role="status">
            {items.length} of {data.length} {data.length === 1 ? "analysis" : "analyses"}
          </p>

          <motion.ul layout className="space-y-3">
            <AnimatePresence initial={false}>
              {items.map((a, i) => (
                <motion.li
                  key={a.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.25, delay: Math.min(i, 8) * 0.04 } }}
                  exit={{ opacity: 0, x: -20, transition: { duration: 0.2 } }}
                  className="flex items-center gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <AnalysisRow a={a} />
                  </div>
                  {confirmId === a.id ? (
                    <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                      <Button
                        variant="danger"
                        size="sm"
                        loading={del.isPending}
                        onClick={() =>
                          del.mutate(a.id, {
                            onSuccess: () => toast("Analysis deleted"),
                            onError: () => toast("Couldn't delete. Please try again.", "error"),
                            onSettled: () => setConfirmId(null),
                          })
                        }
                      >
                        Delete
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setConfirmId(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button variant="ghost" size="icon" aria-label={`Delete analysis for ${a.jobTitle}`} onClick={() => setConfirmId(a.id)}>
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </Button>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
          {!items.length && <p className="py-10 text-center text-fg-muted">No analyses match "{query}".</p>}
        </>
      )}
    </Container>
  );
}
