import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { Types } from "mongoose";
import { connectDB, disconnectDB } from "../../config/db.js";
import { authRouter } from "../../routes/auth.routes.js";
import { videoResumeRouter } from "../../routes/career/videoResume.routes.js";
import { publicVideoRouter } from "../../routes/career/publicVideo.routes.js";
import { documentRouter } from "../../routes/career/document.routes.js";
import { errorHandler, notFound } from "../../middleware/errorHandler.js";
import { UserModel } from "../../models/User.js";
import { ProfileModel } from "../../models/Profile.js";
import { VideoResumeModel } from "../../models/career/VideoResume.js";
import { DocumentModel } from "../../models/career/Document.js";
import {
  contentDisposition,
  deleteUserFiles,
  fileExists,
  parseRange,
  putFile,
  sanitiseFilename,
  sniffDocumentKind,
  sniffVideoKind,
} from "../../services/career/fileStore.service.js";
import { buildSuggestedScript, countFillers, countWords, paceVerdict, wordsPerMinute } from "../../services/career/videoFeedback.js";
import { makePdf } from "../helpers/makePdf.js";
import { makeDocx } from "../helpers/makeDocx.js";

/* Minimal app with the routers mounted the way routes/index.ts will mount them. */
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRouter);
app.use("/api/video-resumes", videoResumeRouter);
app.use("/api/public/video", publicVideoRouter);
app.use("/api/documents", documentRouter);
app.use("/api", notFound);
app.use(errorHandler);

const alice = request.agent(app);
const bob = request.agent(app);
let aliceId = "";
let bobId = "";

/* ─── Fixtures ─────────────────────────────────────────────────────────────── */

const pad = (head: Buffer, size: number) => Buffer.concat([head, Buffer.alloc(Math.max(0, size - head.length), 7)]);
// EBML header with DocType "webm", as written by Chrome/Firefox MediaRecorder.
const WEBM = pad(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0x82, 0x84, ...Buffer.from("webm")]), 4096);
const MP4 = pad(Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypisom"), Buffer.from([0, 0, 2, 0])]), 2048);
const PNG = pad(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 256);
const JPEG = pad(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 256);
const WEBP = pad(Buffer.concat([Buffer.from("RIFF"), Buffer.from([0x10, 0, 0, 0]), Buffer.from("WEBPVP8 ")]), 256);
const PDF = makePdf(["Certificate of completion"]);
const DOCX = makeDocx(["Offer letter"]);
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script></svg>');
const HTML = Buffer.from("<!doctype html><html><script>alert(document.cookie)</script></html>");
const EXE = pad(Buffer.from("MZ\x90\x00\x03\x00", "latin1"), 512);

/** Collects a binary body (supertest doesn't buffer video/* by default). */
const binary = (res: any, cb: (err: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  (res as NodeJS.ReadableStream).on("data", (c: Buffer) => chunks.push(c));
  (res as NodeJS.ReadableStream).on("end", () => cb(null, Buffer.concat(chunks)));
};

const uploadDoc = (agent: typeof alice, buf: Buffer, filename: string, fields: Record<string, string> = {}, contentType = "application/pdf") => {
  let req = agent.post("/api/documents");
  for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
  return req.attach("file", buf, { filename, contentType });
};

const uploadVideo = (agent: typeof alice, buf: Buffer, fields: Record<string, string> = {}, filename = "intro.webm") => {
  let req = agent.post("/api/video-resumes");
  for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
  return req.attach("video", buf, { filename, contentType: filename.endsWith(".mp4") ? "video/mp4" : "video/webm" });
};

beforeAll(async () => {
  await connectDB();
  await VideoResumeModel.init();
  await alice.post("/api/auth/signup").send({ name: "Asha Rao", email: "asha@vault.dev", password: "secret123" });
  await bob.post("/api/auth/signup").send({ name: "Bob Stone", email: "bob@vault.dev", password: "secret123" });
  aliceId = String((await UserModel.findOne({ email: "asha@vault.dev" }))!._id);
  bobId = String((await UserModel.findOne({ email: "bob@vault.dev" }))!._id);
});
afterAll(disconnectDB);

/* ─── Pure helpers ─────────────────────────────────────────────────────────── */

describe("file sniffing", () => {
  it("recognises each allowed video type by its magic bytes", () => {
    expect(sniffVideoKind(WEBM)).toBe("webm");
    expect(sniffVideoKind(MP4)).toBe("mp4");
    // EBML but not WebM (e.g. a Matroska file without the webm DocType) is rejected.
    expect(sniffVideoKind(pad(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x42, 0x82, 0x88, ...Buffer.from("matroska")]), 128))).toBeNull();
    for (const bad of [SVG, HTML, EXE, PDF, PNG, Buffer.alloc(0)]) expect(sniffVideoKind(bad)).toBeNull();
  });

  it("recognises each allowed document type and rejects SVG, HTML and EXE", () => {
    expect(sniffDocumentKind(PDF)).toBe("pdf");
    expect(sniffDocumentKind(PNG)).toBe("png");
    expect(sniffDocumentKind(JPEG)).toBe("jpeg");
    expect(sniffDocumentKind(WEBP)).toBe("webp");
    expect(sniffDocumentKind(DOCX)).toBe("docx");
    for (const bad of [SVG, HTML, EXE, WEBM, Buffer.from("PK\x03\x04plain zip", "latin1")]) expect(sniffDocumentKind(bad)).toBeNull();
  });
});

describe("headers and ranges", () => {
  it("sanitises file names for Content-Disposition", () => {
    expect(sanitiseFilename('../../etc/pass"wd\r\n.pdf')).toBe("passwd.pdf");
    expect(sanitiseFilename("   ")).toBe("file");
    const header = contentDisposition("attachment", 'résumé "final".pdf');
    expect(header).toMatch(/^attachment; filename="r_sum_ final.pdf"; filename\*=UTF-8''r%C3%A9sum%C3%A9%20final.pdf$/);
  });

  it("parses single byte ranges", () => {
    expect(parseRange(undefined, 100)).toBeNull();
    expect(parseRange("bytes=0-9", 100)).toEqual({ start: 0, end: 9 });
    expect(parseRange("bytes=90-", 100)).toEqual({ start: 90, end: 99 });
    expect(parseRange("bytes=-10", 100)).toEqual({ start: 90, end: 99 });
    expect(parseRange("bytes=50-500", 100)).toEqual({ start: 50, end: 99 });
    expect(parseRange("bytes=100-", 100)).toBe("unsatisfiable");
    expect(parseRange("bytes=9-3", 100)).toBe("unsatisfiable");
    expect(parseRange("items=0-1", 100)).toBeNull();
  });
});

describe("video feedback helpers", () => {
  it("measures pace and counts filler words", () => {
    const t = "Um, so I'm Asha. I would like to join your team. Basically I, like, build things, you know. Uh, actually it's fun.";
    expect(countWords("I'm a React developer")).toBe(4);
    const fillers = countFillers(t);
    expect(Object.fromEntries(fillers.counts.map((c) => [c.word, c.count]))).toEqual({ um: 1, uh: 1, like: 1, basically: 1, actually: 1, "you know": 1 });
    expect(fillers.total).toBe(6);
    expect(wordsPerMinute("one two three four five six seven eight nine ten", 5)).toBe(120);
    expect(wordsPerMinute("hello", null)).toBeNull();
    expect(paceVerdict(90)).toBe("slow");
    expect(paceVerdict(140)).toBe("good");
    expect(paceVerdict(200)).toBe("fast");
  });
});

/* ─── Documents API ────────────────────────────────────────────────────────── */

describe("documents API", () => {
  let docId = "";

  it("requires login", async () => {
    expect((await request(app).get("/api/documents")).status).toBe(401);
    expect((await request(app).post("/api/documents")).status).toBe(401);
  });

  it("stores a sniffed PDF with a safe name and reports usage", async () => {
    const res = await uploadDoc(alice, PDF, "../../evil\"name.pdf", { category: "certificate", notes: "AWS" });
    expect(res.status).toBe(201);
    expect(res.body.document).toMatchObject({ name: "evilname.pdf", category: "certificate", mimeType: "application/pdf", size: PDF.length, notes: "AWS" });
    expect(res.body.document.fileId).toBeUndefined();
    docId = res.body.document.id;
    const usage = await alice.get("/api/documents/usage");
    expect(usage.body).toMatchObject({ usedBytes: PDF.length, limitBytes: 100 * 1024 * 1024, count: 1 });
  });

  it.each([
    ["SVG", SVG],
    ["HTML", HTML],
    ["EXE", EXE],
  ])("rejects %s renamed to .pdf", async (_label, buf) => {
    const res = await uploadDoc(alice, buf, "cv.pdf");
    expect(res.status).toBe(400);
    expect(await DocumentModel.countDocuments({ userId: aliceId, size: buf.length })).toBe(0);
  });

  it("accepts images and DOCX, fixing the extension to the real type", async () => {
    const png = await uploadDoc(alice, PNG, "photo.jpeg", { name: "Aadhaar front", category: "id-proof" }, "image/jpeg");
    expect(png.status).toBe(201);
    expect(png.body.document).toMatchObject({ name: "Aadhaar front.png", mimeType: "image/png" });
    const docx = await uploadDoc(alice, DOCX, "offer.docx", { category: "offer-letter" }, "application/octet-stream");
    expect(docx.status).toBe(201);
    expect(docx.body.document.previewPath).toBeNull();
    // DOCX is never shown inline.
    expect((await alice.get(`/api/documents/${docx.body.document.id}/preview`)).status).toBe(415);
  });

  it("lists with a category filter and name search", async () => {
    expect((await alice.get("/api/documents")).body.documents).toHaveLength(3);
    const ids = await alice.get("/api/documents?category=id-proof");
    expect(ids.body.documents.map((d: { name: string }) => d.name)).toEqual(["Aadhaar front.png"]);
    const search = await alice.get("/api/documents?q=EVIL");
    expect(search.body.documents).toHaveLength(1);
    expect((await alice.get("/api/documents?q=.*")).body.documents).toHaveLength(0); // regex is escaped
    expect((await alice.get("/api/documents?category=nope")).status).toBe(400);
  });

  it("downloads as an attachment and previews PDFs inline in a sandbox", async () => {
    const dl = await alice.get(`/api/documents/${docId}/download`).buffer(true).parse(binary);
    expect(dl.status).toBe(200);
    expect(dl.headers["content-disposition"]).toMatch(/^attachment; filename="evilname.pdf"/);
    expect(dl.headers["x-content-type-options"]).toBe("nosniff");
    expect(dl.headers["content-type"]).toBe("application/pdf");
    expect(Buffer.compare(dl.body as Buffer, PDF)).toBe(0);

    const pv = await alice.get(`/api/documents/${docId}/preview`).buffer(true).parse(binary);
    expect(pv.status).toBe(200);
    expect(pv.headers["content-disposition"]).toMatch(/^inline;/);
    expect(pv.headers["content-security-policy"]).toMatch(/^sandbox/);
    expect(pv.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("answers 404 for someone else's document on every route", async () => {
    expect((await bob.get(`/api/documents/${docId}/download`)).status).toBe(404);
    expect((await bob.get(`/api/documents/${docId}/preview`)).status).toBe(404);
    expect((await bob.patch(`/api/documents/${docId}`).send({ name: "mine" })).status).toBe(404);
    expect((await bob.delete(`/api/documents/${docId}`)).status).toBe(404);
    expect((await bob.get("/api/documents")).body.documents).toHaveLength(0);
    expect((await alice.get("/api/documents/not-an-id/download")).status).toBe(404);
  });

  it("renames without changing the real extension", async () => {
    const res = await alice.patch(`/api/documents/${docId}`).send({ name: "AWS cert.html", category: "certificate", expiresAt: "2028-01-31" });
    expect(res.status).toBe(200);
    expect(res.body.document.name).toBe("AWS cert.pdf");
    expect(res.body.document.expiresAt).toMatch(/^2028-01-31/);
    expect((await alice.patch(`/api/documents/${docId}`).send({ mimeType: "text/html" })).status).toBe(400);
  });

  it("enforces the 100 MB per-user quota", async () => {
    // Fill the quota with metadata only (no need to push 100 MB through GridFS).
    const used = (await alice.get("/api/documents/usage")).body.usedBytes as number;
    await DocumentModel.insertMany(
      Array.from({ length: 10 }, (_, i) => ({
        userId: new Types.ObjectId(aliceId),
        fileId: new Types.ObjectId(),
        name: `filler-${i}.pdf`,
        mimeType: "application/pdf",
        size: Math.floor((100 * 1024 * 1024 - used) / 10),
      })),
    );
    const res = await uploadDoc(alice, PDF, "one-more.pdf");
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe("QUOTA_EXCEEDED");
    // Bob is unaffected.
    expect((await uploadDoc(bob, PDF, "bob.pdf")).status).toBe(201);
    await DocumentModel.deleteMany({ userId: aliceId, name: /^filler-/ });
  });

  it("rejects files over 10 MB", async () => {
    const big = pad(PDF.subarray(0, 8), 10 * 1024 * 1024 + 1);
    expect((await uploadDoc(alice, big, "big.pdf")).status).toBe(413);
  });

  it("deletes the GridFS file with the document", async () => {
    const doc = await DocumentModel.findById(docId);
    expect(await fileExists(doc!.fileId)).toBe(true);
    expect((await alice.delete(`/api/documents/${docId}`)).status).toBe(204);
    expect(await fileExists(doc!.fileId)).toBe(false);
    expect((await alice.get(`/api/documents/${docId}/download`)).status).toBe(404);
  });
});

/* ─── Video resume API ─────────────────────────────────────────────────────── */

describe("video resume API", () => {
  let videoId = "";

  it("uploads a WebM recording, private by default and primary as the first", async () => {
    const res = await uploadVideo(alice, WEBM, {
      title: "Intro for frontend roles",
      durationSec: "60",
      transcript: "Um, hi, I'm Asha, a frontend developer. Basically I build React apps. Thank you for watching.",
    });
    expect(res.status).toBe(201);
    expect(res.body.video).toMatchObject({ title: "Intro for frontend roles", mimeType: "video/webm", size: WEBM.length, durationSec: 60, visibility: "private", isPrimary: true, sharePath: null });
    videoId = res.body.video.id;
    expect((await VideoResumeModel.findById(videoId))!.shareToken).toBeNull();
  });

  it("rejects non-video files whatever their name or mimetype", async () => {
    expect((await uploadVideo(alice, SVG, {}, "intro.webm")).status).toBe(400);
    expect((await uploadVideo(alice, EXE, {}, "intro.mp4")).status).toBe(400);
    expect((await uploadVideo(alice, WEBM, { durationSec: "400" })).status).toBe(400);
  });

  it("streams the whole file, and a Range request answers 206 with the right Content-Range", async () => {
    const full = await alice.get(`/api/video-resumes/${videoId}/stream`).buffer(true).parse(binary);
    expect(full.status).toBe(200);
    expect(full.headers["accept-ranges"]).toBe("bytes");
    expect(full.headers["x-content-type-options"]).toBe("nosniff");
    expect(full.headers["content-type"]).toBe("video/webm");
    expect((full.body as Buffer).length).toBe(WEBM.length);

    const part = await alice.get(`/api/video-resumes/${videoId}/stream`).set("Range", "bytes=100-199").buffer(true).parse(binary);
    expect(part.status).toBe(206);
    expect(part.headers["content-range"]).toBe(`bytes 100-199/${WEBM.length}`);
    expect(part.headers["content-length"]).toBe("100");
    expect(Buffer.compare(part.body as Buffer, WEBM.subarray(100, 200))).toBe(0);

    const tail = await alice.get(`/api/video-resumes/${videoId}/stream`).set("Range", "bytes=-16").buffer(true).parse(binary);
    expect(tail.status).toBe(206);
    expect(tail.headers["content-range"]).toBe(`bytes ${WEBM.length - 16}-${WEBM.length - 1}/${WEBM.length}`);

    const bad = await alice.get(`/api/video-resumes/${videoId}/stream`).set("Range", `bytes=${WEBM.length}-`);
    expect(bad.status).toBe(416);
    expect(bad.headers["content-range"]).toBe(`bytes */${WEBM.length}`);
  });

  it("answers 404 for someone else's video", async () => {
    expect((await bob.get(`/api/video-resumes/${videoId}/stream`)).status).toBe(404);
    expect((await bob.patch(`/api/video-resumes/${videoId}`).send({ visibility: "link" })).status).toBe(404);
    expect((await bob.delete(`/api/video-resumes/${videoId}`)).status).toBe(404);
    expect((await bob.post(`/api/video-resumes/${videoId}/feedback`)).status).toBe(404);
    expect((await bob.get("/api/video-resumes")).body.videos).toHaveLength(0);
  });

  it("serves the public link only while visibility is 'link'", async () => {
    expect((await request(app).get(`/api/public/video/${"x".repeat(32)}/stream`)).status).toBe(404);

    const shared = await alice.patch(`/api/video-resumes/${videoId}`).send({ visibility: "link" });
    expect(shared.status).toBe(200);
    const sharePath = shared.body.video.sharePath as string;
    expect(sharePath).toMatch(/^\/api\/public\/video\/[A-Za-z0-9_-]{32}\/stream$/);

    const pub = await request(app).get(sharePath).set("Range", "bytes=0-9").buffer(true).parse(binary);
    expect(pub.status).toBe(206);
    expect(pub.headers["content-range"]).toBe(`bytes 0-9/${WEBM.length}`);

    // Back to private: the old link stops working, even if the token is set directly in the DB later.
    await alice.patch(`/api/video-resumes/${videoId}`).send({ visibility: "private" });
    expect((await request(app).get(sharePath)).status).toBe(404);
    const token = sharePath.split("/")[4]!;
    await VideoResumeModel.updateOne({ _id: videoId }, { $set: { shareToken: token, visibility: "private" } });
    expect((await request(app).get(sharePath)).status).toBe(404);
    await VideoResumeModel.updateOne({ _id: videoId }, { $set: { shareToken: null } });
  });

  it("keeps at most 3 videos per user and one primary", async () => {
    const second = await uploadVideo(alice, MP4, { title: "Short" }, "intro.mp4");
    expect(second.status).toBe(201);
    expect(second.body.video).toMatchObject({ mimeType: "video/mp4", isPrimary: false });
    expect((await uploadVideo(alice, WEBM)).status).toBe(201);
    const fourth = await uploadVideo(alice, WEBM);
    expect(fourth.status).toBe(409);
    expect(await VideoResumeModel.countDocuments({ userId: aliceId })).toBe(3);

    await alice.patch(`/api/video-resumes/${second.body.video.id}`).send({ isPrimary: true });
    const list = (await alice.get("/api/video-resumes")).body.videos as { id: string; isPrimary: boolean }[];
    expect(list.filter((v) => v.isPrimary).map((v) => v.id)).toEqual([second.body.video.id]);
  });

  it("gives AI feedback (rule-based mock without a key) with a script from profile facts only", async () => {
    await ProfileModel.updateOne(
      { userId: aliceId },
      {
        $set: {
          "personal.fullName": "Asha Rao",
          "professional.currentTitle": "Frontend Developer",
          "professional.totalExperienceYears": 3,
          "professional.currentSalary": 1234567,
          "professional.expectedSalary": 2345678,
          skills: [{ name: "React", level: "advanced" }, { name: "TypeScript", level: null }],
        },
      },
      { upsert: true },
    );
    const res = await alice.post(`/api/video-resumes/${videoId}/feedback`);
    expect(res.status).toBe(200);
    expect(res.body.source).toBe("mock");
    const fb = res.body.video.feedback;
    expect(fb.pace).toMatchObject({ verdict: "slow" });
    expect(fb.pace.wordsPerMinute).toBe(16); // 16 words in 60 seconds
    expect(fb.fillerWords.total).toBe(2);
    expect(fb.confidenceTips.length).toBeGreaterThan(0);
    expect(fb.suggestedScript).toContain("Asha Rao");
    expect(fb.suggestedScript).toContain("React");
    expect(fb.suggestedScript).not.toMatch(/1234567|2345678|salary/i);
    // Stored with the video.
    expect((await alice.get("/api/video-resumes")).body.videos.find((v: { id: string }) => v.id === videoId).feedback.hook.score).toBeGreaterThan(0);
  });

  it("asks for a transcript before giving feedback", async () => {
    const v = (await alice.get("/api/video-resumes")).body.videos.find((x: { title: string }) => x.title === "Short");
    expect((await alice.post(`/api/video-resumes/${v.id}/feedback`)).status).toBe(400);
  });

  it("builds a script without inventing missing facts", () => {
    const script = buildSuggestedScript({
      personal: { fullName: "", city: "" },
      professional: { currentTitle: "", totalExperienceYears: null, currentCompany: "", currentSalary: 900000 },
      preferences: { targetRoles: [] },
      skills: [],
      experience: [],
      internships: [],
      projects: [],
      education: [],
      certifications: [],
    } as never);
    expect(script).not.toMatch(/undefined|null|900000/);
    expect(countWords(script)).toBeLessThan(160);
  });

  it("deletes the GridFS file with the video", async () => {
    const v = await VideoResumeModel.findById(videoId);
    expect(await fileExists(v!.fileId)).toBe(true);
    expect((await alice.delete(`/api/video-resumes/${videoId}`)).status).toBe(204);
    expect(await fileExists(v!.fileId)).toBe(false);
    expect((await alice.get(`/api/video-resumes/${videoId}/stream`)).status).toBe(404);
  });
});

describe("deleteUserFiles", () => {
  it("removes every stored file for one user only", async () => {
    const bobVideo = await uploadVideo(bob, WEBM);
    expect(bobVideo.status).toBe(201);
    const orphan = await putFile(PNG, { userId: aliceId, kind: "document", filename: "orphan.png", contentType: "image/png" });

    const aliceFiles = [
      ...(await VideoResumeModel.find({ userId: aliceId })).map((v) => v.fileId),
      ...(await DocumentModel.find({ userId: aliceId })).map((d) => d.fileId),
      orphan,
    ];
    const bobFiles = [
      ...(await VideoResumeModel.find({ userId: bobId })).map((v) => v.fileId),
      ...(await DocumentModel.find({ userId: bobId })).map((d) => d.fileId),
    ];
    expect(aliceFiles.length).toBeGreaterThan(2);
    expect(bobFiles.length).toBe(2);

    expect(await deleteUserFiles(aliceId)).toBe(aliceFiles.length);
    for (const id of aliceFiles) expect(await fileExists(id)).toBe(false);
    for (const id of bobFiles) expect(await fileExists(id)).toBe(true);
    expect(await deleteUserFiles("not-an-id")).toBe(0);
  });
});
