import type { Request, Response } from "express";
import { toVideoResumeDTO } from "../../models/career/VideoResume.js";
import { updateVideoResumeSchema, videoUploadFieldsSchema } from "../../schemas/career/videoResume.schema.js";
import { contentDisposition, setSafeFileHeaders, streamFile } from "../../services/career/fileStore.service.js";
import {
  createVideoResume,
  deleteVideoResume,
  generateVideoFeedback,
  getOwnedVideo,
  getSharedVideo,
  listVideoResumes,
  updateVideoResume,
} from "../../services/career/videoResume.service.js";
import { AppError } from "../../utils/AppError.js";

const idParam = (req: Request) => String(req.params.id ?? "");

/** GET /api/video-resumes */
export async function list(req: Request, res: Response) {
  const videos = await listVideoResumes(req.userId!);
  res.json({ videos: videos.map(toVideoResumeDTO) });
}

/** POST /api/video-resumes (multipart: video, title?, transcript?, durationSec?) */
export async function create(req: Request, res: Response) {
  const fields = videoUploadFieldsSchema.parse(req.body ?? {});
  const video = await createVideoResume(req.userId!, req.file!, fields);
  res.status(201).json({ video: toVideoResumeDTO(video) });
}

/** PATCH /api/video-resumes/:id */
export async function update(req: Request, res: Response) {
  const input = updateVideoResumeSchema.parse(req.body ?? {});
  const video = await updateVideoResume(req.userId!, idParam(req), input);
  res.json({ video: toVideoResumeDTO(video) });
}

/** DELETE /api/video-resumes/:id (also deletes the stored file) */
export async function remove(req: Request, res: Response) {
  await deleteVideoResume(req.userId!, idParam(req));
  res.status(204).end();
}

/** POST /api/video-resumes/:id/feedback */
export async function feedback(req: Request, res: Response) {
  const { video, meta } = await generateVideoFeedback(req.userId!, idParam(req));
  res.json({ video: toVideoResumeDTO(video), ...meta });
}

/** GET /api/video-resumes/:id/stream: owner only, supports Range. */
export async function stream(req: Request, res: Response) {
  const video = await getOwnedVideo(req.userId!, idParam(req));
  setSafeFileHeaders(res, video.mimeType);
  res.setHeader("Content-Disposition", contentDisposition("inline", `${video.title}.${video.mimeType === "video/mp4" ? "mp4" : "webm"}`));
  await streamFile(res, video, req.headers.range, { allowRange: true });
}

/** GET /api/public/video/:shareToken/stream: no login, only while visibility is "link". */
export async function publicStream(req: Request, res: Response) {
  const video = await getSharedVideo(String(req.params.shareToken ?? ""));
  if (!video) {
    res.setHeader("Cache-Control", "no-store");
    throw AppError.notFound("This video doesn't exist or isn't shared.");
  }
  setSafeFileHeaders(res, video.mimeType);
  res.setHeader("Content-Disposition", contentDisposition("inline", `video.${video.mimeType === "video/mp4" ? "mp4" : "webm"}`));
  res.setHeader("X-Robots-Tag", "noindex");
  res.setHeader("Referrer-Policy", "no-referrer");
  await streamFile(res, video, req.headers.range, { allowRange: true });
}
