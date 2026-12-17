import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export type AutosaveStatus = "saved" | "pending" | "saving" | "error";

/**
 * Debounced autosave. `value` is compared by its JSON, so re-renders with equal data don't save.
 *  - changes wait `delay` ms, then one save runs at a time; edits made during a save are saved next
 *  - a failed save keeps the changes and exposes `retry()`
 *  - `flush()` saves now (e.g. before exporting) and resolves once the server has the latest value
 */
export function useAutosave<T>(value: T, save: (value: T) => Promise<unknown>, { delay = 800 }: { delay?: number } = {}) {
  const serialized = JSON.stringify(value);
  const lastSaved = useRef(serialized);
  const latest = useRef({ value, serialized });
  const saveRef = useRef(save);
  useLayoutEffect(() => {
    latest.current = { value, serialized };
    saveRef.current = save;
  });

  const [status, setStatus] = useState<AutosaveStatus>("saved");
  const [error, setError] = useState<unknown>(null);
  const [savedCount, setSavedCount] = useState(0);
  const inFlight = useRef<Promise<void> | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const run = useCallback(async function run(): Promise<void> {
    window.clearTimeout(timer.current);
    if (inFlight.current) {
      await inFlight.current;
      if (latest.current.serialized !== lastSaved.current) return run();
      return;
    }
    const { value: v, serialized: s } = latest.current;
    if (s === lastSaved.current) {
      setStatus("saved");
      return;
    }
    setStatus("saving");
    const p = (async () => {
      try {
        await saveRef.current(v);
        lastSaved.current = s;
        setError(null);
        setSavedCount((n) => n + 1);
        setStatus(latest.current.serialized === s ? "saved" : "pending");
      } catch (err) {
        setError(err);
        setStatus("error");
        throw err;
      } finally {
        inFlight.current = null;
      }
    })();
    inFlight.current = p.catch(() => {});
    await p;
    if (latest.current.serialized !== lastSaved.current) return run();
  }, []);

  useEffect(() => {
    if (serialized === lastSaved.current) {
      setStatus((s) => (s === "pending" ? "saved" : s)); // edits undone before the save ran
      return;
    }
    setStatus((s) => (s === "saving" ? s : "pending"));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void run().catch(() => {}), delay);
    return () => window.clearTimeout(timer.current);
  }, [serialized, delay, run]);

  // Warn before closing the tab with unsaved edits.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (latest.current.serialized !== lastSaved.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  // Leaving the page mid-debounce still saves.
  useEffect(
    () => () => {
      if (latest.current.serialized !== lastSaved.current && !inFlight.current) void saveRef.current(latest.current.value).catch(() => {});
    },
    [],
  );

  const retry = useCallback(() => run().catch(() => {}), [run]);
  const flush = useCallback(() => run(), [run]);

  return { status, error, savedCount, retry, flush };
}
