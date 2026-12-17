import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { connectDB, disconnectDB } from "../../config/db.js";
import { authRouter } from "../../routes/auth.routes.js";
import { communityRouter } from "../../routes/career/community.routes.js";
import { errorHandler, notFound } from "../../middleware/errorHandler.js";
import { UserModel } from "../../models/User.js";
import { authorLabel, decodeCursor, encodeCursor } from "../../services/career/community.service.js";

/* Minimal app, so this slice is testable before the router is mounted in routes/index.ts. */
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRouter);
app.use("/api/community", communityRouter);
app.use("/api", notFound);
app.use(errorHandler);

const alice = request.agent(app);
const bob = request.agent(app);
const carol = request.agent(app);
const dave = request.agent(app);
const demo = request.agent(app);

beforeAll(async () => {
  await connectDB();
  const users: [request.Agent, string, string][] = [
    [alice, "Alice Writer", "alice@community.dev"],
    [bob, "Bob Reader", "bob@community.dev"],
    [carol, "Carol", "carol@community.dev"],
    [dave, "Dave Doe", "dave@community.dev"],
    [demo, "Demo User", "demo@community.dev"],
  ];
  for (const [agent, name, email] of users) await agent.post("/api/auth/signup").send({ name, email, password: "secret123" });
  await UserModel.updateOne({ email: "demo@community.dev" }, { $set: { isDemo: true } });
});
afterAll(disconnectDB);

const newPost = (title: string, extra: Record<string, unknown> = {}) => ({ title, body: "How do I make my resume stand out for backend roles?", tags: ["resume"], ...extra });

describe("community helpers", () => {
  it("shortens names to first name + initial", () => {
    expect(authorLabel("Priya Sharma")).toBe("Priya S.");
    expect(authorLabel("Carol")).toBe("Carol");
    expect(authorLabel("  ")).toBe("Member");
  });
  it("round-trips cursors and rejects junk", () => {
    const c = { id: "64b7f0a2c2a4a8e5f1d2c3b4", n: 3 };
    expect(decodeCursor(encodeCursor(c))).toEqual(c);
    expect(decodeCursor("not-a-cursor")).toBeNull();
  });
});

describe("community API", () => {
  let postId = "";

  it("requires login", async () => {
    expect((await request(app).get("/api/community/posts")).status).toBe(401);
  });

  it("creates a post with a name snapshot and validates input", async () => {
    const res = await alice.post("/api/community/posts").send(newPost("Resume tips for backend roles?"));
    expect(res.status).toBe(201);
    postId = res.body.post.id;
    expect(res.body.post).toMatchObject({ authorName: "Alice W.", isAuthor: true, upvoteCount: 0, commentCount: 0, tags: ["resume"] });
    expect(res.body.post).not.toHaveProperty("upvotes");
    expect(res.body.post).not.toHaveProperty("reports");

    const bad = await alice.post("/api/community/posts").send({ title: "Hi", body: "short", tags: ["nope"] });
    expect(bad.status).toBe(400);
    const paths = bad.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(["title", "body"]));
    expect(paths.some((p: string) => p.startsWith("tags"))).toBe(true);
  });

  it("stores markup as plain text (rendered safely on the client)", async () => {
    const res = await alice.post("/api/community/posts").send(newPost("<script>alert(1)</script> title", { body: "<img src=x onerror=alert(1)> hello there" }));
    expect(res.status).toBe(201);
    expect(res.body.post.title).toBe("<script>alert(1)</script> title");
    await alice.delete(`/api/community/posts/${res.body.post.id}`);
  });

  it("lets the demo account read and upvote but not post", async () => {
    const post = await demo.post("/api/community/posts").send(newPost("Demo trying to post"));
    expect(post.status).toBe(403);
    expect(post.body.error.message).toMatch(/demo account/i);
    expect((await demo.post(`/api/community/posts/${postId}/comments`).send({ body: "hi" })).status).toBe(403);
    expect((await demo.get("/api/community/posts")).status).toBe(200);
    const up = await demo.post(`/api/community/posts/${postId}/upvote`);
    expect(up.status).toBe(200);
    expect(up.body.post.upvoted).toBe(true);
    await demo.post(`/api/community/posts/${postId}/upvote`); // undo
  });

  it("only lets the author edit or delete", async () => {
    expect((await bob.patch(`/api/community/posts/${postId}`).send({ title: "Hijacked title" })).status).toBe(403);
    expect((await bob.delete(`/api/community/posts/${postId}`)).status).toBe(403);
    const ok = await alice.patch(`/api/community/posts/${postId}`).send({ title: "Resume tips for backend roles (updated)" });
    expect(ok.status).toBe(200);
    expect(ok.body.post).toMatchObject({ title: "Resume tips for backend roles (updated)", edited: true });
  });

  it("toggles upvotes, never double-counting", async () => {
    const [a, b] = await Promise.all([bob.post(`/api/community/posts/${postId}/upvote`), carol.post(`/api/community/posts/${postId}/upvote`)]);
    expect(a.body.post.upvoted && b.body.post.upvoted).toBe(true);
    const again = await bob.post(`/api/community/posts/${postId}/upvote`);
    expect(again.body.post).toMatchObject({ upvoted: false, upvoteCount: 1 });
    const view = await alice.get(`/api/community/posts/${postId}`);
    expect(view.body.post).toMatchObject({ upvoteCount: 1, upvoted: false });
  });

  it("adds and deletes comments with ownership and keeps commentCount", async () => {
    const c = await bob.post(`/api/community/posts/${postId}/comments`).send({ body: "Quantify **impact** in every bullet." });
    expect(c.status).toBe(201);
    expect(c.body.comment).toMatchObject({ authorName: "Bob R.", isAuthor: true });
    let view = await alice.get(`/api/community/posts/${postId}`);
    expect(view.body.post.commentCount).toBe(1);
    expect(view.body.comments).toHaveLength(1);
    expect(view.body.comments[0].isAuthor).toBe(false);

    expect((await alice.delete(`/api/community/comments/${c.body.comment.id}`)).status).toBe(403);
    expect((await bob.delete(`/api/community/comments/${c.body.comment.id}`)).status).toBe(204);
    view = await alice.get(`/api/community/posts/${postId}`);
    expect(view.body.post.commentCount).toBe(0);
  });

  it("auto-hides a post at 3 distinct reports (repeat reports don't count)", async () => {
    const p = await alice.post("/api/community/posts").send(newPost("A post that gets reported"));
    const id = p.body.post.id;
    expect((await alice.post(`/api/community/posts/${id}/report`).send({ reason: "self" })).status).toBe(400);

    let r = await bob.post(`/api/community/posts/${id}/report`).send({ reason: "Spam link" });
    expect(r.body).toEqual({ reported: true, hidden: false });
    r = await bob.post(`/api/community/posts/${id}/report`).send({ reason: "Spam again" });
    expect(r.body.hidden).toBe(false);
    r = await carol.post(`/api/community/posts/${id}/report`).send({ reason: "Spam" });
    expect(r.body.hidden).toBe(false);
    r = await dave.post(`/api/community/posts/${id}/report`).send({ reason: "Spam" });
    expect(r.body.hidden).toBe(true);

    expect((await bob.get(`/api/community/posts/${id}`)).status).toBe(404);
    const own = await alice.get(`/api/community/posts/${id}`);
    expect(own.status).toBe(200);
    expect(own.body.post.hidden).toBe(true);
    const feed = await bob.get("/api/community/posts?limit=50");
    expect(feed.body.posts.map((x: { id: string }) => x.id)).not.toContain(id);
  });

  it("auto-hides comments at 3 reports for everyone but the author", async () => {
    const c = await bob.post(`/api/community/posts/${postId}/comments`).send({ body: "Rude reply" });
    const cid = c.body.comment.id;
    for (const agent of [alice, carol, dave]) await agent.post(`/api/community/comments/${cid}/report`).send({ reason: "Rude" });
    const asAlice = await alice.get(`/api/community/posts/${postId}`);
    expect(asAlice.body.comments.map((x: { id: string }) => x.id)).not.toContain(cid);
    const asBob = await bob.get(`/api/community/posts/${postId}`);
    expect(asBob.body.comments.find((x: { id: string }) => x.id === cid)?.hidden).toBe(true);
  });

  it("paginates with cursors for new and top, filters by tag/search/unanswered", async () => {
    for (let i = 0; i < 5; i++) await carol.post("/api/community/posts").send(newPost(`Interview question number ${i}`, { tags: ["interview"] }));
    const page1 = await bob.get("/api/community/posts?tag=interview&limit=2");
    expect(page1.body.posts).toHaveLength(2);
    expect(page1.body.posts[0].title).toBe("Interview question number 4");
    const page2 = await bob.get(`/api/community/posts?tag=interview&limit=2&cursor=${page1.body.nextCursor}`);
    const page3 = await bob.get(`/api/community/posts?tag=interview&limit=2&cursor=${page2.body.nextCursor}`);
    expect(page3.body.posts).toHaveLength(1);
    expect(page3.body.nextCursor).toBeNull();
    const ids = [...page1.body.posts, ...page2.body.posts, ...page3.body.posts].map((p: { id: string }) => p.id);
    expect(new Set(ids).size).toBe(5);

    // top: upvote #2 twice and #0 once
    const all = [...page1.body.posts, ...page2.body.posts, ...page3.body.posts] as { id: string; title: string }[];
    const byTitle = (n: number) => all.find((p) => p.title.endsWith(String(n)))!.id;
    await alice.post(`/api/community/posts/${byTitle(2)}/upvote`);
    await bob.post(`/api/community/posts/${byTitle(2)}/upvote`);
    await alice.post(`/api/community/posts/${byTitle(0)}/upvote`);
    const t1 = await bob.get("/api/community/posts?tag=interview&sort=top&limit=2");
    expect(t1.body.posts.map((p: { title: string }) => p.title)).toEqual(["Interview question number 2", "Interview question number 0"]);
    const t2 = await bob.get(`/api/community/posts?tag=interview&sort=top&limit=2&cursor=${t1.body.nextCursor}`);
    expect(t2.body.posts.map((p: { title: string }) => p.title)).toEqual(["Interview question number 4", "Interview question number 3"]);

    await alice.post(`/api/community/posts/${byTitle(1)}/comments`).send({ body: "Answer" });
    const unanswered = await bob.get("/api/community/posts?tag=interview&sort=unanswered&limit=50");
    expect(unanswered.body.posts).toHaveLength(4);

    const search = await bob.get(`/api/community/posts?q=${encodeURIComponent("number 3")}`);
    expect(search.body.posts.map((p: { title: string }) => p.title)).toEqual(["Interview question number 3"]);
    expect((await bob.get("/api/community/posts?q=(((")).status).toBe(200); // regex-escaped
    expect((await bob.get("/api/community/posts?cursor=garbage")).status).toBe(400);
  });

  it("drafts a suggested answer without posting it", async () => {
    const before = await alice.get(`/api/community/posts/${postId}`);
    const res = await bob.post(`/api/community/posts/${postId}/suggest`);
    expect(res.status).toBe(200);
    expect(res.body.draft).toMatch(/resume/i);
    expect(res.body.meta.source).toBe("mock");
    const after = await alice.get(`/api/community/posts/${postId}`);
    expect(after.body.post.commentCount).toBe(before.body.post.commentCount);
    expect((await demo.post(`/api/community/posts/${postId}/suggest`)).status).toBe(403);
  });

  it("deleting a post removes its comments", async () => {
    expect((await alice.delete(`/api/community/posts/${postId}`)).status).toBe(204);
    expect((await alice.get(`/api/community/posts/${postId}`)).status).toBe(404);
  });
});
