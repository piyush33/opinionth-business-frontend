"use client";

// The quiet product window under the hero: one space as linked
// conversation cards, drawn at a fixed size and scaled to fit. Cards arrive
// one by one on load, the links draw between them, then it rests.
import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";

const W = 1040;
const H = 500;
const CW = 270;
const CH = 112;

type C = { id: string; x: number; y: number; kind: string; tone: string; who: string; text: string };
const CARDS: C[] = [
  { id: "q", x: 36, y: 36, kind: "Question · Seed", tone: "#4f50ef", who: "Amit", text: "Should billing move to usage-based pricing this quarter?" },
  { id: "r", x: 36, y: 262, kind: "Risk", tone: "#b85c0a", who: "Arun", text: "Customers on annual plans could get a surprise bill." },
  { id: "c", x: 385, y: 36, kind: "Claim · Discovery", tone: "#0ea3c3", who: "Lena", text: "Event-driven billing makes usage pricing easy to ship." },
  { id: "k", x: 385, y: 262, kind: "Counter-claim", tone: "#c2417a", who: "Marcus", text: "Provider retries arrive out of order, so events can double-count." },
  { id: "e", x: 734, y: 36, kind: "Evidence", tone: "#1c7548", who: "Priya", text: "Docs: webhooks are delivered at least once. Use an idempotency key." },
  { id: "d", x: 734, y: 262, kind: "Decision · Backed by 3 of 4", tone: "#191919", who: "Converged", text: "Patch the sync pipeline with idempotency keys. Revisit in Q2." },
];
const LINKS: [string, string][] = [
  ["q", "c"],
  ["q", "r"],
  ["c", "k"],
  ["k", "e"],
  ["e", "d"],
  ["r", "k"],
  ["k", "d"],
];

const at = (id: string) => CARDS.find((c) => c.id === id)!;
function path(a: C, b: C) {
  if (a.x === b.x) {
    // Same column: bottom of one to top of the other.
    const x = a.x + CW / 2;
    return `M ${x} ${a.y + CH} L ${x} ${b.y}`;
  }
  const x1 = a.x + CW;
  const y1 = a.y + CH / 2;
  const x2 = b.x;
  const y2 = b.y + CH / 2;
  const mx = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
}

export default function HeroWindow() {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / W));
    if (frame.current) ro.observe(frame.current);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="overflow-hidden rounded-[14px] border border-[#e9e9e7] bg-white shadow-[0_24px_60px_-20px_rgba(15,15,15,0.18)]">
      <style>{`
        @keyframes hw-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
        @keyframes hw-draw { from { stroke-dashoffset: 400; } to { stroke-dashoffset: 0; } }
        .hw-card { opacity: 0; animation: hw-in 600ms cubic-bezier(.2,.7,.2,1) forwards; }
        .hw-link { stroke-dasharray: 400; stroke-dashoffset: 400; animation: hw-draw 900ms ease-out forwards; }
        @media (prefers-reduced-motion: reduce) { .hw-card, .hw-link { animation: none; opacity: 1; stroke-dashoffset: 0; } }
      `}</style>
      {/* Window bar */}
      <div className="flex items-center gap-3 border-b border-[#efefed] px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden>
          <i className="block h-2.5 w-2.5 rounded-full bg-[#e5e5e3]" />
          <i className="block h-2.5 w-2.5 rounded-full bg-[#e5e5e3]" />
          <i className="block h-2.5 w-2.5 rounded-full bg-[#e5e5e3]" />
        </span>
        <span className="truncate text-[12.5px] text-[#6b6b6b]">Space · Usage-based pricing</span>
        <span className="ml-auto hidden gap-1 text-[11px] text-[#8a8a8a] sm:flex">
          {["Seed", "Discovery", "Hypothesis", "Decision"].map((p, i) => (
            <span key={p} className={`rounded-[5px] px-1.5 py-0.5 ${i === 3 ? "bg-[#191919] text-white" : "bg-[#f6f5f4]"}`}>
              {p}
            </span>
          ))}
        </span>
      </div>
      <div ref={frame} className="relative w-full bg-[#fbfbfa]" style={{ height: H * scale }} role="img" aria-label="A Collabrr space: a question, claims, a counter-claim, evidence and a risk as linked cards, converging on a decision">
        <div className="absolute left-0 top-0 origin-top-left" style={{ width: W, height: H, transform: `scale(${scale})` }}>
          <svg className="absolute inset-0" width={W} height={H} aria-hidden>
            {LINKS.map(([a, b], i) => (
              <path key={a + b} d={path(at(a), at(b))} className="hw-link" fill="none" stroke="#cfcfcc" strokeWidth={1.5} style={{ animationDelay: `${700 + i * 160}ms` }} />
            ))}
          </svg>
          {CARDS.map((c, i) => (
            <div
              key={c.id}
              className="hw-card absolute rounded-[10px] border border-[#e9e9e7] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
              style={{ left: c.x, top: c.y, width: CW, height: CH, animationDelay: `${i * 140}ms`, borderColor: c.id === "d" ? "#191919" : undefined }}
            >
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ background: c.tone }} />
                <span className="text-[11.5px] font-medium" style={{ color: c.tone }}>
                  {c.kind}
                </span>
                <span className="ml-auto text-[11.5px] text-[#9b9a97]">{c.who}</span>
              </div>
              <p className="mt-2 text-[14.5px] leading-[1.4] tracking-[-0.01em] text-[#191919]">{c.text}</p>
            </div>
          ))}
          {/* AI reading of the space */}
          <div className="hw-card absolute left-[300px] top-[408px] flex items-center gap-2 rounded-full border border-[#e3e3ff] bg-[#f4f4ff] px-3.5 py-2 text-[13px] text-[#3132c2]" style={{ animationDelay: "1900ms" }}>
            <Sparkles className="h-4 w-4" aria-hidden />
            Where it stands: split on the approach, agreed on the risk. Marcus&apos;s counter shaped the call.
          </div>
        </div>
      </div>
    </div>
  );
}
