"use client";

// Fold 4's picture: the same owner, a different aim. Left, the direction is
// one senior view with small gap fills. Right, every view pulls, and the
// result (still owned at the top) lands closer to what holds up. Vectors
// draw in when the figure comes into view.
import { useEffect, useRef, useState } from "react";

type V = { dx: number; dy: number; color: string; label: string; lx?: number; ly?: number; anchor?: "start" | "end" };

const LEFT: V[] = [
  { dx: 150, dy: -96, color: "#4f50ef", label: "Director", lx: 8, ly: -6 },
  { dx: -26, dy: -20, color: "#8a8ea0", label: "gap fill", lx: -6, ly: -4, anchor: "end" },
  { dx: 18, dy: 30, color: "#8a8ea0", label: "gap fill", lx: 6, ly: 14 },
];
const RIGHT: V[] = [
  { dx: 140, dy: -70, color: "#4f50ef", label: "Director", lx: 8, ly: -6 },
  { dx: -10, dy: -100, color: "#0ea3c3", label: "PM", lx: -6, ly: -6, anchor: "end" },
  { dx: 60, dy: 70, color: "#d9487f", label: "Engineer", lx: 8, ly: 14 },
  { dx: 110, dy: 10, color: "#1c7548", label: "Designer", lx: 8, ly: 5 },
];
const sum = (vs: V[], k: number) => vs.reduce((a, v) => ({ dx: a.dx + v.dx * k, dy: a.dy + v.dy * k }), { dx: 0, dy: 0 });

function Panel({ ox, oy, vs, scale, title, sub, on, target }: { ox: number; oy: number; vs: V[]; scale: number; title: string; sub: string; on: boolean; target: [number, number] }) {
  const r = sum(vs, scale);
  return (
    <g>
      {/* What holds up */}
      <circle cx={ox + target[0]} cy={oy + target[1]} r={16} fill="#1c7548" fillOpacity={0.08} stroke="#1c7548" strokeDasharray="3 4" />
      <text x={ox + target[0]} y={oy + target[1] - 24} textAnchor="middle" className="fill-[#1c7548] text-[12px]">
        what holds up
      </text>
      {vs.map((v, i) => (
        <g key={i} className={on ? "fz-in" : "opacity-0"} style={{ animationDelay: `${200 + i * 180}ms` }}>
          <line x1={ox} y1={oy} x2={ox + v.dx * scale} y2={oy + v.dy * scale} stroke={v.color} strokeWidth={2} markerEnd={`url(#fz-${v.color.slice(1)})`} />
          <text x={ox + v.dx * scale + (v.lx ?? 0)} y={oy + v.dy * scale + (v.ly ?? 0)} textAnchor={v.anchor ?? "start"} className="text-[12.5px]" fill={v.color}>
            {v.label}
          </text>
        </g>
      ))}
      <g className={on ? "fz-in" : "opacity-0"} style={{ animationDelay: `${300 + vs.length * 180}ms` }}>
        <line x1={ox} y1={oy} x2={ox + r.dx} y2={oy + r.dy} stroke="#0d0e18" strokeWidth={3} strokeDasharray="8 6" markerEnd="url(#fz-0d0e18)" />
      </g>
      <circle cx={ox} cy={oy} r={4} fill="#0d0e18" />
      <text x={ox - 84} y={oy + 150} className="fill-[var(--mk-ink)] text-[15px] font-semibold">
        {title}
      </text>
      <text x={ox - 84} y={oy + 172} className="fill-[var(--mk-ink-2)] text-[13.5px]">
        {sub}
      </text>
    </g>
  );
}

export default function Forces() {
  const ref = useRef<SVGSVGElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setOn(true), { threshold: 0.35 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const colors = ["#4f50ef", "#0ea3c3", "#d9487f", "#1c7548", "#8a8ea0", "#0d0e18"];
  return (
    <svg ref={ref} viewBox="0 0 760 340" className="mx-auto block w-full max-w-[820px]" role="img" aria-label="Two force diagrams. Left: the direction is one senior view plus small gap fills, and misses what holds up. Right: every view pulls; the decision is still owned at the top but lands on what holds up.">
      <style>{`@keyframes fz-in { from { opacity: 0; } to { opacity: 1; } } .fz-in { opacity: 0; animation: fz-in 500ms ease forwards; } @media (prefers-reduced-motion: reduce) { .fz-in { animation: none; opacity: 1; } }`}</style>
      <defs>
        {colors.map((c) => (
          <marker key={c} id={`fz-${c.slice(1)}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0 0L10 5L0 10z" fill={c} />
          </marker>
        ))}
      </defs>
      <line x1={380} y1={20} x2={380} y2={320} stroke="var(--mk-rule)" />
      <Panel ox={110} oy={160} vs={LEFT} scale={1} title="Aimed by one view" sub="Owned at the top. Easy to miss, likely to reverse." on={on} target={[205, -10]} />
      <Panel ox={470} oy={160} vs={RIGHT} scale={0.62} title="Aimed by everyone" sub="Still owned at the top. Lands on what holds up." on={on} target={[186, -56]} />
    </svg>
  );
}
