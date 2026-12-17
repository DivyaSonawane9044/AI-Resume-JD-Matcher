import { Link } from "react-router";
import { MessageSquare, Pin } from "lucide-react";
import { Badge } from "../ui/Badge";
import { UpvoteButton } from "./UpvoteButton";
import { TAG_LABELS, excerpt, timeAgo } from "../../lib/career/community";
import type { CommunityPost } from "../../types/career/community";

/** Feed item. The title is the link; the upvote button sits outside it so both are separate tab stops. */
export function CommunityPostCard({ post, onUpvote }: { post: CommunityPost; onUpvote: () => void }) {
  return (
    <article className="flex gap-3 rounded-card border border-border bg-surface p-4 shadow-card sm:gap-4 sm:p-5" aria-labelledby={`post-${post.id}-title`}>
      <div className="pt-0.5">
        <UpvoteButton count={post.upvoteCount} pressed={post.upvoted} onToggle={onUpvote} label={post.title} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {post.pinned && (
            <Badge tone="accent">
              <Pin className="h-3 w-3" aria-hidden /> Pinned
            </Badge>
          )}
          {post.tags.map((t) => (
            <Badge key={t}>{TAG_LABELS[t]}</Badge>
          ))}
        </div>
        <h2 id={`post-${post.id}-title`} className="mt-2 break-words text-base font-semibold leading-snug text-fg">
          <Link to={`/community/${post.id}`} className="rounded hover:text-accent-text focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20">
            {post.title}
          </Link>
        </h2>
        <p className="mt-1 break-words text-sm text-fg-muted">{excerpt(post.body)}</p>
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-subtle">
          <span>
            {post.isAuthor ? "You" : post.authorName} · <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageSquare className="h-3.5 w-3.5" aria-hidden />
            {post.commentCount === 0 ? "No replies yet" : `${post.commentCount} ${post.commentCount === 1 ? "reply" : "replies"}`}
          </span>
        </p>
      </div>
    </article>
  );
}
