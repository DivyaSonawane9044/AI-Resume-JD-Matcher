/**
 * Minimal typings for the Web Speech API (SpeechRecognition), which isn't in TypeScript's DOM lib.
 * Chrome/Edge/Safari expose it (Chrome as webkitSpeechRecognition); Firefox doesn't, so the mic
 * button is simply not rendered there.
 */
export type SpeechAlternative = { transcript: string };
export type SpeechResult = { isFinal: boolean; length: number; [index: number]: SpeechAlternative };
export type SpeechResultEvent = { resultIndex: number; results: { length: number; [index: number]: SpeechResult } };
export type SpeechErrorEvent = { error: string };

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
}

type SpeechCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognition(): SpeechCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speechErrorMessage(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access was blocked. Allow it in your browser settings, or type your answer.";
    case "no-speech":
      return "I didn't hear anything. Try again, a little closer to the mic.";
    case "audio-capture":
      return "No microphone found. You can type your answer instead.";
    case "network":
      return "Voice input needs a connection. You can type your answer instead.";
    default:
      return "Voice input stopped. You can keep typing.";
  }
}
