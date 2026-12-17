/**
 * Feature detection and helpers for recording a video intro in the browser.
 * MediaRecorder support varies: Chrome/Firefox record WebM, Safari records MP4.
 */
import { VIDEO_LIMITS } from "../../types/career/videoResume";

export function recordingSupport(): { ok: true } | { ok: false; reason: string } {
  if (typeof window === "undefined" || typeof navigator === "undefined") return { ok: false, reason: "Recording isn't available here." };
  if (!window.isSecureContext) return { ok: false, reason: "Recording needs a secure (https) connection." };
  if (!navigator.mediaDevices?.getUserMedia) return { ok: false, reason: "This browser can't access a camera. Try a recent Chrome, Edge, Firefox or Safari, or upload a video instead." };
  if (typeof window.MediaRecorder === "undefined") return { ok: false, reason: "This browser can't record video. Upload a recorded file instead." };
  return { ok: true };
}

/** First container/codec this browser can record. Empty string lets the browser choose. */
export function pickRecorderMime(): string {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return "";
  const candidates = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4;codecs=avc1,mp4a", "video/mp4"];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
}

export const extensionFor = (mime: string) => (mime.includes("mp4") ? "mp4" : "webm");

/** Friendly text for getUserMedia errors. */
export function cameraErrorMessage(err: unknown): string {
  const name = (err as { name?: string })?.name ?? "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Camera or microphone access was blocked. Click the camera icon in the address bar, allow access, then try again.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "No camera or microphone was found. Connect one, or upload a video you've already recorded.";
    case "NotReadableError":
    case "AbortError":
      return "Your camera is being used by another app. Close it (Zoom, Meet, …) and try again.";
    default:
      return "Couldn't start the camera. Check your browser permissions, or upload a video instead.";
  }
}

export const formatClock = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Client-side checks for an uploaded file; the server sniffs the bytes again. */
export function validateVideoFile(file: File): string | null {
  if (!/\.(webm|mp4|m4v)$/i.test(file.name) && !/^video\/(webm|mp4)$/.test(file.type)) return "Please choose a WebM or MP4 video.";
  if (file.size === 0) return "That file is empty.";
  if (file.size > VIDEO_LIMITS.maxBytes) return "That video is larger than 40 MB. Trim it or record a shorter one.";
  return null;
}

/** Reads a file's duration via a detached <video>. WebM from MediaRecorder may report Infinity → null. */
export function readVideoDuration(file: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    const done = (d: number | null) => {
      URL.revokeObjectURL(url);
      resolve(d);
    };
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) && v.duration > 0 ? Math.round(v.duration * 10) / 10 : null);
    v.onerror = () => done(null);
    setTimeout(() => done(null), 5000);
    v.src = url;
  });
}
