import { useId, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Check, Copy, Lock, Link2, Pencil, Sparkles, Star, Trash2 } from "lucide-react";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { fieldClasses } from "../ui/Input";
import { ToggleSwitch } from "./ToggleSwitch";
import { VideoFeedbackCard } from "./VideoFeedbackCard";
import { cn } from "../../lib/cn";
import { ApiError } from "../../lib/api";
import { formatBytes, formatDate } from "../../lib/career/documents";
import { formatClock } from "../../lib/career/mediaRecorder";
import { useUpdateVideoResume, useVideoFeedback } from "../../hooks/career/useVideoResumes";
import { useToast } from "../../hooks/useToast";
import { VIDEO_LIMITS, type VideoResume } from "../../types/career/videoResume";

/** One saved video: player, sharing, primary, feedback, rename and delete. */
export function VideoResumeItem({
  video,
  onDelete,
  onUseScript,
}: {
  video: VideoResume;
  onDelete: (v: VideoResume) => void;
  onUseScript: (script: string) => void;
}) {
  const update = useUpdateVideoResume();
  const feedback = useVideoFeedback();
  const toast = useToast();
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(video.title);
  const [copied, setCopied] = useState(false);
  const [transcriptDraft, setTranscriptDraft] = useState(video.transcript);
  const titleId = useId();
  const transcriptId = useId();
  const shareUrl = video.sharePath ? `${window.location.origin}${video.sharePath}` : "";

  const onError = (fallback: string) => (err: unknown) => toast(err instanceof ApiError ? err.message : fallback, "error");

  function saveTitle(e: FormEvent) {
    e.preventDefault();
    const next = title.trim();
    if (!next || next === video.title) return setRenaming(false);
    update.mutate({ id: video.id, patch: { title: next } }, { onSuccess: () => setRenaming(false), onError: onError("Couldn't rename the video.") });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Couldn't copy. Select the link and copy it manually.", "error");
    }
  }

  function getFeedback() {
    const run = () => feedback.mutate(video.id, { onError: onError("Couldn't get feedback. Please try again.") });
    if (transcriptDraft.trim() !== video.transcript.trim()) {
      update.mutate({ id: video.id, patch: { transcript: transcriptDraft.trim() } }, { onSuccess: run, onError: onError("Couldn't save the transcript.") });
    } else run();
  }

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.2 }}
      className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5"
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <video
            src={video.streamPath}
            controls
            playsInline
            preload="metadata"
            className="aspect-video w-full rounded-lg border border-border bg-fg/90 object-contain"
            aria-label={`Video: ${video.title}`}
          />
        </div>

        <div className="min-w-0 space-y-3">
          {renaming ? (
            <form onSubmit={saveTitle} className="flex flex-wrap gap-2">
              <label htmlFor={titleId} className="sr-only">
                Video title
              </label>
              <input
                id={titleId}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={VIDEO_LIMITS.title}
                autoFocus
                className={cn(fieldClasses, "min-w-0 flex-1 border-border")}
              />
              <Button type="submit" size="sm" loading={update.isPending}>
                Save
              </Button>
              <Button variant="ghost" size="sm" onClick={() => (setTitle(video.title), setRenaming(false))}>
                Cancel
              </Button>
            </form>
          ) : (
            <div className="flex min-w-0 items-start gap-2">
              <h3 className="min-w-0 flex-1 break-words text-base font-semibold text-fg">{video.title}</h3>
              <button
                type="button"
                onClick={() => setRenaming(true)}
                aria-label={`Rename ${video.title}`}
                className="rounded-lg p-1.5 text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Pencil className="h-4 w-4" aria-hidden />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 text-xs text-fg-muted">
            {video.isPrimary && (
              <Badge tone="accent">
                <Star className="h-3 w-3 fill-current" aria-hidden /> Primary
              </Badge>
            )}
            {video.visibility === "private" ? (
              <Badge tone="neutral">
                <Lock className="h-3 w-3" aria-hidden /> Private
              </Badge>
            ) : (
              <Badge tone="success">
                <Link2 className="h-3 w-3" aria-hidden /> Anyone with the link
              </Badge>
            )}
            <span>
              {video.durationSec ? formatClock(video.durationSec) : "–"} · {formatBytes(video.size)} · {formatDate(video.createdAt)}
            </span>
          </div>

          <ToggleSwitch
            checked={video.visibility === "link"}
            busy={update.isPending}
            disabled={update.isPending}
            onChange={(on) => update.mutate({ id: video.id, patch: { visibility: on ? "link" : "private" } }, { onError: onError("Couldn't change sharing.") })}
            label="Share with a link"
            description={video.visibility === "link" ? "Anyone with the link can watch. Turn off to disable the link." : "Only you can watch this video."}
          />
          {shareUrl && (
            <div className="flex min-w-0 gap-2">
              <label htmlFor={`${titleId}-share`} className="sr-only">
                Share link
              </label>
              <input id={`${titleId}-share`} readOnly value={shareUrl} onFocus={(e) => e.target.select()} className={cn(fieldClasses, "min-w-0 flex-1 border-border text-xs")} />
              <Button variant="secondary" size="sm" className="h-auto" onClick={copy} leftIcon={copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}>
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            {!video.isPrimary && (
              <Button variant="secondary" size="sm" onClick={() => update.mutate({ id: video.id, patch: { isPrimary: true } }, { onError: onError("Couldn't update.") })} leftIcon={<Star className="h-4 w-4" aria-hidden />}>
                Make primary
              </Button>
            )}
            <Button variant="ghost" size="sm" className="hover:text-danger" onClick={() => onDelete(video)} leftIcon={<Trash2 className="h-4 w-4" aria-hidden />}>
              Delete
            </Button>
          </div>
        </div>
      </div>

      <details className="group mt-4 rounded-lg border border-border">
        <summary className="cursor-pointer select-none rounded-lg px-3 py-2 text-sm font-medium text-fg hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-ring">
          Transcript and AI feedback
        </summary>
        <div className="space-y-3 border-t border-border p-3">
          <label htmlFor={transcriptId} className="block text-sm font-medium text-fg">
            Transcript
          </label>
          <textarea
            id={transcriptId}
            rows={4}
            value={transcriptDraft}
            onChange={(e) => setTranscriptDraft(e.target.value)}
            maxLength={VIDEO_LIMITS.transcript}
            placeholder="No transcript yet. Type or paste what you said to get feedback."
            className={cn(fieldClasses, "border-border")}
          />
          <Button size="sm" onClick={getFeedback} loading={feedback.isPending} disabled={!transcriptDraft.trim()} leftIcon={<Sparkles className="h-4 w-4" aria-hidden />}>
            {video.feedback ? "Refresh feedback" : "Get AI feedback"}
          </Button>
          {video.feedback && <VideoFeedbackCard feedback={video.feedback} onUseScript={onUseScript} />}
        </div>
      </details>
    </motion.li>
  );
}
