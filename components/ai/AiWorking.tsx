"use client";

// What a person sees while the AI works: a small pixel sweep, the step it is
// likely on, a segmented track, a timer and Stop. Steps advance on a clock
// and the last one holds until the answer arrives, so nothing claims to be
// done before it is.
import { useEffect, useState } from "react";

export type AiStage = { label: string; /** Seconds before moving on. */ secs: number };

const COLS = 4;
const ROWS = 2;

function PixelSweep() {
  return (
    <span className="grid shrink-0 gap-[2px]" style={{ gridTemplateColumns: `repeat(${COLS}, 4px)` }} aria-hidden>
      {Array.from({ length: COLS * ROWS }, (_, i) => (
        <span key={i} className="ai-px h-[4px] w-[4px]" style={{ animationDelay: `${((i % COLS) + Math.floor(i / COLS)) * 110}ms` }} />
      ))}
    </span>
  );
}

export default function AiWorking({
  stages,
  onStop,
  ghost = false,
}: {
  stages: AiStage[];
  onStop?: () => void;
  /** A few faint lines under it, for work that writes a doc. */
  ghost?: boolean;
}) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const t0 = Date.now();
    const t = setInterval(() => setSecs(Math.floor((Date.now() - t0) / 1000)), 250);
    return () => clearInterval(t);
  }, []);

  // The step for the time elapsed; the last one holds until the result.
  let at = 0;
  for (let i = 0, acc = 0; i < stages.length - 1; i++) {
    acc += stages[i].secs;
    if (secs >= acc) at = i + 1;
  }

  return (
    <div className="ai-fade-in py-1" role="status" aria-live="polite">
      <div className="flex items-center gap-2.5">
        <PixelSweep />
        <span key={at} className="ai-fade-in min-w-0 flex-1 truncate text-[13px] font-medium tracking-tight">
          {stages[at]?.label}
        </span>
        <span className="shrink-0 tabular-nums text-[12px] text-[#8a8ea0]">{secs}s</span>
        {onStop && (
          <button type="button" onClick={onStop} className="shrink-0 text-[12px] font-semibold text-[var(--mk-ink-2)] hover:text-[var(--mk-ink)] hover:underline">
            Stop
          </button>
        )}
      </div>
      <div className="mt-2 flex gap-[3px]" aria-hidden>
        {stages.map((s, i) => (
          <span
            key={s.label}
            className={`h-[3px] flex-1 transition-colors duration-500 ${i < at ? "bg-[var(--mk-indigo)]" : i === at ? "ai-px" : "bg-[var(--mk-rule)]"}`}
          />
        ))}
      </div>
      {ghost && (
        <div className="mt-3 space-y-2" aria-hidden>
          {[88, 72, 80].map((w, i) => (
            <div key={w} className="ai-scan h-2 rounded-[2px] bg-[var(--mk-rule)]/70" style={{ width: `${w}%`, animationDelay: `${i * 150}ms` }} />
          ))}
        </div>
      )}
    </div>
  );
}
