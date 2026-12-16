"use client";

// The product window under the hero: one space as a hybrid of a document and
// a whiteboard. An outline on the left reads like a doc; on the right the same
// content sits as linked conversation cards, each with a title, body, lists
// and references to the cards it answers. Drawn at a fixed size and scaled to
// fit. Cards arrive one by one on load, the links draw in, then it rests.
import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";

const W = 1160;
const H = 604;
const RAIL = 184;

type C = {
  id: string;
  n: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: string;
  tone: string;
  who: string;
  title: string;
  body?: string;
  list?: { t: string; done?: boolean; ref?: string }[];
  refs?: string;
  foot?: string;
};

const X1 = 204;
const X2 = 532;
const X3 = 850;
const CARDS: C[] = [
  {
    id: "q",
    n: 12,
    x: X1,
    y: 28,
    w: 300,
    h: 286,
    kind: "Question · Seed",
    tone: "#4f50ef",
    who: "Amit · Mon",
    title: "Should billing move to usage-based pricing this quarter?",
    body: "Mid-market deals stall on seat counts. Finance wants revenue to follow usage. Before we commit, what breaks?",
    list: [
      { t: "Pricing page draft", done: true },
      { t: "Metering accuracy", ref: "#14" },
      { t: "Annual plans", ref: "#13" },
    ],
  },
  {
    id: "r",
    n: 13,
    x: X1,
    y: 342,
    w: 300,
    h: 192,
    kind: "Risk",
    tone: "#b85c0a",
    who: "Arun · Tue",
    title: "Annual customers could get a surprise bill.",
    body: "About a third of revenue is on annual plans. A switch mid-term reads as a price rise.",
    refs: "↳ answers #12",
  },
  {
    id: "c",
    n: 14,
    x: X2,
    y: 28,
    w: 290,
    h: 176,
    kind: "Claim · Discovery",
    tone: "#0ea3c3",
    who: "Lena · Mon",
    title: "Event-driven billing makes this easy to ship.",
    body: "We already emit an event per API call. Meter them and invoice monthly.",
    refs: "↳ answers #12",
  },
  {
    id: "k",
    n: 17,
    x: X2,
    y: 232,
    w: 290,
    h: 222,
    kind: "Counter-claim",
    tone: "#c2417a",
    who: "Marcus · Tue",
    title: "Retries arrive out of order, so events can double-count.",
    body: "In last week's logs, 0.8% of events came in twice. Naive metering bills them twice.",
    refs: "↳ challenges #14",
    foot: "evt_9f2a… ×2",
  },
  {
    id: "e",
    n: 19,
    x: X3,
    y: 28,
    w: 286,
    h: 176,
    kind: "Evidence",
    tone: "#1c7548",
    who: "Priya · Wed",
    title: "Webhooks are delivered at least once.",
    body: "The provider's docs say to dedupe on an idempotency key.",
    refs: "↳ supports #17",
  },
  {
    id: "d",
    n: 21,
    x: X3,
    y: 232,
    w: 286,
    h: 302,
    kind: "Decision",
    tone: "var(--mk-ink)",
    who: "Converged · Wed",
    title: "Patch the sync pipeline with idempotency keys. Revisit in Q2.",
    list: [
      { t: "Duplicates are real", ref: "#17" },
      { t: "At-least-once delivery", ref: "#19" },
      { t: "Annual plans wait for renewal", ref: "#13" },
    ],
    foot: "3 of 4 agreed · Arun: timing",
  },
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

const OUTLINE: { phase: string; tone: string; items: string[] }[] = [
  { phase: "Seed", tone: "#4f50ef", items: ["The question"] },
  { phase: "Discovery", tone: "#0ea3c3", items: ["Event-driven billing", "Retries double-count", "At-least-once delivery"] },
  { phase: "Hypothesis", tone: "#b85c0a", items: ["Annual plan risk"] },
  { phase: "Decision", tone: "#0d0e18", items: ["Patch with keys"] },
];

const at = (id: string) => CARDS.find((c) => c.id === id)!;
function path(a: C, b: C) {
  if (a.x === b.x) {
    const x = a.x + a.w / 2;
    return `M ${x} ${a.y + a.h} L ${x} ${b.y}`;
  }
  const x1 = a.x + a.w;
  const y1 = a.y + 64;
  const x2 = b.x;
  const y2 = b.y + 64;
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
    <div className="mk-hard overflow-hidden rounded-[6px] bg-white">
      <style>{`
        @keyframes hw-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
        @keyframes hw-draw { from { stroke-dashoffset: 400; } to { stroke-dashoffset: 0; } }
        .hw-card { opacity: 0; animation: hw-in 600ms cubic-bezier(.2,.7,.2,1) forwards; }
        .hw-link { stroke-dasharray: 400; stroke-dashoffset: 400; animation: hw-draw 900ms ease-out forwards; }
        @media (prefers-reduced-motion: reduce) { .hw-card, .hw-link { animation: none; opacity: 1; stroke-dashoffset: 0; } }
      `}</style>
      {/* Window bar */}
      <div className="flex items-center gap-3 border-b border-[var(--mk-ink)] px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden>
          <i className="block h-2.5 w-2.5 border border-[var(--mk-ink)] bg-[var(--mk-indigo)]" />
          <i className="block h-2.5 w-2.5 border border-[var(--mk-ink)] bg-[var(--mk-cyan)]" />
          <i className="block h-2.5 w-2.5 border border-[var(--mk-ink)] bg-white" />
        </span>
        <span className="mk-pixel truncate text-[10.5px] text-[var(--mk-ink-2)]">Space · Usage-based pricing</span>
        <span className="mk-pixel ml-auto hidden gap-1 text-[9.5px] text-[var(--mk-ink-2)] sm:flex">
          {["Seed", "Discovery", "Hypothesis", "Decision"].map((p, i) => (
            <span key={p} className={`rounded-[3px] border px-1.5 py-0.5 ${i === 3 ? "border-[var(--mk-ink)] bg-[var(--mk-ink)] text-white" : "border-[var(--mk-rule)] bg-white"}`}>
              {p}
            </span>
          ))}
        </span>
      </div>
      <div
        ref={frame}
        className="relative w-full bg-[var(--mk-paper)]"
        style={{ height: H * scale }}
        role="img"
        aria-label="A Collabrr space, half document and half whiteboard: an outline of the discussion beside linked cards for a question, a claim, a counter-claim, evidence and a risk, converging on a decision that cites the cards behind it"
      >
        <div className="absolute left-0 top-0 origin-top-left" style={{ width: W, height: H, transform: `scale(${scale})` }}>
          {/* Doc outline */}
          <div className="absolute left-0 top-0 h-full border-r border-[var(--mk-ink)] bg-white px-5 py-6" style={{ width: RAIL }}>
            <p className="text-[15px] font-bold leading-tight tracking-[-0.03em] text-[var(--mk-ink)]">Usage-based pricing</p>
            <p className="mt-1 text-[11.5px] text-[var(--mk-ink-2)]">6 cards · 5 people · 3 days</p>
            <p className="mk-pixel mt-6 text-[9.5px] text-[var(--mk-ink-2)]">Outline</p>
            <div className="mt-2 space-y-3.5">
              {OUTLINE.map((o) => (
                <div key={o.phase}>
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--mk-ink)]">
                    <span className="h-2 w-2" style={{ background: o.tone }} />
                    {o.phase}
                  </p>
                  <ul className="mt-1 space-y-1 border-l border-[var(--mk-rule)] pl-3 text-[12px] leading-snug text-[var(--mk-ink-2)]">
                    {o.items.map((it) => (
                      <li key={it} className={it === "Patch with keys" ? "font-semibold text-[var(--mk-indigo)]" : ""}>
                        {it}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Whiteboard */}
          <div className="mk-grid absolute top-0 h-full" style={{ left: RAIL, width: W - RAIL }} />
          <svg className="absolute inset-0" width={W} height={H} aria-hidden>
            {LINKS.map(([a, b], i) => (
              <path key={a + b} d={path(at(a), at(b))} className="hw-link" fill="none" stroke="#0d0e18" strokeOpacity={0.35} strokeWidth={1.5} style={{ animationDelay: `${700 + i * 160}ms` }} />
            ))}
          </svg>
          {CARDS.map((c, i) => (
            <div
              key={c.id}
              className="hw-card mk-hard-sm absolute flex flex-col rounded-[5px] bg-white px-4 py-3.5"
              style={{ left: c.x, top: c.y, width: c.w, height: c.h, animationDelay: `${i * 140}ms`, boxShadow: c.id === "d" ? "3px 3px 0 var(--mk-indigo)" : undefined }}
            >
              <div className="flex items-center gap-2">
                <span className="h-2 w-2" style={{ background: c.tone }} />
                <span className="mk-pixel text-[9.5px]" style={{ color: c.tone }}>
                  #{c.n} · {c.kind}
                </span>
                <span className="ml-auto text-[11px] text-[var(--mk-ink-2)]">{c.who}</span>
              </div>
              <p className="mt-2 text-[15px] font-bold leading-[1.3] tracking-[-0.02em] text-[var(--mk-ink)]">{c.title}</p>
              {c.body && <p className="mt-1.5 text-[13px] leading-[1.45] text-[var(--mk-ink-2)]">{c.body}</p>}
              {c.list && (
                <>
                  {c.id === "d" && <p className="mk-pixel mt-3 text-[9px] text-[var(--mk-ink-2)]">Why · traced</p>}
                  <ul className="mt-2 space-y-1.5 text-[12.5px] text-[var(--mk-ink)]">
                    {c.list.map((l) => (
                      <li key={l.t} className="flex items-center gap-2">
                        {c.id === "d" ? (
                          <span className="h-1.5 w-1.5 shrink-0 bg-[var(--mk-indigo)]" />
                        ) : (
                          <span className={`grid h-3.5 w-3.5 shrink-0 place-items-center border border-[var(--mk-ink)] text-[9px] leading-none ${l.done ? "bg-[var(--mk-ink)] text-white" : ""}`}>{l.done ? "✓" : ""}</span>
                        )}
                        <span className={l.done ? "text-[var(--mk-ink-2)] line-through" : ""}>{l.t}</span>
                        {l.ref && <span className="ml-auto rounded-[3px] bg-[var(--mk-indigo-soft)] px-1.5 py-px text-[11px] font-semibold text-[var(--mk-indigo-deep)]">{l.ref}</span>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {(c.refs || c.foot) && (
                <div className="mt-auto flex items-center gap-2 pt-2 text-[11.5px] text-[var(--mk-ink-2)]">
                  {c.refs && <span className="font-semibold text-[var(--mk-indigo-deep)]">{c.refs}</span>}
                  {c.foot && <span className={`ml-auto ${c.id === "k" ? "rounded-[3px] border border-[var(--mk-rule)] bg-[var(--mk-paper)] px-1.5 py-px font-mono text-[11px]" : ""}`}>{c.foot}</span>}
                </div>
              )}
            </div>
          ))}
          {/* AI reading of the space */}
          <div className="hw-card mk-hard-sm absolute left-[204px] top-[554px] flex items-center gap-2 rounded-[4px] bg-[var(--mk-indigo-soft)] px-3.5 py-2 text-[13px] text-[var(--mk-indigo-deep)]" style={{ animationDelay: "1900ms" }}>
            <Sparkles className="h-4 w-4" aria-hidden />
            <span>
              <b className="font-semibold">Where it stands:</b> split on the approach, agreed on the risk. Marcus&apos;s counter (#17) shaped the call.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
