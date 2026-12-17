import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  createComment,
  createPost,
  deleteComment,
  deletePost,
  getPost,
  listPosts,
  reportComment,
  reportPost,
  suggest,
  updatePost,
  upvoteComment,
  upvotePost,
} from "../../controllers/career/community.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { aiLimiter } from "../../middleware/rateLimit.js";
import { validateBody } from "../../middleware/validate.js";
import { env } from "../../config/env.js";
import { createCommentSchema, createPostSchema, reportSchema, updatePostSchema } from "../../schemas/career/community.schema.js";

const HOUR = 60 * 60 * 1000;

/** Per-user limits on writing (requireAuth runs first, so req.userId is always set). */
const perUser = (limit: number, what: string, windowMs = HOUR) =>
  rateLimit({
    windowMs,
    limit: env.isTest ? 1000 : limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => `community:${req.userId}`,
    message: { error: { code: "RATE_LIMITED", message: `You've posted a lot of ${what} recently. Please take a break and try again later.` } },
  });

const postLimiter = perUser(5, "posts");
const commentLimiter = perUser(30, "replies");
const reportLimiter = perUser(20, "reports");
const voteLimiter = perUser(120, "votes", 10 * 60 * 1000);
const editLimiter = perUser(60, "edits");

/** Community discussion board. Mounted at /api/community. */
export const communityRouter = Router();

communityRouter.use(requireAuth);
communityRouter.get("/posts", listPosts);
communityRouter.post("/posts", postLimiter, validateBody(createPostSchema), createPost);
communityRouter.get("/posts/:id", getPost);
communityRouter.patch("/posts/:id", editLimiter, validateBody(updatePostSchema), updatePost);
communityRouter.delete("/posts/:id", deletePost);
communityRouter.post("/posts/:id/upvote", voteLimiter, upvotePost);
communityRouter.post("/posts/:id/comments", commentLimiter, validateBody(createCommentSchema), createComment);
communityRouter.post("/posts/:id/report", reportLimiter, validateBody(reportSchema), reportPost);
communityRouter.post("/posts/:id/suggest", aiLimiter, suggest);
communityRouter.post("/comments/:id/upvote", voteLimiter, upvoteComment);
communityRouter.delete("/comments/:id", deleteComment);
communityRouter.post("/comments/:id/report", reportLimiter, validateBody(reportSchema), reportComment);
