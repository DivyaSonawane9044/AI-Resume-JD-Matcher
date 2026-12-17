import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { motion } from "framer-motion";
import { Brain, Gauge, Play } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { buttonClasses } from "../../components/ui/buttonStyles";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { TabPanel, Tabs } from "../../components/ui/Tabs";
import { QuestStartForm } from "../../components/career/QuestStartForm";
import { QuizHistoryList } from "../../components/career/QuizHistoryList";
import { useQuestStats } from "../../hooks/career/useQuests";
import { TRACKS, isQuestTrack, type TrackMeta } from "../../lib/career/quests";
import { fadeUp, staggerContainer } from "../../lib/motion";
import type { QuestTrack, TrackStats } from "../../types/career/quests";

type HubTab = "quests" | "assessments";
const FORM_ID = "quest-start-form";

function TrackCard({ meta, stats, loading, selected, onStart }: { meta: TrackMeta; stats?: TrackStats; loading: boolean; selected: boolean; onStart: () => void }) {
  const Icon = meta.icon;
  return (
    <Card className={selected ? "flex h-full flex-col border-accent" : "flex h-full flex-col"}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-text" aria-hidden>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <CardTitle>{meta.title}</CardTitle>
          <CardDescription>{meta.description}</CardDescription>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-lg bg-surface-2 px-3 py-2">
          <dt className="text-fg-muted">Best score</dt>
          <dd className="text-lg font-semibold tabular-nums text-fg">{loading ? <Skeleton className="mt-1 h-5 w-10" /> : stats?.best != null ? `${stats.best}%` : "–"}</dd>
        </div>
        <div className="rounded-lg bg-surface-2 px-3 py-2">
          <dt className="text-fg-muted">Attempts</dt>
          <dd className="text-lg font-semibold tabular-nums text-fg">{loading ? <Skeleton className="mt-1 h-5 w-6" /> : (stats?.attempts ?? 0)}</dd>
        </div>
      </dl>
      <div className="mt-auto pt-4">
        <Button
          variant={selected ? "primary" : "secondary"}
          className="w-full"
          onClick={onStart}
          aria-controls={FORM_ID}
          leftIcon={<Play className="h-4 w-4" aria-hidden />}
        >
          Start<span className="sr-only"> {meta.title}</span>
        </Button>
      </div>
    </Card>
  );
}

export default function Quests() {
  const [params, setParams] = useSearchParams();
  const fromUrl = params.get("track");
  const track: QuestTrack = isQuestTrack(fromUrl) ? fromUrl : "aptitude";
  const [tab, setTab] = useState<HubTab>(params.get("tab") === "assessments" ? "assessments" : "quests");
  const stats = useQuestStats();

  function selectTrack(t: QuestTrack, focus = false) {
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.set("track", t);
      next.delete("tab");
      return next;
    }, { replace: true });
    if (focus) {
      const el = document.getElementById(FORM_ID);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }

  const weak = stats.data?.weakTopics ?? [];

  return (
    <Container>
      <PageHeader
        title="Quests"
        description="Timed practice quizzes for placement tests and interviews. Questions come from a curated bank or are written fresh by AI, and every answer is explained."
      />

      <Tabs<HubTab>
        tabs={[
          { id: "quests", label: "Quests" },
          { id: "assessments", label: "Assessments" },
        ]}
        value={tab}
        onChange={setTab}
        label="Quests sections"
        idPrefix="quests"
        className="mb-6"
      />

      {tab === "quests" ? (
        <TabPanel idPrefix="quests" id="quests">
          <motion.div variants={staggerContainer(0.06)} initial="initial" animate="animate" className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="min-w-0 space-y-6">
              <motion.ul variants={fadeUp} className="grid gap-4 sm:grid-cols-2" aria-label="Quest tracks">
                {TRACKS.map((m) => (
                  <li key={m.track}>
                    <TrackCard
                      meta={m}
                      stats={stats.data?.tracks.find((t) => t.track === m.track)}
                      loading={stats.isPending}
                      selected={track === m.track}
                      onStart={() => selectTrack(m.track, true)}
                    />
                  </li>
                ))}
              </motion.ul>

              {weak.length > 0 && (
                <motion.div variants={fadeUp}>
                  <Card>
                    <CardTitle>Topics to revisit</CardTitle>
                    <CardDescription>From your own answers: topics where you've got under 60% right across at least 3 questions.</CardDescription>
                    <ul className="mt-4 flex flex-wrap gap-2">
                      {weak.map((w) => (
                        <li key={`${w.track}-${w.topic}`}>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-1 text-sm text-fg">
                            {w.topic}
                            <span className="tabular-nums text-fg-muted">
                              {w.correct}/{w.total}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                </motion.div>
              )}
            </div>

            <motion.div variants={fadeUp} className="min-w-0">
              <QuestStartForm id={FORM_ID} track={track} onTrackChange={(t) => selectTrack(t)} />
            </motion.div>
          </motion.div>
        </TabPanel>
      ) : (
        <TabPanel idPrefix="quests" id="assessments" className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <section aria-labelledby="attempts-heading" className="min-w-0">
            <h2 id="attempts-heading" className="mb-4 text-lg font-semibold text-fg">
              Your attempts
            </h2>
            <QuizHistoryList />
          </section>
          <div className="min-w-0 space-y-4">
            <Card>
              <div className="flex items-start gap-3">
                <Brain className="mt-0.5 h-5 w-5 shrink-0 text-accent-text" aria-hidden />
                <div>
                  <CardTitle>Work-style reflection</CardTitle>
                  <CardDescription>30 quick statements about how you like to work. A self-reflection tool, not a clinical assessment.</CardDescription>
                </div>
              </div>
              <Link to="/personality" className={buttonClasses({ variant: "secondary", className: "mt-4 w-full" })}>
                Open personality test
              </Link>
            </Card>
            <Card>
              <div className="flex items-start gap-3">
                <Gauge className="mt-0.5 h-5 w-5 shrink-0 text-accent-text" aria-hidden />
                <div>
                  <CardTitle>Scorecard</CardTitle>
                  <CardDescription>Your quests, work style, resume and interview practice in one summary.</CardDescription>
                </div>
              </div>
              <Link to="/scorecard" className={buttonClasses({ variant: "secondary", className: "mt-4 w-full" })}>
                View scorecard
              </Link>
            </Card>
          </div>
        </TabPanel>
      )}
    </Container>
  );
}
