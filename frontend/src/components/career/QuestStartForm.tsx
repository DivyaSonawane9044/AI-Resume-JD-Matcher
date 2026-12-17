import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Play } from "lucide-react";
import { Button } from "../ui/Button";
import { Card, CardDescription, CardTitle } from "../ui/Card";
import { FormAlert } from "../ui/Alert";
import { Input, fieldClasses } from "../ui/Input";
import { ToneSelector } from "./ToneSelector";
import { useStartQuest } from "../../hooks/career/useQuests";
import { useToast } from "../../hooks/useToast";
import { ALL_TRACKS, COUNT_OPTIONS, DIFFICULTY_LABELS, SECONDS_PER_QUESTION, formatDuration, trackMeta } from "../../lib/career/quests";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { cn } from "../../lib/cn";
import type { QuestTrack, QuizDifficulty, QuizSourceRequest } from "../../types/career/quests";

/** Options for a new quest: track, topic, difficulty, length and question source. */
export function QuestStartForm({ track, onTrackChange, id }: { track: QuestTrack; onTrackChange: (t: QuestTrack) => void; id?: string }) {
  const navigate = useNavigate();
  const toast = useToast();
  const start = useStartQuest();
  const meta = trackMeta(track);
  const isCustom = track === "custom";

  const [topic, setTopic] = useState("");
  const [customTopic, setCustomTopic] = useState("");
  const [difficulty, setDifficulty] = useState<QuizDifficulty>("mixed");
  const [count, setCount] = useState<number>(10);
  const [source, setSource] = useState<QuizSourceRequest>("bank");
  const [localError, setLocalError] = useState<string | null>(null);
  const effectiveSource: QuizSourceRequest = isCustom ? "ai" : source;
  const serverErrors = fieldErrors(start.error);

  function changeTrack(t: QuestTrack) {
    setTopic("");
    setLocalError(null);
    onTrackChange(t);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);
    const chosenTopic = isCustom ? customTopic.trim() : topic;
    if (isCustom && chosenTopic.length < 2) {
      setLocalError("Enter a topic for your custom quest.");
      return;
    }
    start.mutate(
      { track, topic: chosenTopic || undefined, difficulty, count, source: effectiveSource },
      {
        onSuccess: ({ attempt }) => {
          toast(`${meta.title} ready. The timer starts now.`);
          navigate(`/quests/${attempt.id}`);
        },
      },
    );
  }

  const topicError = localError ?? serverErrors.topic;

  return (
    <Card id={id} tabIndex={-1} className="scroll-mt-24 focus:outline-none">
      <CardTitle>Start a quest</CardTitle>
      <CardDescription>
        {count} questions · {formatDuration(count * SECONDS_PER_QUESTION)} on the clock. Answers and explanations appear when you submit.
      </CardDescription>

      <form onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
        <FormAlert message={start.isError && !Object.keys(serverErrors).length ? errorMessage(start.error) : null} />

        <div>
          <label htmlFor="quest-track" className="mb-1.5 block text-sm font-medium text-fg">
            Track
          </label>
          <select id="quest-track" value={track} onChange={(e) => changeTrack(e.target.value as QuestTrack)} className={cn(fieldClasses, "border-border")}>
            {ALL_TRACKS.map((t) => (
              <option key={t.track} value={t.track}>
                {t.title}
              </option>
            ))}
          </select>
        </div>

        {isCustom ? (
          <Input
            label="Topic"
            placeholder="e.g. Excel formulas, React hooks, supply chain basics"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            maxLength={80}
            error={topicError}
            hint="Divya writes fresh questions on this topic with AI."
          />
        ) : (
          <div>
            <label htmlFor="quest-topic" className="mb-1.5 block text-sm font-medium text-fg">
              Topic
            </label>
            <select id="quest-topic" value={topic} onChange={(e) => setTopic(e.target.value)} className={cn(fieldClasses, "border-border")}>
              <option value="">All {meta.short.toLowerCase()} topics</option>
              {meta.topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="quest-difficulty" className="mb-1.5 block text-sm font-medium text-fg">
              Difficulty
            </label>
            <select
              id="quest-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as QuizDifficulty)}
              className={cn(fieldClasses, "border-border")}
            >
              {(Object.keys(DIFFICULTY_LABELS) as QuizDifficulty[]).map((d) => (
                <option key={d} value={d}>
                  {DIFFICULTY_LABELS[d]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="quest-count" className="mb-1.5 block text-sm font-medium text-fg">
              Questions
            </label>
            <select id="quest-count" value={count} onChange={(e) => setCount(Number(e.target.value))} className={cn(fieldClasses, "border-border")}>
              {COUNT_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n} questions
                </option>
              ))}
            </select>
          </div>
        </div>

        {!isCustom && (
          <ToneSelector<QuizSourceRequest>
            legend="Questions from"
            value={source}
            onChange={setSource}
            options={[
              { value: "bank", label: "Curated bank", description: "Reviewed questions" },
              { value: "ai", label: "AI-generated", description: "Fresh each time" },
            ]}
          />
        )}

        <Button type="submit" className="w-full" loading={start.isPending} leftIcon={<Play className="h-4 w-4" aria-hidden />}>
          {start.isPending && effectiveSource === "ai" ? "Writing questions…" : `Start ${meta.title}`}
        </Button>
      </form>
    </Card>
  );
}
