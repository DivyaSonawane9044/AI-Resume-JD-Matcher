import { useEffect, useRef, useState } from "react";
import { Minus, Pause, Play, Plus, ScrollText } from "lucide-react";
import { cn } from "../../lib/cn";

const SIZES = ["text-base", "text-lg", "text-xl", "text-2xl"] as const;
const btn = "inline-flex h-9 w-9 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50";

/** Script panel to read from while recording, with optional slow auto-scroll and text size. */
export function Teleprompter({ script, note }: { script: string; note?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(1);
  const [scrolling, setScrolling] = useState(false);

  useEffect(() => {
    if (!scrolling) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const el = boxRef.current;
      if (!el) return;
      el.scrollTop += ((now - last) / 1000) * 18; // ~18 px/s ≈ comfortable reading pace
      last = now;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 1) return setScrolling(false);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [scrolling]);

  return (
    <section aria-labelledby="teleprompter-title" className="flex h-full min-w-0 flex-col rounded-card border border-border bg-surface p-4 shadow-card">
      <div className="flex items-center gap-2">
        <ScrollText className="h-4 w-4 text-accent-text" aria-hidden />
        <h2 id="teleprompter-title" className="flex-1 text-sm font-semibold text-fg">
          Teleprompter
        </h2>
        <button type="button" className={btn} onClick={() => setSize((s) => Math.max(0, s - 1))} disabled={size === 0} aria-label="Smaller text">
          <Minus className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" className={btn} onClick={() => setSize((s) => Math.min(SIZES.length - 1, s + 1))} disabled={size === SIZES.length - 1} aria-label="Larger text">
          <Plus className="h-4 w-4" aria-hidden />
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => {
            if (!scrolling && boxRef.current && boxRef.current.scrollTop + boxRef.current.clientHeight >= boxRef.current.scrollHeight - 1) boxRef.current.scrollTop = 0;
            setScrolling((s) => !s);
          }}
          aria-pressed={scrolling}
          aria-label={scrolling ? "Pause auto-scroll" : "Start auto-scroll"}
          disabled={!script}
        >
          {scrolling ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
        </button>
      </div>
      <div
        ref={boxRef}
        tabIndex={0}
        aria-label="Script"
        className={cn(
          "mt-3 max-h-72 min-h-40 flex-1 overflow-y-auto rounded-lg bg-surface-2 p-4 leading-relaxed text-fg focus-visible:outline-2 focus-visible:outline-ring lg:max-h-96",
          SIZES[size],
        )}
      >
        {script ? <p className="whitespace-pre-line">{script}</p> : <p className="text-sm text-fg-muted">Fill in your profile to get a starter script here.</p>}
      </div>
      {note && <p className="mt-2 text-xs text-fg-muted">{note}</p>}
    </section>
  );
}
