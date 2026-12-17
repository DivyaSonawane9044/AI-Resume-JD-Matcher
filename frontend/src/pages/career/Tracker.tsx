import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BarChart3, KanbanSquare, Plus, Search } from "lucide-react";
import { Divya } from "../../components/divya/Divya";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { fieldClasses } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { TabPanel, Tabs } from "../../components/ui/Tabs";
import { ApplicationCard } from "../../components/career/ApplicationCard";
import { ApplicationDialog } from "../../components/career/ApplicationDialog";
import { TrackerAnalytics } from "../../components/career/TrackerAnalytics";
import { useApplications, useDeleteApplication, useUpdateApplication } from "../../hooks/career/useApplications";
import { useToast } from "../../hooks/useToast";
import { cn } from "../../lib/cn";
import { matchesQuery } from "../../lib/career/applications";
import { APPLICATION_STAGES, STAGE_LABELS, type Application, type ApplicationStage } from "../../types/career/application";

type View = "board" | "analytics";
type DialogState = { mode: "create"; stage: ApplicationStage } | { mode: "edit"; application: Application } | null;

const DRAG_TYPE = "application/x-application-id";

/** Accent per column header dot: status tokens only where the stage *is* a status. */
const stageDot: Record<ApplicationStage, string> = {
  saved: "bg-border-strong",
  applied: "bg-brand",
  test: "bg-brand",
  interview: "bg-brand",
  offer: "bg-success",
  rejected: "bg-danger",
};

export default function Tracker() {
  const { data, isPending, isError, refetch } = useApplications();
  const update = useUpdateApplication();
  const del = useDeleteApplication();
  const toast = useToast();

  const [view, setView] = useState<View>("board");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<ApplicationStage | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<Application | null>(null);
  const celebrationTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(celebrationTimer.current), []);

  const visible = useMemo(() => (data ?? []).filter((a) => matchesQuery(a, query)), [data, query]);
  const columns = useMemo(
    () => APPLICATION_STAGES.map((stage) => ({ stage, items: visible.filter((a) => a.stage === stage) })),
    [visible],
  );

  function celebrate(a: Application) {
    setCelebration(a);
    window.clearTimeout(celebrationTimer.current);
    celebrationTimer.current = window.setTimeout(() => setCelebration(null), 5000);
  }

  function move(a: Application, stage: ApplicationStage, { fromKeyboard = false } = {}) {
    if (stage === a.stage) return;
    if (fromKeyboard) setFocusId(a.id);
    if (stage === "offer") celebrate(a);
    update.mutate(
      { id: a.id, patch: { stage } },
      {
        onSuccess: () => {
          if (stage !== "offer") toast(`Moved to ${STAGE_LABELS[stage]}`);
        },
        onError: () => toast("Couldn't move that card. Please try again.", "error"),
      },
    );
  }

  function remove(a: Application) {
    del.mutate(a.id, {
      onSuccess: () => toast("Application deleted"),
      onError: () => toast("Couldn't delete. Please try again.", "error"),
    });
  }

  /* ── native drag and drop ── */
  const onCardDragStart = (a: Application) => (e: DragEvent<HTMLDivElement>) => {
    e.dataTransfer.setData(DRAG_TYPE, a.id);
    e.dataTransfer.setData("text/plain", `${a.title} at ${a.company}`);
    e.dataTransfer.effectAllowed = "move";
    setDraggingId(a.id);
  };
  const endDrag = () => {
    setDraggingId(null);
    setOverStage(null);
  };
  const columnDragProps = (stage: ApplicationStage) => ({
    onDragOver: (e: DragEvent) => {
      if (!draggingId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (overStage !== stage) setOverStage(stage);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverStage((s) => (s === stage ? null : s));
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      const id = e.dataTransfer.getData(DRAG_TYPE) || draggingId;
      const a = data?.find((x) => x.id === id);
      if (a) move(a, stage);
      endDrag();
    },
  });

  const addButton = (
    <Button leftIcon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setDialog({ mode: "create", stage: "saved" })}>
      Add application
    </Button>
  );

  return (
    <Container>
      <PageHeader title="Applications" description="Track every job from saved to offer. Drag cards between columns, or use each card's Move to menu." actions={addButton} />

      <Tabs<View>
        label="Tracker views"
        idPrefix="tracker"
        value={view}
        onChange={setView}
        className="mb-6"
        tabs={[
          { id: "board", label: "Board", icon: <KanbanSquare className="h-4 w-4" aria-hidden /> },
          { id: "analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" aria-hidden /> },
        ]}
      />

      {view === "analytics" ? (
        <TabPanel idPrefix="tracker" id="analytics">
          <TrackerAnalytics />
        </TabPanel>
      ) : (
        <TabPanel idPrefix="tracker" id="board">
          {isPending ? (
            <div className="flex gap-4 overflow-hidden" aria-busy="true">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-72 w-64 shrink-0" />
              ))}
            </div>
          ) : isError ? (
            <EmptyState
              title="Couldn't load your applications"
              description="Please check your connection."
              action={<Button variant="secondary" onClick={() => refetch()}>Try again</Button>}
            />
          ) : !data.length ? (
            <EmptyState
              illustration={<Divya mood="waving" size={104} />}
              title="No applications yet"
              description="Add the jobs you're interested in, then move them along as you apply, interview and hear back. I'll keep count."
              action={addButton}
            />
          ) : (
            <>
              <AnimatePresence>
                {celebration && (
                  <motion.div
                    key={celebration.id}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25 }}
                    className="mb-5 flex items-center gap-4 rounded-card border border-success/40 bg-success-soft p-4"
                  >
                    <Divya mood="happy" size={56} decorative />
                    <p className="text-sm text-fg">
                      <span className="font-semibold text-success">An offer from {celebration.company}!</span> Congratulations on the {celebration.title} role.
                      Take your time to compare it before you reply.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
              <p className="sr-only" aria-live="polite">
                {celebration ? `Offer from ${celebration.company}. Congratulations!` : ""}
              </p>

              <div className="relative mb-5 max-w-md">
                <label htmlFor="tracker-search" className="sr-only">
                  Search applications
                </label>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden />
                <input
                  id="tracker-search"
                  type="search"
                  placeholder="Search by title, company or platform"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className={cn(fieldClasses, "border-border pl-9")}
                />
              </div>
              {query && (
                <p className="mb-3 text-sm text-fg-muted" role="status">
                  {visible.length} of {data.length} applications match "{query}"
                </p>
              )}

              <div className="relative -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:snap-none">
                {columns.map(({ stage, items }) => (
                  <section
                    key={stage}
                    aria-labelledby={`col-${stage}`}
                    {...columnDragProps(stage)}
                    className={cn(
                      "flex w-[min(17rem,82vw)] shrink-0 snap-start flex-col rounded-card border bg-surface-2/60 p-2.5 transition-colors duration-150",
                      overStage === stage ? "border-brand bg-accent-soft" : "border-border",
                    )}
                  >
                    <header className="flex items-center justify-between px-1.5 pb-2.5 pt-1">
                      <h2 id={`col-${stage}`} className="flex items-center gap-2 text-sm font-semibold text-fg">
                        <span className={cn("h-2 w-2 rounded-full", stageDot[stage])} aria-hidden />
                        {STAGE_LABELS[stage]}
                        <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-medium tabular-nums text-fg-muted">
                          <span className="sr-only">, </span>
                          {items.length}
                          <span className="sr-only"> {items.length === 1 ? "application" : "applications"}</span>
                        </span>
                      </h2>
                    </header>

                    <ul className="flex min-h-24 flex-1 flex-col gap-2.5">
                      <AnimatePresence initial={false} mode="popLayout">
                        {items.map((a) => (
                          <motion.li
                            key={a.id}
                            layout="position"
                            initial={{ opacity: 0, scale: 0.97 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.97 }}
                            transition={{ duration: 0.2 }}
                          >
                            <ApplicationCard
                              application={a}
                              onMove={(s) => move(a, s, { fromKeyboard: true })}
                              onEdit={() => setDialog({ mode: "edit", application: a })}
                              onDelete={() => remove(a)}
                              deleting={del.isPending && del.variables === a.id}
                              dragging={draggingId === a.id}
                              celebrate={celebration?.id === a.id && a.stage === "offer"}
                              focusMoveControl={focusId === a.id}
                              onDragStart={onCardDragStart(a)}
                              onDragEnd={endDrag}
                            />
                          </motion.li>
                        ))}
                      </AnimatePresence>
                      {!items.length && (
                        <li className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border-strong px-3 py-6 text-center text-xs text-fg-subtle">
                          {query ? "No matches" : draggingId ? "Drop here" : "Nothing here yet"}
                        </li>
                      )}
                    </ul>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2 w-full justify-start"
                      leftIcon={<Plus className="h-4 w-4" aria-hidden />}
                      onClick={() => setDialog({ mode: "create", stage })}
                    >
                      Add<span className="sr-only"> to {STAGE_LABELS[stage]}</span>
                    </Button>
                  </section>
                ))}
              </div>
            </>
          )}
        </TabPanel>
      )}

      {dialog && (
        <ApplicationDialog
          key={dialog.mode === "edit" ? dialog.application.id : `new-${dialog.stage}`}
          application={dialog.mode === "edit" ? dialog.application : undefined}
          defaultStage={dialog.mode === "create" ? dialog.stage : undefined}
          onClose={() => setDialog(null)}
        />
      )}
    </Container>
  );
}
