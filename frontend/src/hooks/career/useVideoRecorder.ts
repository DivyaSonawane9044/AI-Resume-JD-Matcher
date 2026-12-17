import { useCallback, useEffect, useRef, useState } from "react";
import { cameraErrorMessage, pickRecorderMime, recordingSupport } from "../../lib/career/mediaRecorder";
import { useSpeechInput } from "./useSpeechInput";
import { VIDEO_LIMITS } from "../../types/career/videoResume";

export type RecorderPhase = "idle" | "starting" | "ready" | "countdown" | "recording" | "recorded";
export type Recording = { blob: Blob; url: string; mimeType: string; durationSec: number; transcript: string };

/** ~2 Mbps video keeps a 2-minute recording around 30 MB, safely under the 40 MB limit. */
const VIDEO_BPS = 2_000_000;

/**
 * Camera + mic recording with MediaRecorder: 3-2-1 countdown, timer, auto-stop at the max
 * length, and an optional live transcript from the Web Speech API (where available).
 */
export function useVideoRecorder({ maxSec = VIDEO_LIMITS.maxSec, liveTranscript = true }: { maxSec?: number; liveTranscript?: boolean } = {}) {
  const [support] = useState(recordingSupport);
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [transcript, setTranscript] = useState("");
  const [stream, setStream] = useState<MediaStream | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const transcriptRef = useRef("");
  const urlRef = useRef<string | null>(null);

  const speech = useSpeechInput((text) => {
    if (!text) return;
    transcriptRef.current = `${transcriptRef.current} ${text}`.trim();
    setTranscript(transcriptRef.current);
  });

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearInterval(t));
    timersRef.current = [];
  };

  const releaseUrl = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
  };

  const closeCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
    setPhase((p) => (p === "recorded" ? p : "idle"));
  }, []);

  const openCamera = useCallback(async () => {
    if (!support.ok) return;
    setError(null);
    setPhase("starting");
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = s;
      setStream(s);
      setPhase("ready");
    } catch (err) {
      setError(cameraErrorMessage(err));
      setPhase("idle");
    }
  }, [support.ok]);

  const stop = useCallback(() => {
    clearTimers();
    speech.stop();
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
  }, [speech]);

  const beginRecording = useCallback(() => {
    const s = streamRef.current;
    if (!s) return;
    const mime = pickRecorderMime();
    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(s, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: VIDEO_BPS, audioBitsPerSecond: 96_000 });
    } catch {
      setError("This browser couldn't start recording. Try another browser, or upload a video instead.");
      setPhase("ready");
      return;
    }
    chunksRef.current = [];
    transcriptRef.current = "";
    setTranscript("");
    rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };
    rec.onstop = () => {
      const durationSec = Math.round(((performance.now() - startedAtRef.current) / 1000) * 10) / 10;
      const type = rec.mimeType || mime || "video/webm";
      const blob = new Blob(chunksRef.current, { type });
      releaseUrl();
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      setRecording({ blob, url, mimeType: type, durationSec: Math.min(durationSec, maxSec), transcript: transcriptRef.current });
      setElapsed(Math.min(durationSec, maxSec));
      setPhase("recorded");
      recorderRef.current = null;
    };
    rec.onerror = () => {
      setError("Recording stopped unexpectedly. Please try again.");
    };
    recorderRef.current = rec;
    rec.start(1000);
    startedAtRef.current = performance.now();
    setElapsed(0);
    setPhase("recording");
    if (liveTranscript && speech.supported) speech.start();

    const tick = window.setInterval(() => {
      const sec = (performance.now() - startedAtRef.current) / 1000;
      setElapsed(sec);
      if (sec >= maxSec) {
        clearTimers();
        speech.stop();
        if (rec.state !== "inactive") rec.stop();
      }
    }, 250);
    timersRef.current.push(tick);
  }, [liveTranscript, maxSec, speech]);

  /** 3-2-1, then record. */
  const record = useCallback(() => {
    if (!streamRef.current) return;
    setError(null);
    setRecording(null);
    releaseUrl();
    setPhase("countdown");
    setCountdown(3);
    let n = 3;
    const t = window.setInterval(() => {
      n -= 1;
      if (n <= 0) {
        clearTimers();
        setCountdown(0);
        beginRecording();
      } else {
        setCountdown(n);
      }
    }, 1000);
    timersRef.current.push(t);
  }, [beginRecording]);

  const cancelCountdown = useCallback(() => {
    clearTimers();
    setCountdown(0);
    setPhase(streamRef.current ? "ready" : "idle");
  }, []);

  /** Throw away the take and go back to the live camera. */
  const reRecord = useCallback(async () => {
    releaseUrl();
    setRecording(null);
    setElapsed(0);
    setTranscript("");
    transcriptRef.current = "";
    if (streamRef.current) setPhase("ready");
    else await openCamera();
  }, [openCamera]);

  const reset = useCallback(() => {
    releaseUrl();
    setRecording(null);
    setElapsed(0);
    setTranscript("");
    transcriptRef.current = "";
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
    setPhase("idle");
  }, []);

  // Speech recognition ends on its own after silence; keep it going while recording.
  const { listening, supported: speechSupported, start: startSpeech } = speech;
  useEffect(() => {
    if (phase === "recording" && liveTranscript && speechSupported && !listening) {
      const t = window.setTimeout(startSpeech, 300);
      return () => window.clearTimeout(t);
    }
  }, [phase, liveTranscript, speechSupported, listening, startSpeech]);

  // Release the camera and timers when leaving the page.
  useEffect(
    () => () => {
      clearTimers();
      const rec = recorderRef.current;
      if (rec && rec.state !== "inactive") {
        rec.onstop = null;
        rec.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      releaseUrl();
    },
    [],
  );

  return {
    support,
    phase,
    error,
    countdown,
    elapsed,
    recording,
    stream,
    transcript,
    interim: speech.interim,
    speechSupported: speech.supported,
    speechError: speech.error,
    openCamera,
    closeCamera,
    record,
    cancelCountdown,
    stop,
    reRecord,
    reset,
  };
}
