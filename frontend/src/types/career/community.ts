export const COMMUNITY_TAGS = ["resume", "interview", "jobs", "referrals", "salary", "learning", "career-switch", "internships", "general"] as const;
export type CommunityTag = (typeof COMMUNITY_TAGS)[number];

export const COMMUNITY_SORTS = ["new", "top", "unanswered"] as const;
export type CommunitySort = (typeof COMMUNITY_SORTS)[number];

export const COMMUNITY_LIMITS = { titleMin: 5, titleMax: 140, bodyMin: 10, bodyMax: 5000, commentMax: 2000, tagsMax: 5, reasonMax: 300 } as const;

export type CommunityPost = {
  id: string;
  title: string;
  body: string;
  tags: CommunityTag[];
  authorName: string;
  isAuthor: boolean;
  upvoteCount: number;
  upvoted: boolean;
  commentCount: number;
  hidden: boolean;
  pinned: boolean;
  reportedByMe: boolean;
  edited: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CommunityComment = {
  id: string;
  postId: string;
  body: string;
  authorName: string;
  isAuthor: boolean;
  upvoteCount: number;
  upvoted: boolean;
  hidden: boolean;
  reportedByMe: boolean;
  createdAt: string;
};

export type CommunityFeedPage = { posts: CommunityPost[]; nextCursor: string | null };
export type CommunityPostDetail = { post: CommunityPost; comments: CommunityComment[] };
export type CommunityFeedParams = { sort: CommunitySort; tag: CommunityTag | null; q: string };
export type PostInput = { title: string; body: string; tags: CommunityTag[] };
export type SuggestedAnswer = { draft: string; meta: { source: "gemini" | "mock"; mockReason: string | null } };
