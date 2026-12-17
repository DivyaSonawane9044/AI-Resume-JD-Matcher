import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Info, Plus, Search } from "lucide-react";
import { Divya } from "../../components/divya/Divya";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { fieldClasses } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { TabPanel, Tabs } from "../../components/ui/Tabs";
import { CommunityPostCard } from "../../components/career/CommunityPostCard";
import { PostEditorDialog } from "../../components/career/PostEditorDialog";
import { TagChips } from "../../components/career/TagChips";
import { useCommunityFeed, useCreatePost, useTogglePostUpvote } from "../../hooks/career/useCommunity";
import { useMe } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { cn } from "../../lib/cn";
import { SORT_LABELS, TAG_LABELS } from "../../lib/career/community";
import { errorMessage } from "../../lib/errors";
import { fadeUp } from "../../lib/motion";
import { COMMUNITY_SORTS, COMMUNITY_TAGS, type CommunitySort, type CommunityTag } from "../../types/career/community";

const DEMO_NOTE = "You're on the shared demo account: you can read and upvote. Create a free account to post and reply.";

export default function Community() {
  const { data: me } = useMe();
  const isDemo = !!me?.isDemo;
  const navigate = useNavigate();
  const toast = useToast();

  const [sort, setSort] = useState<CommunitySort>("new");
  const [tag, setTag] = useState<CommunityTag | null>(null);
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [composing, setComposing] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setQ(search.trim()), 300);
    return () => window.clearTimeout(t);
  }, [search]);

  const feed = useCommunityFeed({ sort, tag, q });
  const upvote = useTogglePostUpvote();
  const create = useCreatePost();
  const posts = feed.data?.pages.flatMap((p) => p.posts) ?? [];
  const filtered = !!tag || !!q || sort === "unanswered";

  const onUpvote = (id: string) =>
    upvote.mutate(id, { onError: (err) => toast(errorMessage(err) ?? "Couldn't save your vote.", "error") });

  const newPostButton = (
    <Button
      leftIcon={<Plus className="h-4 w-4" aria-hidden />}
      onClick={() => setComposing(true)}
      disabled={isDemo}
      title={isDemo ? DEMO_NOTE : undefined}
    >
      New post
    </Button>
  );

  return (
    <Container>
      <PageHeader
        title="Community"
        description="Ask questions and share what worked with other job seekers using this app. Every post here is written by a real member."
        actions={newPostButton}
      />

      {isDemo && (
        <p className="mb-6 flex items-start gap-2 rounded-card border border-border bg-surface-2 p-3 text-sm text-fg-muted" role="note">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {DEMO_NOTE}
        </p>
      )}

      <div className="mb-4 flex flex-col gap-4">
        <div className="relative w-full max-w-md">
          <label htmlFor="community-search" className="sr-only">
            Search posts
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden />
          <input
            id="community-search"
            type="search"
            placeholder="Search posts"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={cn(fieldClasses, "border-border pl-9")}
          />
        </div>
        <TagChips tags={COMMUNITY_TAGS} selected={tag ? [tag] : []} onToggle={(t) => setTag((cur) => (t === cur ? null : t))} label="Filter by tag" allOption />
      </div>

      <Tabs<CommunitySort>
        label="Sort posts"
        idPrefix="community"
        value={sort}
        onChange={setSort}
        className="mb-5"
        tabs={COMMUNITY_SORTS.map((s) => ({ id: s, label: SORT_LABELS[s] }))}
      />

      <TabPanel idPrefix="community" id={sort}>
        <p className="sr-only" aria-live="polite">
          {feed.isSuccess ? `${posts.length} ${posts.length === 1 ? "post" : "posts"} shown` : ""}
        </p>
        {feed.isPending ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
        ) : feed.isError ? (
          <EmptyState
            title="Couldn't load the community"
            description={errorMessage(feed.error) ?? "Please check your connection."}
            action={
              <Button variant="secondary" onClick={() => feed.refetch()}>
                Try again
              </Button>
            }
          />
        ) : posts.length === 0 ? (
          filtered ? (
            <EmptyState
              illustration={<Divya mood="thinking" size={88} />}
              title={sort === "unanswered" && !tag && !q ? "Every question has a reply" : "No posts match"}
              description={
                sort === "unanswered" && !tag && !q
                  ? "Nice work, everyone. Check back later or start a new discussion."
                  : `Nothing found${tag ? ` in ${TAG_LABELS[tag]}` : ""}${q ? ` for "${q}"` : ""}. Try another tag or search.`
              }
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setTag(null);
                    setSearch("");
                    setSort("new");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              illustration={<Divya mood="waving" size={104} />}
              title="No discussions yet"
              description="This board is brand new, so it's quiet. Ask the first question: someone preparing for the same roles may have the answer, and I can help draft replies."
              action={isDemo ? undefined : newPostButton}
            />
          )
        ) : (
          <>
            <ul className="space-y-3">
              <AnimatePresence initial={false}>
                {posts.map((p) => (
                  <motion.li key={p.id} layout="position" variants={fadeUp} initial="initial" animate="animate">
                    <CommunityPostCard post={p} onUpvote={() => onUpvote(p.id)} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {feed.hasNextPage && (
              <div className="mt-6 flex justify-center">
                <Button variant="secondary" loading={feed.isFetchingNextPage} onClick={() => feed.fetchNextPage()}>
                  Load more
                </Button>
              </div>
            )}
          </>
        )}
      </TabPanel>

      <p className="mt-8 text-xs text-fg-subtle">
        Community guidelines: be kind, no spam or self-promotion, and never share personal contact details. Posts or replies reported by 3 members are
        hidden until reviewed.
      </p>

      {composing && (
        <PostEditorDialog
          onClose={() => {
            setComposing(false);
            create.reset();
          }}
          pending={create.isPending}
          error={create.error}
          onSubmit={(input) =>
            create.mutate(input, {
              onSuccess: ({ post }) => {
                setComposing(false);
                toast("Posted");
                void navigate(`/community/${post.id}`);
              },
            })
          }
        />
      )}
    </Container>
  );
}
