"use client";

// What a person sees while the AI works: a phosphor pixel sweep, the step
// it is likely on (steps advance on a clock and the last one holds until the
// answer arrives, so nothing claims to be done before it is), a timer, a
// ghost of the doc filling in, and a way to stop.
import { useEffect, useState } from "react";
import { Check, Square } from "lucide-react";

export type AiStage = { label: string; /** Seconds before moving on. */ secs: number };

const COLS = 7;
const ROWS = 3;

function PixelSweep() {
  return (
    <span className="grid shrink-0 gap-[2px]" style={{ gridTemplateColumns: `repeat(${COLS}, 5px)` }} aria-hidden>
      {Array.from({ length: COLS * ROWS }, (_, i) => {
        const x = i % COLS;
        const y = Math.floor(i / COLS);
        return <span key={i} className="ai-px h-[5px] w-[5px]" style={{ animationDelay: `${(x + y) * 90}ms` }} />;
      })}
    </span>
  );
}

/** A doc taking shape: heading, lines, a chart, a picture, appearing in turn. */
function GhostDoc({ step }: { step: number }) {
  const show = (n: number) => step >= n;
  return (
    <div className="space-y-2.5 rounded-[5px] border border-dashed border-[#b6b8c2] bg-white p-3" aria-hidden>
      <div className="ai-scan h-3.5 w-[55%] rounded-[2px] bg-[var(--mk-ink)]/80" />
      {[92, 78, 85].map((w, i) => (
        <div key={w} className="ai-scan ai-rise h-2 rounded-[2px] bg-[var(--mk-rule)]" style={{ width: `${w}%`, animationDelay: `${i * 120}ms` }} />
      ))}
      {show(1) && (
        <div className="ai-rise grid grid-cols-[1.1fr_1fr] gap-2.5">
          <div className="flex h-16 items-end gap-1.5 rounded-[3px] border border-[var(--mk-rule)] px-2 pb-1.5 pt-2">
            {[0.55, 0.85, 0.4, 1, 0.7].map((h, i) => (
              <span
                key={i}
                className="ai-bar flex-1 bg-[var(--mk-indigo)]"
                style={{ height: `${h * 100}%`, animationDelay: `${i * 160}ms`, opacity: 0.55 + h * 0.4 }}
              />
            ))}
          </div>
          <div className="ai-dither rounded-[3px] border border-[var(--mk-rule)] opacity-60" />
        </div>
      )}
      {show(2) &&
        [70, 88].map((w, i) => (
          <div key={w} className="ai-scan ai-rise h-2 rounded-[2px] bg-[var(--mk-rule)]" style={{ width: `${w}%`, animationDelay: `${i * 120}ms` }} />
        ))}
    </div>
  );
}

export default function AiWorking({
  stages,
  onStop,
  ghost = false,
  note,
}: {
  stages: AiStage[];
  onStop?: () => void;
  /** Show a ghost doc taking shape under the steps. */
  ghost?: boolean;
  /** A line under it, e.g. "Images take a little longer". */
  note?: string;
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
    <div className="ai-fade-in space-y-3 rounded-[5px] border border-[var(--mk-ink)] bg-[var(--mk-paper)] p-3 shadow-[2px_2px_0_var(--mk-ink)]" role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <PixelSweep />
        <span key={at} className="ai-caret ai-fade-in min-w-0 flex-1 truncate text-[13.5px] font-semibold tracking-tight">
          {stages[at]?.label}
        </span>
        <span className="mk-pixel shrink-0 tabular-nums text-[11px] text-[var(--mk-ink-2)]">{secs}s</span>
        {onStop && (
          <button
            type="button"
            onClick={onStop}
            className="inline-flex shrink-0 items-center gap-1 rounded-[3px] border border-[var(--mk-ink)] bg-white px-2 py-0.5 text-[11.5px] font-semibold hover:bg-[var(--mk-indigo-soft)]"
          >
            <Square className="h-2.5 w-2.5 fill-current" /> Stop
          </button>
        )}
      </div>

      <ol className="space-y-1">
        {stages.map((s, i) => (
          <li
            key={s.label}
            className={`flex items-center gap-2 text-[12.5px] tracking-tight transition-colors ${
              i < at ? "text-[var(--mk-ink-2)]" : i === at ? "font-semibold text-[var(--mk-ink)]" : "text-[#9a9db0]"
            }`}
          >
            <span
              className={`grid h-3.5 w-3.5 shrink-0 place-items-center border ${
                i < at
                  ? "border-[var(--mk-green)] bg-[var(--mk-green)] text-white"
                  : i === at
                    ? "ai-px border-[var(--mk-indigo)]"
                    : "border-[var(--mk-rule)] bg-white"
              }`}
            >
              {i < at && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
            </span>
            {s.label}
          </li>
        ))}
      </ol>

      {ghost && <GhostDoc step={Math.min(at, 2)} />}
      {note && <p className="text-[11.5px] text-[var(--mk-ink-2)]">{note}</p>}
    </div>
  );
}
