import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Clapperboard } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { Teleprompter } from "../../components/career/Teleprompter";
import { VideoRecorder } from "../../components/career/VideoRecorder";
import { VideoResumeItem } from "../../components/career/VideoResumeItem";
import { VaultConfirmDialog } from "../../components/career/VaultDialogs";
import { useDeleteVideoResume, useVideoResumes } from "../../hooks/career/useVideoResumes";
import { useProfile } from "../../hooks/useProfile";
import { useToast } from "../../hooks/useToast";
import { ApiError } from "../../lib/api";
import { draftScriptFromProfile } from "../../lib/career/videoScript";
import { VIDEO_LIMITS, type VideoResume as Video } from "../../types/career/videoResume";

export default function VideoResume() {
  const videos = useVideoResumes();
  const profile = useProfile();
  const del = useDeleteVideoResume();
  const toast = useToast();
  const [deleting, setDeleting] = useState<Video | null>(null);
  const [chosenScript, setChosenScript] = useState<string | null>(null);

  const list = videos.data ?? [];
  const withFeedback = list.find((v) => v.isPrimary && v.feedback) ?? list.find((v) => v.feedback);
  const script = chosenScript ?? withFeedback?.feedback?.suggestedScript ?? draftScriptFromProfile(profile.data?.profile);
  const scriptNote = chosenScript || withFeedback ? "Suggested from your profile by the feedback coach." : "A starter script from your profile. Get AI feedback on a video for a tailored one.";
  const atLimit = list.length >= VIDEO_LIMITS.maxPerUser;

  function confirmDelete() {
    if (!deleting) return;
    del.mutate(deleting.id, {
      onSuccess: () => {
        setDeleting(null);
        toast("Video deleted.", "success");
      },
      onError: (err) => {
        setDeleting(null);
        toast(err instanceof ApiError ? err.message : "Couldn't delete the video.", "error");
      },
    });
  }

  return (
    <Container>
      <PageHeader
        title="Video resume"
        description="Record a 30–120 second introduction, get feedback on your pace, clarity and filler words, and share it with a private link when you're ready."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="min-w-0 p-4 sm:p-6">
          <CardTitle>Record or upload</CardTitle>
          <CardDescription>
            WebM or MP4, up to 40 MB. Aim for 60–90 seconds. Videos are private until you turn on sharing.
          </CardDescription>
          <div className="mt-4">{videos.isPending ? <Skeleton className="aspect-video w-full rounded-xl" /> : <VideoRecorder disabled={atLimit} />}</div>
        </Card>
        <Teleprompter script={script} note={scriptNote} />
      </div>

      <section aria-labelledby="saved-videos" className="mt-10">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 id="saved-videos" className="text-lg font-semibold text-fg">
            Your videos
          </h2>
          {videos.data && (
            <span className="text-sm tabular-nums text-fg-muted">
              {list.length} of {VIDEO_LIMITS.maxPerUser}
            </span>
          )}
        </div>
        {videos.isPending ? (
          <Skeleton className="h-48 rounded-card" />
        ) : videos.isError ? (
          <div className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface p-5 text-sm text-fg-muted">
            Couldn't load your videos.
            <Button variant="secondary" size="sm" onClick={() => videos.refetch()}>
              Try again
            </Button>
          </div>
        ) : list.length === 0 ? (
          <EmptyState
            illustration={
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent-text">
                <Clapperboard className="h-7 w-7" aria-hidden />
              </span>
            }
            title="No videos yet"
            description="Record your first intro above. Read from the teleprompter, look at the lens, and smile."
          />
        ) : (
          <ul className="space-y-4">
            <AnimatePresence initial={false}>
              {list.map((v) => (
                <VideoResumeItem key={v.id} video={v} onDelete={setDeleting} onUseScript={setChosenScript} />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>

      <AnimatePresence>
        {deleting && (
          <VaultConfirmDialog
            title="Delete this video?"
            description={
              <>
                <span className="font-medium text-fg">{deleting.title}</span> and its share link will be removed permanently.
              </>
            }
            confirmLabel="Delete video"
            busy={del.isPending}
            onCancel={() => setDeleting(null)}
            onConfirm={confirmDelete}
          />
        )}
      </AnimatePresence>
    </Container>
  );
}
