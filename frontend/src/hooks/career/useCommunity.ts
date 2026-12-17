import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type {
  CommunityComment,
  CommunityFeedPage,
  CommunityFeedParams,
  CommunityPost,
  CommunityPostDetail,
  PostInput,
  SuggestedAnswer,
} from "../../types/career/community";

export const communityKeys = {
  all: ["community"] as const,
  feeds: () => [...communityKeys.all, "feed"] as const,
  feed: (p: CommunityFeedParams) => [...communityKeys.feeds(), p] as const,
  post: (id: string) => [...communityKeys.all, "post", id] as const,
};

function feedPath({ sort, tag, q }: CommunityFeedParams, cursor?: string | null) {
  const qs = new URLSearchParams({ sort, limit: "20" });
  if (tag) qs.set("tag", tag);
  if (q.trim()) qs.set("q", q.trim());
  if (cursor) qs.set("cursor", cursor);
  return `/community/posts?${qs}`;
}

export function useCommunityFeed(params: CommunityFeedParams) {
  return useInfiniteQuery({
    queryKey: communityKeys.feed(params),
    queryFn: ({ pageParam }) => api<CommunityFeedPage>(feedPath(params, pageParam)),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useCommunityPost(id: string) {
  return useQuery({ queryKey: communityKeys.post(id), queryFn: () => api<CommunityPostDetail>(`/community/posts/${id}`) });
}

type Feed = InfiniteData<CommunityFeedPage, string | null>;

/** Applies a change to one post wherever it is cached (every feed page and its detail view). */
function usePatchPostEverywhere() {
  const qc = useQueryClient();
  return (id: string, patch: (p: CommunityPost) => CommunityPost) => {
    qc.setQueriesData<Feed>({ queryKey: communityKeys.feeds() }, (old) =>
      old ? { ...old, pages: old.pages.map((pg) => ({ ...pg, posts: pg.posts.map((p) => (p.id === id ? patch(p) : p)) })) } : old,
    );
    qc.setQueryData<CommunityPostDetail>(communityKeys.post(id), (old) => (old ? { ...old, post: patch(old.post) } : old));
  };
}

const flip = (p: CommunityPost): CommunityPost => ({ ...p, upvoted: !p.upvoted, upvoteCount: Math.max(0, p.upvoteCount + (p.upvoted ? -1 : 1)) });

/** Optimistic upvote toggle; the server's answer then replaces the guess. */
export function useTogglePostUpvote() {
  const qc = useQueryClient();
  const patchEverywhere = usePatchPostEverywhere();
  return useMutation({
    mutationFn: (id: string) => api<{ post: CommunityPost }>(`/community/posts/${id}/upvote`, { method: "POST" }),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: communityKeys.all });
      patchEverywhere(id, flip);
    },
    onError: (_e, id) => patchEverywhere(id, flip),
    onSuccess: ({ post }) => patchEverywhere(post.id, (p) => ({ ...p, upvoted: post.upvoted, upvoteCount: post.upvoteCount })),
  });
}

export function useToggleCommentUpvote(postId: string) {
  const qc = useQueryClient();
  const set = (commentId: string, fn: (c: CommunityComment) => CommunityComment) =>
    qc.setQueryData<CommunityPostDetail>(communityKeys.post(postId), (old) =>
      old ? { ...old, comments: old.comments.map((c) => (c.id === commentId ? fn(c) : c)) } : old,
    );
  const flipC = (c: CommunityComment) => ({ ...c, upvoted: !c.upvoted, upvoteCount: Math.max(0, c.upvoteCount + (c.upvoted ? -1 : 1)) });
  return useMutation({
    mutationFn: (commentId: string) => api<{ comment: CommunityComment }>(`/community/comments/${commentId}/upvote`, { method: "POST" }),
    onMutate: (commentId) => set(commentId, flipC),
    onError: (_e, commentId) => set(commentId, flipC),
    onSuccess: ({ comment }) => set(comment.id, (c) => ({ ...c, upvoted: comment.upvoted, upvoteCount: comment.upvoteCount })),
  });
}

export function useCreatePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PostInput) => api<{ post: CommunityPost }>("/community/posts", { method: "POST", body: input }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: communityKeys.feeds() }),
  });
}

export function useUpdatePost(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<PostInput>) => api<{ post: CommunityPost }>(`/community/posts/${id}`, { method: "PATCH", body: input }),
    onSuccess: ({ post }) => {
      qc.setQueryData<CommunityPostDetail>(communityKeys.post(id), (old) => (old ? { ...old, post } : old));
      void qc.invalidateQueries({ queryKey: communityKeys.feeds() });
    },
  });
}

export function useDeletePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/community/posts/${id}`, { method: "DELETE" }),
    onSuccess: (_d, id) => {
      qc.removeQueries({ queryKey: communityKeys.post(id) });
      void qc.invalidateQueries({ queryKey: communityKeys.feeds() });
    },
  });
}

export function useAddComment(postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api<{ comment: CommunityComment }>(`/community/posts/${postId}/comments`, { method: "POST", body: { body } }),
    onSuccess: ({ comment }) => {
      qc.setQueryData<CommunityPostDetail>(communityKeys.post(postId), (old) =>
        old ? { post: { ...old.post, commentCount: old.post.commentCount + 1 }, comments: [...old.comments, comment] } : old,
      );
      void qc.invalidateQueries({ queryKey: communityKeys.feeds() });
    },
  });
}

export function useDeleteComment(postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) => api<void>(`/community/comments/${commentId}`, { method: "DELETE" }),
    onSuccess: (_d, commentId) => {
      qc.setQueryData<CommunityPostDetail>(communityKeys.post(postId), (old) =>
        old
          ? { post: { ...old.post, commentCount: Math.max(0, old.post.commentCount - 1) }, comments: old.comments.filter((c) => c.id !== commentId) }
          : old,
      );
      void qc.invalidateQueries({ queryKey: communityKeys.feeds() });
    },
  });
}

export function useReport(kind: "posts" | "comments", postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api<{ reported: boolean; hidden: boolean }>(`/community/${kind}/${id}/report`, { method: "POST", body: { reason } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: communityKeys.post(postId) });
      void qc.invalidateQueries({ queryKey: communityKeys.feeds() });
    },
  });
}

/** Divya's draft reply. Returned for the user to edit; never posted automatically. */
export function useSuggestAnswer(postId: string) {
  return useMutation({ mutationFn: () => api<SuggestedAnswer>(`/community/posts/${postId}/suggest`, { method: "POST" }) });
}
