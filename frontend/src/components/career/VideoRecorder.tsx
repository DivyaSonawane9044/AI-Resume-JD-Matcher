import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Circle, FileVideo, Mic, RotateCcw, Square, Upload, VideoOff } from "lucide-react";
import { Button } from "../ui/Button";
import { Input, fieldClasses } from "../ui/Input";
import { FormAlert } from "../ui/Alert";
import { cn } from "../../lib/cn";
import { ApiError } from "../../lib/api";
import { extensionFor, formatClock, readVideoDuration, validateVideoFile } from "../../lib/career/mediaRecorder";
import { formatBytes } from "../../lib/career/documents";
import { useVideoRecorder } from "../../hooks/career/useVideoRecorder";
import { useUploadVideoResume } from "../../hooks/career/useVideoResumes";
import { useToast } from "../../hooks/useToast";
import { VIDEO_LIMITS } from "../../types/career/videoResume";

type Pending = { blob: Blob; filename: string; url: string; durationSec: number | null; fromFile: boolean };

/**
 * Record a 30–120 second intro (camera + mic) or pick an existing file, preview it, then save.
 * Everything is feature-detected: without MediaRecorder only the file upload is offered.
 */
export function VideoRecorder({ disabled = false }: { disabled?: boolean }) {
  const [liveTranscript, setLiveTranscript] = useState(true);
  const rec = useVideoRecorder({ liveTranscript });
  const upload = useUploadVideoResume();
  const toast = useToast();
  const liveRef = useRef<HTMLVideoElement>(null);
  const fileInputId = useId();
  const transcriptId = useId();
  const [file, setFile] = useState<Pending | null>(null);
  const [title, setTitle] = useState("");
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Attach the live camera stream to the preview element.
  useEffect(() => {
    if (liveRef.current) liveRef.current.srcObject = rec.stream;
  }, [rec.stream, rec.phase]);

  // When a take finishes, copy its transcript into the editable field (adjust state during render).
  const [seenTake, setSeenTake] = useState<string | null>(null);
  if (rec.recording && rec.recording.url !== seenTake) {
    setSeenTake(rec.recording.url);
    setTranscript(rec.recording.transcript);
  }

  // Free the picked file's object URL.
  useEffect(() => () => (file ? URL.revokeObjectURL(file.url) : undefined), [file]);

  const pending: Pending | null = file ?? (rec.recording ? { blob: rec.recording.blob, filename: `video-intro.${extensionFor(rec.recording.mimeType)}`, url: rec.recording.url, durationSec: rec.recording.durationSec, fromFile: false } : null);
  const tooShort = !!pending && !pending.fromFile && (pending.durationSec ?? 0) < VIDEO_LIMITS.minSec;
  const tooBig = !!pending && pending.blob.size > VIDEO_LIMITS.maxBytes;
  const live = rec.phase === "ready" || rec.phase === "countdown" || rec.phase === "recording" || rec.phase === "starting";
  const remaining = Math.max(0, VIDEO_LIMITS.maxSec - rec.elapsed);

  async function pickFile(f: File | null) {
    setError(null);
    if (!f) return;
    const problem = validateVideoFile(f);
    if (problem) return setError(problem);
    const durationSec = await readVideoDuration(f);
    if (durationSec !== null && durationSec > VIDEO_LIMITS.maxSec + 5) return setError(`That video is ${Math.round(durationSec)} seconds long. Keep it under ${VIDEO_LIMITS.maxSec} seconds.`);
    rec.reset();
    setFile({ blob: f, filename: f.name, url: URL.createObjectURL(f), durationSec, fromFile: true });
    setTranscript("");
  }

  function discard() {
    const wasFile = !!file;
    setFile(null);
    setTranscript("");
    setError(null);
    if (!wasFile) void rec.reRecord();
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (!pending || tooShort || tooBig) return;
    setError(null);
    upload.mutate(
      { blob: pending.blob, filename: pending.filename, title: title.trim() || undefined, transcript: transcript.trim() || undefined, durationSec: pending.durationSec },
      {
        onSuccess: () => {
          toast("Video saved. It's private until you share it.", "success");
          setFile(null);
          setTitle("");
          setTranscript("");
          rec.reset();
        },
        onError: (err) => setError(err instanceof ApiError ? err.message : "Upload failed. Please try again."),
      },
    );
  }

  if (disabled) {
    return (
      <p className="rounded-lg bg-surface-2 px-4 py-3 text-sm text-fg-muted">
        You have {VIDEO_LIMITS.maxPerUser} videos, the maximum. Delete one below to record another.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <FormAlert message={error ?? rec.error} />

      {/* Stage: live camera, countdown, or the recorded preview */}
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-surface-2">
        {pending ? (
          <video key={pending.url} src={pending.url} controls playsInline className="h-full w-full bg-fg/90 object-contain" aria-label="Preview of your video" />
        ) : live ? (
          <video ref={liveRef} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" aria-label="Live camera preview" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
            <VideoOff className="h-8 w-8 text-fg-subtle" aria-hidden />
            <p className="text-sm text-fg-muted">{rec.support.ok ? "Camera is off" : rec.support.reason}</p>
          </div>
        )}

        <AnimatePresence>
          {rec.phase === "countdown" && rec.countdown > 0 && (
            <motion.div
              key={rec.countdown}
              initial={{ opacity: 0, scale: 1.4 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.3 }}
              className="absolute inset-0 flex items-center justify-center bg-fg/30"
            >
              <span className="text-7xl font-bold text-accent-fg drop-shadow-lg" aria-hidden>
                {rec.countdown}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {rec.phase === "recording" && (
          <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-surface/90 px-3 py-1 text-sm font-medium text-fg shadow-sm">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger motion-reduce:animate-none" aria-hidden />
            <span className="tabular-nums">{formatClock(rec.elapsed)}</span>
            <span className="hidden text-fg-muted sm:inline">/ {formatClock(VIDEO_LIMITS.maxSec)}</span>
          </div>
        )}
      </div>

      {/* Screen-reader announcements for the countdown and recording state */}
      <p className="sr-only" aria-live="assertive">
        {rec.phase === "countdown" && rec.countdown > 0 ? `Recording in ${rec.countdown}` : rec.phase === "recording" ? "Recording" : rec.phase === "recorded" ? "Recording stopped" : ""}
      </p>

      {rec.phase === "recording" && (
        <div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div className="h-full bg-accent transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${Math.min(100, (rec.elapsed / VIDEO_LIMITS.maxSec) * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-fg-muted">
            {rec.elapsed < VIDEO_LIMITS.minSec ? `Keep going: at least ${VIDEO_LIMITS.minSec - Math.floor(rec.elapsed)}s more.` : `Stops automatically in ${Math.ceil(remaining)}s.`}
          </p>
        </div>
      )}

      {/* Controls */}
      {!pending && (
        <div className="flex flex-wrap items-center gap-2">
          {rec.support.ok && (rec.phase === "idle" || rec.phase === "starting") && (
            <Button onClick={rec.openCamera} loading={rec.phase === "starting"} leftIcon={<Camera className="h-4 w-4" aria-hidden />}>
              Turn on camera
            </Button>
          )}
          {rec.phase === "ready" && (
            <>
              <Button onClick={rec.record} leftIcon={<Circle className="h-4 w-4 fill-current" aria-hidden />}>
                Start recording
              </Button>
              <Button variant="ghost" onClick={rec.closeCamera}>
                Turn off camera
              </Button>
            </>
          )}
          {rec.phase === "countdown" && (
            <Button variant="secondary" onClick={rec.cancelCountdown}>
              Cancel
            </Button>
          )}
          {rec.phase === "recording" && (
            <Button variant="danger" onClick={rec.stop} leftIcon={<Square className="h-4 w-4 fill-current" aria-hidden />}>
              Stop
            </Button>
          )}
          {rec.phase !== "recording" && rec.phase !== "countdown" && (
            <>
              <input id={fileInputId} type="file" accept="video/webm,video/mp4,.webm,.mp4" className="peer sr-only" onChange={(e) => {
                void pickFile(e.target.files?.[0] ?? null);
                e.target.value = "";
              }} />
              <label
                htmlFor={fileInputId}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-medium text-fg shadow-sm transition-colors hover:bg-surface-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"
              >
                <Upload className="h-4 w-4" aria-hidden />
                Upload a file
              </label>
            </>
          )}
        </div>
      )}

      {rec.support.ok && !pending && rec.phase !== "recording" && (
        <label className="flex items-center gap-2 text-sm text-fg-muted">
          <input type="checkbox" checked={liveTranscript && rec.speechSupported} disabled={!rec.speechSupported} onChange={(e) => setLiveTranscript(e.target.checked)} className="h-4 w-4 accent-accent" />
          <Mic className="h-4 w-4" aria-hidden />
          {rec.speechSupported ? "Capture a live transcript while recording (for AI feedback)" : "Live transcript isn't supported in this browser; you can type one after recording."}
        </label>
      )}

      {rec.phase === "recording" && liveTranscript && rec.speechSupported && (
        <p className="line-clamp-3 rounded-lg bg-surface-2 px-3 py-2 text-sm text-fg-muted" aria-live="off">
          {rec.transcript} <span className="text-fg-subtle">{rec.interim}</span>
          {!rec.transcript && !rec.interim && "Listening…"}
        </p>
      )}
      {rec.speechError && rec.phase === "recording" && <p className="text-xs text-warning">{rec.speechError}</p>}

      {/* Save form */}
      {pending && (
        <form onSubmit={save} className="space-y-4" noValidate>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
            <FileVideo className="h-4 w-4" aria-hidden />
            <span>{pending.durationSec ? formatClock(pending.durationSec) : "Length unknown"}</span>
            <span>{formatBytes(pending.blob.size)}</span>
          </p>
          {tooShort && <p className="text-sm text-warning">That take is under {VIDEO_LIMITS.minSec} seconds. Record again and aim for 60–90 seconds.</p>}
          {tooBig && <p className="text-sm text-danger">That video is larger than 40 MB.</p>}
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={VIDEO_LIMITS.title} placeholder="My video intro" />
          <div>
            <label htmlFor={transcriptId} className="mb-1.5 block text-sm font-medium text-fg">
              Transcript (optional, used for AI feedback)
            </label>
            <textarea
              id={transcriptId}
              rows={4}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              maxLength={VIDEO_LIMITS.transcript}
              placeholder="What you said in the video"
              className={cn(fieldClasses, "border-border")}
            />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={discard} disabled={upload.isPending} leftIcon={<RotateCcw className="h-4 w-4" aria-hidden />}>
              {pending.fromFile ? "Choose another" : "Re-record"}
            </Button>
            <Button type="submit" loading={upload.isPending} disabled={tooShort || tooBig} leftIcon={<Upload className="h-4 w-4" aria-hidden />}>
              Save video
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
