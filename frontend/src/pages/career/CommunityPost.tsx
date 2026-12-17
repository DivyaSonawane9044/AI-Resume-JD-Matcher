import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, EyeOff, Info, Pencil, Sparkles, Trash2 } from "lucide-react";
import { Divya } from "../../components/divya/Divya";
import { Container } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { Markdown } from "../../components/chat/Markdown";
import { PostEditorDialog } from "../../components/career/PostEditorDialog";
import { ReportMenu } from "../../components/career/ReportMenu";
import { TextArea } from "../../components/career/TextArea";
import { UpvoteButton } from "../../components/career/UpvoteButton";
import {
  useAddComment,
  useCommunityPost,
  useDeleteComment,
  useDeletePost,
  useReport,
  useSuggestAnswer,
  useToggleCommentUpvote,
  useTogglePostUpvote,
  useUpdatePost,
} from "../../hooks/career/useCommunity";
import { useMe } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { ApiError } from "../../lib/api";
import { TAG_LABELS, timeAgo } from "../../lib/career/community";
import { errorMessage, fieldErrors } from "../../lib/errors";
import { COMMUNITY_LIMITS as L, type CommunityComment } from "../../types/career/community";

function DeleteControl({ onConfirm, pending, what }: { onConfirm: () => void; pending: boolean; what: string }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden />} onClick={() => setConfirming(true)}>
        Delete
      </Button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-xs text-fg-muted" role="group" aria-label={`Confirm deleting this ${what}`}>
      Delete this {what}?
      <Button variant="danger" size="sm" className="h-8 px-2 text-xs" loading={pending} onClick={onConfirm} autoFocus>
        Yes, delete
      </Button>
      <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => setConfirming(false)}>
        Keep
      </Button>
    </span>
  );
}

function CommentItem({ c, postId }: { c: CommunityComment; postId: string }) {
  const upvote = useToggleCommentUpvote(postId);
  const del = useDeleteComment(postId);
  const report = useReport("comments", postId);
  const toast = useToast();
  return (
    <li className="rounded-card border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          <span className="font-medium text-fg">{c.isAuthor ? "You" : c.authorName}</span>{" "}
          <span className="text-fg-subtle">
            · <time dateTime={c.createdAt}>{timeAgo(c.createdAt)}</time>
          </span>
        </p>
        {c.hidden && (
          <Badge tone="warning">
            <EyeOff className="h-3 w-3" aria-hidden /> Hidden after reports
          </Badge>
        )}
      </div>
      <div className="mt-2 break-words text-sm text-fg">
        <Markdown text={c.body} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1">
        <UpvoteButton
          size="sm"
          count={c.upvoteCount}
          pressed={c.upvoted}
          onToggle={() => upvote.mutate(c.id, { onError: (e) => toast(errorMessage(e) ?? "Couldn't save your vote.", "error") })}
          label={`reply by ${c.authorName}`}
          disabled={c.hidden}
        />
        {c.isAuthor ? (
          <DeleteControl what="reply" pending={del.isPending} onConfirm={() => del.mutate(c.id, { onSuccess: () => toast("Reply deleted") })} />
        ) : (
          <ReportMenu
            what="reply"
            reported={c.reportedByMe}
            pending={report.isPending}
            onReport={(reason) =>
              report.mutate(
                { id: c.id, reason },
                { onSuccess: () => toast("Thanks. We'll take a look."), onError: (e) => toast(errorMessage(e) ?? "Couldn't send the report.", "error") },
              )
            }
          />
        )}
      </div>
    </li>
  );
}

export default function CommunityPost() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: me } = useMe();
  const isDemo = !!me?.isDemo;
  const { data, isPending, isError, error, refetch } = useCommunityPost(id);

  const upvote = useTogglePostUpvote();
  const update = useUpdatePost(id);
  const del = useDeletePost();
  const report = useReport("posts", id);
  const addComment = useAddComment(id);
  const suggest = useSuggestAnswer(id);

  const [editing, setEditing] = useState(false);
  const [reply, setReply] = useState("");
  const [fromDivya, setFromDivya] = useState(false);
  const replyRef = useRef<HTMLDivElement>(null);

  if (isPending) {
    return (
      <Container className="max-w-3xl">
        <Skeleton className="mb-4 h-8 w-2/3" />
        <Skeleton className="h-48 w-full" />
      </Container>
    );
  }
  if (isError || !data) {
    const missing = error instanceof ApiError && error.status === 404;
    return (
      <Container className="max-w-3xl">
        <EmptyState
          illustration={<Divya mood="thinking" size={88} />}
          title={missing ? "This post isn't available" : "Couldn't load this post"}
          description={missing ? "It may have been deleted by its author or hidden after reports." : (errorMessage(error) ?? "Please check your connection.")}
          action={
            missing ? (
              <Link to="/community" className="text-sm font-medium text-accent-text underline-offset-4 hover:underline">
                Back to Community
              </Link>
            ) : (
              <Button variant="secondary" onClick={() => refetch()}>
                Try again
              </Button>
            )
          }
        />
      </Container>
    );
  }

  const { post, comments } = data;
  const replyErrors = fieldErrors(addComment.error);

  function submitReply(e: FormEvent) {
    e.preventDefault();
    if (!reply.trim()) return;
    addComment.mutate(reply.trim(), {
      onSuccess: () => {
        setReply("");
        setFromDivya(false);
        toast("Reply posted");
      },
    });
  }

  function askDivya() {
    suggest.mutate(undefined, {
      onSuccess: ({ draft }) => {
        setReply(draft);
        setFromDivya(true);
        replyRef.current?.querySelector("textarea")?.focus();
      },
      onError: (e) => toast(errorMessage(e) ?? "Divya couldn't draft a reply right now.", "error"),
    });
  }

  return (
    <Container className="max-w-3xl">
      <Link
        to="/community"
        className="mb-6 inline-flex items-center gap-1.5 rounded text-sm font-medium text-fg-muted hover:text-fg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Community
      </Link>

      <article aria-labelledby="post-title" className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-6">
        {post.hidden && (
          <p className="mb-4 flex items-start gap-2 rounded-lg bg-warning-soft p-3 text-sm text-warning" role="note">
            <EyeOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            This post was reported by several members and is hidden from everyone else until it's reviewed. Only you can see it.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {post.tags.map((t) => (
            <Badge key={t}>{TAG_LABELS[t]}</Badge>
          ))}
        </div>
        <h1 id="post-title" className="mt-3 break-words text-xl font-semibold tracking-tight text-fg sm:text-2xl">
          {post.title}
        </h1>
        <p className="mt-1 text-sm text-fg-subtle">
          {post.isAuthor ? "You" : post.authorName} · <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
          {post.edited && " · edited"}
        </p>
        <div className="mt-4 break-words text-fg">
          <Markdown text={post.body} />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-1 border-t border-border pt-4">
          <UpvoteButton
            count={post.upvoteCount}
            pressed={post.upvoted}
            onToggle={() => upvote.mutate(post.id, { onError: (e) => toast(errorMessage(e) ?? "Couldn't save your vote.", "error") })}
            label={post.title}
            disabled={post.hidden}
          />
          {post.isAuthor ? (
            <>
              <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden />} onClick={() => setEditing(true)}>
                Edit
              </Button>
              <DeleteControl
                what="post"
                pending={del.isPending}
                onConfirm={() =>
                  del.mutate(post.id, {
                    onSuccess: () => {
                      toast("Post deleted");
                      void navigate("/community");
                    },
                  })
                }
              />
            </>
          ) : (
            <ReportMenu
              what="post"
              reported={post.reportedByMe}
              pending={report.isPending}
              onReport={(reason) =>
                report.mutate(
                  { id: post.id, reason },
                  { onSuccess: () => toast("Thanks. We'll take a look."), onError: (e) => toast(errorMessage(e) ?? "Couldn't send the report.", "error") },
                )
              }
            />
          )}
        </div>
      </article>

      <section aria-labelledby="replies-heading" className="mt-8">
        <h2 id="replies-heading" className="mb-3 text-lg font-semibold text-fg">
          {comments.length === 0 ? "No replies yet" : `${comments.length} ${comments.length === 1 ? "reply" : "replies"}`}
        </h2>
        {comments.length > 0 && (
          <ul className="space-y-3">
            {comments.map((c) => (
              <CommentItem key={c.id} c={c} postId={post.id} />
            ))}
          </ul>
        )}

        {isDemo ? (
          <p className="mt-5 flex items-start gap-2 rounded-card border border-border bg-surface-2 p-3 text-sm text-fg-muted" role="note">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            You're on the shared demo account, so replying is turned off. Create a free account to join the conversation.
          </p>
        ) : post.hidden ? null : (
          <form onSubmit={submitReply} noValidate className="mt-5 rounded-card border border-border bg-surface p-4 sm:p-5" aria-label="Write a reply">
            {comments.length === 0 && !post.isAuthor && (
              <div className="mb-4 flex flex-col gap-3 rounded-lg bg-accent-soft p-3 sm:flex-row sm:items-center">
                <Divya mood={suggest.isPending ? "thinking" : "idle"} size={44} decorative />
                <p className="flex-1 text-sm text-fg">Not sure where to start? I can draft a reply for you to edit before posting.</p>
                <Button variant="secondary" size="sm" loading={suggest.isPending} leftIcon={<Sparkles className="h-4 w-4" aria-hidden />} onClick={askDivya}>
                  Ask Divya to suggest an answer
                </Button>
              </div>
            )}
            <div ref={replyRef}>
              <TextArea
                id="community-reply"
                label="Your reply"
                value={reply}
                onChange={(v) => setReply(v)}
                rows={5}
                max={L.commentMax}
                error={replyErrors.body}
                help={fromDivya ? "Draft from Divya: check it, add your own experience, then post it under your name." : "Supports **bold** and - bullet lists."}
              />
            </div>
            {reply.trim() && (
              <div className="mt-3 rounded-lg border border-dashed border-border-strong bg-surface-2 p-3 text-sm" aria-label="Reply preview">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle">Preview</p>
                <div className="break-words">
                  <Markdown text={reply} />
                </div>
              </div>
            )}
            {addComment.isError && !replyErrors.body && (
              <p className="mt-2 text-sm text-danger" role="alert">
                {errorMessage(addComment.error)}
              </p>
            )}
            <div className="mt-4 flex justify-end">
              <Button type="submit" loading={addComment.isPending} disabled={!reply.trim()}>
                Post reply
              </Button>
            </div>
          </form>
        )}
      </section>

      {editing && (
        <PostEditorDialog
          post={post}
          onClose={() => {
            setEditing(false);
            update.reset();
          }}
          pending={update.isPending}
          error={update.error}
          onSubmit={(input) => update.mutate(input, { onSuccess: () => (setEditing(false), toast("Post updated")) })}
        />
      )}
    </Container>
  );
}
