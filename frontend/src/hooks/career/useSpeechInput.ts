import { useCallback, useEffect, useRef, useState } from "react";
import { getSpeechRecognition, speechErrorMessage, type SpeechRecognitionLike } from "../../lib/career/speech";

/**
 * Dictation via the browser's Web Speech API. `supported` is false where the API is missing,
 * so callers can hide the mic button. Final phrases are passed to `onFinal`; `interim` holds the
 * phrase currently being heard.
 */
export function useSpeechInput(onFinal: (text: string) => void, lang = "en-IN") {
  const [supported] = useState(() => getSpeechRecognition() !== null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const onFinalRef = useRef(onFinal);

  useEffect(() => {
    onFinalRef.current = onFinal;
  }, [onFinal]);

  const stop = useCallback(() => {
    recRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Ctor = getSpeechRecognition();
    if (!Ctor || recRef.current) return;
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]!;
        const text = r[0]?.transcript ?? "";
        if (r.isFinal) onFinalRef.current(text.trim());
        else live += text;
      }
      setInterim(live);
    };
    rec.onerror = (e) => {
      if (e.error !== "aborted") setError(speechErrorMessage(e.error));
    };
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
      setInterim("");
    };
    setError(null);
    try {
      rec.start();
      recRef.current = rec;
      setListening(true);
    } catch {
      setError(speechErrorMessage("start"));
    }
  }, [lang]);

  // Stop listening when the component unmounts (e.g. moving to the next question).
  useEffect(() => () => recRef.current?.abort(), []);

  return { supported, listening, interim, error, start, stop };
}
