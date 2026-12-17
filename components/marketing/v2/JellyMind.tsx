"use client";

// Fold 2's picture: three solid spheres that only touch at the surface (a
// meeting) soften into jelly that overlaps deeply (Collabrr). In the solid
// state the gaps get filled in the dominant view and the direction comes
// from the top; in the jelly state a shared core forms and the direction
// leaves from it. Loops while on screen, with a Pause / Loop control and a
// progress line; either state can be pinned, and the loop resumes from where
// the picture is, without a jump.
import { useEffect, useRef, useState } from "react";
import { Pause, Repeat } from "lucide-react";

const VW = 720;
const VH = 440;
const CX = 360;
const CY = 262;

type Blob = { name: string; color: string; sx: number; sy: number; phase: number; lx: number; ly: number };
// Solid: three tangent spheres (r 92) on a triangle around the centre.
const R_SOLID = 92;
const R_JELLY = 112;
const PULL = 0.5; // how far each centre moves toward the core in jelly
const BLOBS: Blob[] = [
  { name: "Director", color: "#4f50ef", sx: 360, sy: 156, phase: 0, lx: -0.8, ly: -0.6 },
  { name: "PM", color: "#0ea3c3", sx: 268, sy: 315, phase: 2.1, lx: -1, ly: 0.6 },
  { name: "Engineer", color: "#d9487f", sx: 452, sy: 315, phase: 4.2, lx: 1, ly: 0.6 },
];

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

function blobPath(cx: number, cy: number, r: number, amp: number, t: number, phase: number) {
  const n = 72;
  let d = "";
  for (let i = 0; i <= n; i++) {
    const th = (i / n) * Math.PI * 2;
    const k = 1 + amp * (Math.sin(3 * th + t * 1.3 + phase) * 0.6 + Math.sin(5 * th - t * 0.9 + phase * 1.7) * 0.4);
    const x = cx + Math.cos(th) * r * k;
    const y = cy + Math.sin(th) * r * k;
    d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d + "Z";
}

// Loop: hold solid, melt, hold jelly, firm up again.
const HOLD_SOLID = 2800;
const MELT = 1900;
const HOLD_JELLY = 4600;
const FIRM = 1300;
const LOOP = HOLD_SOLID + MELT + HOLD_JELLY + FIRM;
function loopP(ms: number) {
  const x = ms % LOOP;
  if (x < HOLD_SOLID) return 0;
  if (x < HOLD_SOLID + MELT) return ease((x - HOLD_SOLID) / MELT);
  if (x < HOLD_SOLID + MELT + HOLD_JELLY) return 1;
  return 1 - ease((x - HOLD_SOLID - MELT - HOLD_JELLY) / FIRM);
}

export default function JellyMind() {
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [still, setStill] = useState(false);
  const [pin, setPin] = useState<0 | 1 | null>(null);
  const [paused, setPaused] = useState(false);
  const [p, setP] = useState(0);
  const [t, setT] = useState(0);
  const pRef = useRef(0);
  // Loop clock: only runs while looping, so pausing and resuming don't jump.
  const clock = useRef(0);
  const [lp, setLp] = useState(0); // progress through the current cycle, 0..1
  const playing = pin === null && !paused && !still;

  // Resume the loop from where the picture is: solid starts the cycle,
  // jelly picks up at the start of the jelly hold.
  const loop = () => {
    if (pin !== null) clock.current = pRef.current > 0.5 ? HOLD_SOLID + MELT : 0;
    setPin(null);
    setPaused(false);
  };
  const choose = (v: 0 | 1) => {
    setPin(v);
    setPaused(false);
  };

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setStill(true);
      setPin(1);
      setP(1);
    }
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.25 });
    if (root.current) io.observe(root.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || still) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      let next: number;
      if (pin === null) {
        if (!paused) clock.current += dt;
        next = paused ? pRef.current : loopP(clock.current);
        setLp((clock.current % LOOP) / LOOP);
      } else {
        // Ease toward the pinned state.
        const step = dt / 900;
        next = pin === 1 ? Math.min(1, pRef.current + step) : Math.max(0, pRef.current - step);
      }
      pRef.current = next;
      setP(next);
      setT(now / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible, still, pin, paused]);

  const e = pin === null ? p : ease(p);
  const r = mix(R_SOLID, R_JELLY, e);
  const amp = 0.05 * e;
  const centres = BLOBS.map((b) => ({ ...b, x: mix(b.sx, b.sx + (CX - b.sx) * PULL, e), y: mix(b.sy, b.sy + (CY - b.sy) * PULL, e) }));
  const solid = 1 - e;
  const jellyOn = e > 0.5;

  return (
    <div ref={root}>
      <div className="mb-5 flex justify-center">
        <div className="mk-hard-sm inline-flex rounded-[4px] bg-white p-1 text-[13.5px] font-semibold tracking-tight" role="group" aria-label="Choose a picture">
          {[
            { v: 0 as const, label: "A meeting" },
            { v: 1 as const, label: "Collabrr" },
          ].map((o) => {
            const on = pin === null ? (o.v === 1 ? jellyOn : !jellyOn) : pin === o.v;
            return (
              <button
                key={o.v}
                type="button"
                aria-pressed={pin === o.v}
                onClick={() => choose(o.v)}
                className={`rounded-[3px] px-4 py-1.5 transition-colors ${on ? "bg-[var(--mk-ink)] text-white" : "text-[var(--mk-ink-2)] hover:text-[var(--mk-ink)]"}`}
              >
                {o.label}
              </button>
            );
          })}
          {!still && (
            <>
              <span aria-hidden className="mx-1 my-1 w-px bg-[var(--mk-rule)]" />
              <button
                type="button"
                onClick={() => (playing ? setPaused(true) : loop())}
                aria-label={playing ? "Pause the loop" : "Loop between the two pictures"}
                className="inline-flex min-w-[86px] items-center justify-center gap-1.5 rounded-[3px] px-3 py-1.5 text-[var(--mk-indigo)] hover:bg-[var(--mk-indigo-soft)]"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Repeat className="h-3.5 w-3.5" />}
                {playing ? "Pause" : "Loop"}
              </button>
            </>
          )}
        </div>
      </div>
      {/* Where the loop is in its cycle; it stays put while paused or pinned */}
      {!still && (
        <div className="mx-auto -mt-3 mb-5 h-[3px] w-[220px] overflow-hidden rounded-full bg-[var(--mk-rule)]" aria-hidden>
          <div className="h-full bg-[var(--mk-indigo)] transition-opacity duration-300" style={{ width: `${lp * 100}%`, opacity: pin === null ? 1 : 0.25 }} />
        </div>
      )}

      <svg viewBox={`0 0 ${VW} ${VH}`} className="mx-auto block w-full max-w-[760px]" role="img" aria-label={jellyOn ? "Soft views overlap deeply and form a shared core; the direction leaves from the core." : "Solid views touch only at the surface; gaps are filled in the dominant view; the direction comes from the top."}>
        <defs>
          <radialGradient id="jm-hl" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="45%" stopColor="#fff" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.18" />
          </radialGradient>
          <radialGradient id="jm-core">
            <stop offset="0%" stopColor="#fff" stopOpacity="1" />
            <stop offset="60%" stopColor="#fff" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <marker id="jm-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0L10 5L0 10z" fill="var(--mk-ink)" />
          </marker>
        </defs>

        {/* Bodies: solid spheres fade into translucent jelly */}
        <g style={{ isolation: "isolate" }}>
          {centres.map((b) => (
            <path
              key={b.name}
              d={blobPath(b.x, b.y, r, amp, t, b.phase)}
              fill={b.color}
              fillOpacity={mix(0.92, 0.32, e)}
              stroke={b.color}
              strokeWidth={1.5}
              strokeOpacity={mix(0, 0.8, e)}
              style={{ mixBlendMode: e > 0.05 ? "multiply" : "normal" }}
            />
          ))}
        </g>
        {/* Sphere shading, only while solid */}
        {solid > 0.01 &&
          centres.map((b) => <circle key={b.name} cx={b.x} cy={b.y} r={r} fill="url(#jm-hl)" opacity={solid} />)}

        {/* Solid: a gap filled in the dominant view, and the direction from the top */}
        <g opacity={solid}>
          <circle cx={CX} cy={CY} r={13} fill="#f0a030" />
          <path d="M 360 64 L 360 18" stroke="var(--mk-ink)" strokeWidth={2} markerEnd="url(#jm-arrow)" opacity={0.85} />
          <text x={372} y={34} className="fill-[var(--mk-ink)] text-[13px]">
            direction from the top
          </text>
          <path d="M 372 254 L 500 224" stroke="var(--mk-ink-2)" strokeDasharray="2 4" />
          <text x={506} y={218} className="fill-[var(--mk-ink-2)] text-[13px]">
            gaps filled in
          </text>
          <text x={506} y={234} className="fill-[var(--mk-ink-2)] text-[13px]">
            the dominant view
          </text>
        </g>

        {/* Jelly: a shared core, and the direction leaving from it */}
        <g opacity={Math.max(0, (e - 0.55) / 0.45)}>
          <circle cx={CX} cy={CY} r={34} fill="url(#jm-core)" />
          <circle cx={CX} cy={CY} r={4} fill="var(--mk-ink)" />
          <path d={`M ${CX + 8} ${CY - 6} C 470 220, 560 140, 640 96`} stroke="var(--mk-ink)" strokeWidth={2} strokeDasharray="7 6" fill="none" markerEnd="url(#jm-arrow)" />
          <text x={560} y={74} className="fill-[var(--mk-ink)] text-[13.5px] font-semibold">
            the direction,
          </text>
          <text x={560} y={92} className="fill-[var(--mk-ink)] text-[13.5px] font-semibold">
            from what holds up
          </text>
          <path d={`M ${CX - 6} ${CY + 6} L 230 410`} stroke="var(--mk-ink-2)" strokeDasharray="2 4" />
          <text x={130} y={426} className="fill-[var(--mk-ink-2)] text-[13px]">
            a core none of them brought in
          </text>
        </g>

        {/* Names ride with their bodies */}
        {centres.map((b) => (
          <text
            key={b.name}
            x={b.x + b.lx * (r + 14)}
            y={b.y + b.ly * (r + 14) + (b.ly < 0 ? 0 : 5)}
            textAnchor={b.lx < 0 ? "end" : "start"}
            className="text-[14px] font-semibold"
            fill={b.color}
          >
            {b.name}
          </text>
        ))}
      </svg>

      <div className="mx-auto mt-6 grid max-w-[760px] gap-4 text-[15px] leading-[1.55] text-[var(--mk-ink-2)] sm:grid-cols-2">
        <p className={`transition-opacity duration-500 ${jellyOn ? "opacity-45" : "opacity-100"}`}>
          <span className="font-semibold text-[var(--mk-ink)]">In a meeting,</span> formed views touch only at the surface. People fill gaps in
          the dominant view, and rank sets the direction.
        </p>
        <p className={`transition-opacity duration-500 ${jellyOn ? "opacity-100" : "opacity-45"}`}>
          <span className="font-semibold text-[var(--mk-ink)]">In Collabrr,</span> views stay soft long enough to overlap. Each one reshapes the
          others, and the direction comes from the core they share.
        </p>
      </div>
    </div>
  );
}
