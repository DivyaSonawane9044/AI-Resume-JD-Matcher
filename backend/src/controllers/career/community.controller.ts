import type { Request, Response } from "express";
import { Types } from "mongoose";
import { CommunityPostModel, type CommunityTag } from "../../models/career/CommunityPost.js";
import { CommunityCommentModel } from "../../models/career/CommunityComment.js";
import { listPostsQuerySchema, type CreatePostInput, type UpdatePostInput } from "../../schemas/career/community.schema.js";
import {
  addReport,
  assertCanPost,
  authorLabel,
  decodeCursor,
  encodeCursor,
  escapeRegex,
  loadActor,
  suggestAnswer,
  toCommentDTO,
  toObjectId,
  togglePostOrComment,
  toPostDTO,
} from "../../services/career/community.service.js";
import { AppError } from "../../utils/AppError.js";

/** GET /posts?sort=new|top|unanswered&tag=&q=&cursor=&limit= (hidden posts never listed). */
export async function listPosts(req: Request, res: Response) {
  const { sort, tag, q, cursor: rawCursor, limit } = listPostsQuerySchema.parse(req.query);
  const and: Record<string, unknown>[] = [{ hidden: false }];
  if (tag) and.push({ tags: tag });
  if (sort === "unanswered") and.push({ commentCount: 0 });
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    and.push({ $or: [{ title: rx }, { body: rx }] });
  }

  const cursor = decodeCursor(rawCursor);
  if (rawCursor && !cursor) throw AppError.badRequest("That page link has expired. Reload the feed.");
  if (cursor) {
    const id = new Types.ObjectId(cursor.id);
    if (sort === "top") {
      const n = cursor.n ?? 0;
      and.push({ $or: [{ upvoteCount: { $lt: n } }, { upvoteCount: n, _id: { $lt: id } }] });
    } else {
      and.push({ _id: { $lt: id } });
    }
  }

  const order: Record<string, 1 | -1> = sort === "top" ? { upvoteCount: -1, _id: -1 } : { _id: -1 };
  const docs = await CommunityPostModel.find({ $and: and }).sort(order).limit(limit + 1).lean();
  const page = docs.slice(0, limit);
  const last = page[page.length - 1];
  const nextCursor =
    docs.length > limit && last ? encodeCursor(sort === "top" ? { id: String(last._id), n: last.upvoteCount ?? 0 } : { id: String(last._id) }) : null;

  res.json({ posts: page.map((p) => toPostDTO(p, req.userId!)), nextCursor });
}

export async function createPost(req: Request, res: Response) {
  const actor = await loadActor(req.userId!);
  assertCanPost(actor);
  const input = req.body as CreatePostInput;
  const post = await CommunityPostModel.create({
    userId: actor.id,
    authorName: authorLabel(actor.name),
    title: input.title,
    body: input.body,
    tags: input.tags?.length ? input.tags : ["general"],
  });
  res.status(201).json({ post: toPostDTO(post.toObject(), actor.id) });
}

/** Hidden posts are visible only to their author (with a notice), so they know why it vanished. */
async function findVisiblePost(req: Request) {
  const post = await CommunityPostModel.findById(toObjectId(req.params.id as string)).lean();
  if (!post || (post.hidden && String(post.userId) !== req.userId)) throw AppError.notFound("Post not found.");
  return post;
}

export async function getPost(req: Request, res: Response) {
  const post = await findVisiblePost(req);
  const comments = await CommunityCommentModel.find({
    postId: post._id,
    $or: [{ hidden: false }, { userId: new Types.ObjectId(req.userId) }],
  })
    .sort({ createdAt: 1 })
    .limit(500)
    .lean();
  res.json({ post: toPostDTO(post, req.userId!), comments: comments.map((c) => toCommentDTO(c, req.userId!)) });
}

async function findOwnedPost(req: Request) {
  const post = await CommunityPostModel.findById(toObjectId(req.params.id as string));
  if (!post) throw AppError.notFound("Post not found.");
  if (String(post.userId) !== req.userId) throw AppError.forbidden("Only the author can change this post.");
  return post;
}

export async function updatePost(req: Request, res: Response) {
  const post = await findOwnedPost(req);
  const input = req.body as UpdatePostInput;
  if (input.title !== undefined) post.title = input.title;
  if (input.body !== undefined) post.body = input.body;
  if (input.tags !== undefined) post.set("tags", input.tags.length ? input.tags : ["general"]);
  post.editedAt = new Date();
  await post.save();
  res.json({ post: toPostDTO(post.toObject(), req.userId!) });
}

export async function deletePost(req: Request, res: Response) {
  const post = await findOwnedPost(req);
  await CommunityCommentModel.deleteMany({ postId: post._id });
  await post.deleteOne();
  res.status(204).end();
}

export async function upvotePost(req: Request, res: Response) {
  const post = await togglePostOrComment(CommunityPostModel, toObjectId(req.params.id as string), req.userId!);
  res.json({ post: toPostDTO(post, req.userId!) });
}

export async function upvoteComment(req: Request, res: Response) {
  const comment = await togglePostOrComment(CommunityCommentModel, toObjectId(req.params.id as string, "Reply"), req.userId!);
  res.json({ comment: toCommentDTO(comment as never, req.userId!) });
}

export async function createComment(req: Request, res: Response) {
  const actor = await loadActor(req.userId!);
  assertCanPost(actor);
  const post = await CommunityPostModel.findOne({ _id: toObjectId(req.params.id as string), hidden: false }).select("_id").lean();
  if (!post) throw AppError.notFound("Post not found.");
  const comment = await CommunityCommentModel.create({
    postId: post._id,
    userId: actor.id,
    authorName: authorLabel(actor.name),
    body: (req.body as { body: string }).body,
  });
  await CommunityPostModel.updateOne({ _id: post._id }, { $inc: { commentCount: 1 } });
  res.status(201).json({ comment: toCommentDTO(comment.toObject(), actor.id) });
}

export async function deleteComment(req: Request, res: Response) {
  const comment = await CommunityCommentModel.findById(toObjectId(req.params.id as string, "Reply"));
  if (!comment) throw AppError.notFound("Reply not found.");
  if (String(comment.userId) !== req.userId) throw AppError.forbidden("Only the author can delete this reply.");
  await comment.deleteOne();
  await CommunityPostModel.updateOne({ _id: comment.postId, commentCount: { $gt: 0 } }, { $inc: { commentCount: -1 } });
  res.status(204).end();
}

export async function reportPost(req: Request, res: Response) {
  res.json(await addReport(CommunityPostModel, toObjectId(req.params.id as string), req.userId!, (req.body as { reason: string }).reason));
}

export async function reportComment(req: Request, res: Response) {
  res.json(await addReport(CommunityCommentModel, toObjectId(req.params.id as string, "Reply"), req.userId!, (req.body as { reason: string }).reason));
}

/** POST /posts/:id/suggest: Divya drafts a reply. Returned to the client only; never posted automatically. */
export async function suggest(req: Request, res: Response) {
  const actor = await loadActor(req.userId!);
  assertCanPost(actor);
  const post = await findVisiblePost(req);
  res.json(await suggestAnswer({ title: post.title, body: post.body, tags: (post.tags ?? []) as CommunityTag[] }));
}
