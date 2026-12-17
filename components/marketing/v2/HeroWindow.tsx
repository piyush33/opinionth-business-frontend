"use client";

// The product window under the hero: one space as linked cards on a
// whiteboard, with an outline beside it like a doc. Each card is drawn like
// the real one in the app (components/card.tsx): a kicker with the phase in
// indigo and roles in cyan, the title, an italic description, the text with
// card references, an optional image or web link, and a hairline footer with
// the author, card number and thinking shape (persona). Drawn at a fixed size
// and scaled to fit; cards
// arrive one at a time in the order the discussion happened, each link draws
// in as its card lands, and the topic emerges: the space starts as "Connected
// Collection" and AI re-reads its name after every card, as a real space's
// header does. The outline and the counts grow with it. Last, a dashed node
// shows where the discussion could go next (an AI-suggested card). Then it
// rests. Reduced motion shows the final state.
import { useEffect, useRef, useState } from "react";
import { ExternalLink, PenLine, Sparkles } from "lucide-react";
import { PixelIcon } from "@/components/marketing/Bitmap";

const W = 1160;
const H = 790;
const RAIL = 184;
const CW = 288;
const X = [208, 524, 840];

type C = {
  id: number;
  x: number;
  y: number;
  h: number;
  phase: string;
  roles: string[];
  title: string;
  desc: string;
  text: React.ReactNode;
  image?: "cohort";
  weblink?: boolean;
  who: string;
  /** Order the card joined the discussion (0 first). */
  step: number;
  selected?: boolean;
};

/** A card reference, in the app's indigo link style. */
const R = ({ n }: { n: number }) => <span className="font-semibold text-[var(--mk-indigo)]">#{n}</span>;

const CARDS: C[] = [
  {
    id: 12,
    step: 0,
    x: X[0],
    y: 28,
    h: 268,
    phase: "Seed",
    roles: ["Question"],
    title: "Rebuild the catalogue around one attribute model?",
    desc: "New categories take six weeks.",
    text: (
      <>
        Every category has its own tables. Can one schema stay fast (<R n={14} />), and what breaks downstream (<R n={13} />)?
      </>
    ),
    who: "amit",
  },
  {
    id: 13,
    step: 2,
    x: X[0],
    y: 324,
    h: 232,
    phase: "Hypothesis",
    roles: ["Risk"],
    title: "Partner feeds break if the schema changes",
    desc: "Three marketplaces read our export.",
    text: (
      <>
        A new format stops listings syncing. Mitigation: version the feed. Answers <R n={12} />.
      </>
    ),
    who: "arun",
  },
  {
    id: 14,
    step: 1,
    x: X[1],
    y: 28,
    h: 252,
    phase: "Discovery",
    roles: ["Claim"],
    title: "Generic attributes make a new category a config change",
    desc: "Merchandisers add attributes, no migrations.",
    text: (
      <>
        Categories become data, not code, and search and filters read one schema. Answers <R n={12} />.
      </>
    ),
    who: "lena",
  },
  {
    id: 17,
    step: 3,
    x: X[1],
    y: 308,
    h: 330,
    phase: "Hypothesis",
    roles: ["Counter-claim"],
    title: "Generic attributes slow every filter query",
    desc: "Each filtered attribute adds a join.",
    text: (
      <>
        In the prototype, latency triples past five filters. Challenges <R n={14} />.
      </>
    ),
    image: "cohort",
    who: "marcus",
  },
  {
    id: 19,
    step: 4,
    x: X[2],
    y: 28,
    h: 252,
    phase: "Discovery",
    roles: ["Evidence"],
    title: "Typed core plus indexed JSON attributes",
    desc: "From the database docs.",
    text: (
      <>
        Keep price, stock and SKU typed; put category attributes in indexed JSON. Supports <R n={17} />.
      </>
    ),
    weblink: true,
    who: "priya",
  },
  {
    id: 21,
    step: 5,
    x: X[2],
    y: 308,
    h: 286,
    phase: "Decision",
    roles: ["Convergence"],
    title: "Typed core, indexed JSON attributes, versioned feed",
    desc: "Backed by 3 of 4. Lena dissents: full EAV is more flexible.",
    text: (
      <>
        Generic joins are too slow (<R n={17} />), indexed JSON keeps filters fast (<R n={19} />), and partners get a versioned feed (<R n={13} />). Revisit after two new categories.
      </>
    ),
    who: "priya",
    selected: true,
  },
];

const LINKS: [number, number][] = [
  [12, 14],
  [12, 13],
  [14, 17],
  [17, 19],
  [19, 21],
  [13, 17],
  [17, 21],
];

// The outline grows with the cards: each item appears when its card does.
const OUTLINE: { phase: string; tone: string; items: { t: string; step: number }[] }[] = [
  { phase: "Seed", tone: "#4f50ef", items: [{ t: "The question", step: 0 }] },
  { phase: "Discovery", tone: "#0ea3c3", items: [{ t: "Generic attributes", step: 1 }, { t: "Typed core + JSON", step: 4 }] },
  { phase: "Hypothesis", tone: "#b85c0a", items: [{ t: "Partner feed risk", step: 2 }, { t: "Filters slow down", step: 3 }] },
  { phase: "Decision", tone: "#0d0e18", items: [{ t: "Hybrid schema", step: 5 }] },
];

// Timeline. A card lands every STEP ms; AI re-reads the topic just after.
const T0 = 300;
const STEP = 650;
const enter = (step: number) => T0 + step * STEP;
const reread = (step: number) => enter(step) + 350;
const LAST = 5;
const PILL_AT = enter(LAST) + 800;
const GHOST_AT = PILL_AT + 550;

// What AI reads the space as after each card, and the running counts.
const TOPICS = [
  { topic: "Faster category launches", count: "1 card · 1 person" },
  { topic: "One attribute model?", count: "2 cards · 2 people" },
  { topic: "Schema vs partner feeds", count: "3 cards · 3 people" },
  { topic: "Flexibility vs filter speed", count: "4 cards · 4 people" },
  { topic: "Typed core or generic?", count: "5 cards · 5 people" },
  { topic: "Catalogue architecture", count: "6 cards · 5 people · 3 days" },
];
const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** One state in a stack that swaps with the topic: placeholder, each reading, final. */
function Layer({ k, className = "", children }: { k: number; className?: string; children: React.ReactNode }) {
  // k = -1 is the placeholder; 0..LAST are the readings after each card.
  const cls = k < 0 ? "hw-out" : k === LAST ? "hw-final" : "hw-layer";
  const vars = { "--a": `${k < 0 ? 0 : reread(k)}ms`, "--b": `${reread(k + 1)}ms` } as React.CSSProperties;
  return (
    <span className={`${cls} col-start-1 row-start-1 ${className}`} style={vars}>
      {children}
    </span>
  );
}

// The possible expansion: where the discussion could go next, from the
// decision, as the card-suggestion hover offers it in a space.
const GHOST = { x: X[2], y: 620, h: 162 };

const AVATAR: Record<string, string> = { amit: "var(--mk-indigo)", lena: "var(--mk-cyan)", marcus: "#d8628a", priya: "#1c7548", arun: "#6b5a3e" };

// Each author's thinking shape, as the real card footer shows it: seven bars,
// one per persona (Explorer, Challenger, Investigator, Experimenter,
// Synthesizer, Builder, Chronicler), with the main one in indigo and a close
// second in light indigo.
const PERSONA: Record<string, { name: string; shape: number[]; main: number; second?: number }> = {
  amit: { name: "Explorer", shape: [9, 3, 2, 4, 3, 2, 1], main: 0, second: 3 },
  arun: { name: "Challenger", shape: [2, 9, 4, 1, 2, 3, 1], main: 1, second: 2 },
  lena: { name: "Experimenter", shape: [3, 1, 3, 9, 2, 5, 1], main: 3, second: 5 },
  marcus: { name: "Investigator", shape: [2, 5, 9, 3, 2, 1, 1], main: 2, second: 1 },
  priya: { name: "Synthesizer", shape: [3, 2, 3, 2, 9, 3, 4], main: 4 },
};

function PersonaChip({ who }: { who: string }) {
  const p = PERSONA[who];
  if (!p) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden>·</span>
      <span aria-hidden className="flex h-3 items-end gap-[1px]">
        {p.shape.map((v, k) => (
          <span
            key={k}
            className="block w-[3px]"
            style={{
              height: `${Math.max(2, Math.round((v / 9) * 12))}px`,
              background: k === p.main ? "var(--mk-indigo)" : k === p.second ? "var(--mk-indigo-bright)" : "var(--mk-rule)",
            }}
          />
        ))}
      </span>
      <span className="font-medium text-[var(--mk-indigo-deep)]">{p.name}</span>
    </span>
  );
}

const at = (id: number) => CARDS.find((c) => c.id === id)!;
function path(a: Pick<C, "x" | "y" | "h">, b: Pick<C, "x" | "y" | "h">) {
  if (a.x === b.x) {
    const x = a.x + CW / 2;
    return `M ${x} ${a.y + a.h} L ${x} ${b.y}`;
  }
  const x1 = a.x + CW;
  const y1 = a.y + 72;
  const x2 = b.x;
  const y2 = b.y + 72;
  const mx = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
}

/** The counter-claim's image: filter latency as attributes are added. */
function CohortChart() {
  const bars = [2, 3, 4, 6, 9, 13, 15];
  return (
    <div className="relative mt-3 aspect-[16/7] w-full overflow-hidden rounded-[4px] border border-[var(--mk-ink)] bg-[#0d0e18]">
      <svg viewBox="0 0 240 105" className="absolute inset-0 h-full w-full" aria-hidden>
        <text x="10" y="16" fill="#8fe3f3" fontSize="9" fontFamily="ui-monospace, monospace">
          p95 latency by filters
        </text>
        {bars.map((b, i) => (
          <g key={i}>
            <rect x={14 + i * 31} y={88 - b * 4.4} width="18" height={b * 4.4} fill={b > 8 ? "#d8628a" : "#4f50ef"} />
            <text x={23 + i * 31} y={100} fill="#ffffff" fillOpacity="0.5" fontSize="7.5" textAnchor="middle" fontFamily="ui-monospace, monospace">
              f{i + 1}
            </text>
          </g>
        ))}
        <line x1="8" y1="88.5" x2="232" y2="88.5" stroke="#ffffff" strokeOpacity="0.35" />
      </svg>
    </div>
  );
}

function CardView({ c }: { c: C }) {
  return (
    <div
      className={`hw-card absolute flex flex-col overflow-hidden rounded-[5px] border bg-white px-5 pb-4 pt-[18px] ${
        c.selected ? "border-[var(--mk-indigo)] shadow-[4px_4px_0_var(--mk-indigo)]" : "border-[var(--mk-ink)] shadow-[2px_2px_0_var(--mk-ink)]"
      }`}
      style={{ left: c.x, top: c.y, width: CW, height: c.h, animationDelay: `${enter(c.step)}ms` }}
    >
      <div className="mb-2.5 flex items-start gap-3">
        <p className="min-w-0 flex-1 text-[11px] font-semibold uppercase leading-[1.5] tracking-[0.1em]">
          <span className="text-[var(--mk-indigo)]">{c.phase}</span>
          {c.roles.map((r) => (
            <span key={r}>
              <span className="text-[var(--mk-rule)]"> · </span>
              <span className="text-[var(--mk-cyan)]">{r}</span>
            </span>
          ))}
        </p>
        {c.weblink && (
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[4px] border border-[var(--mk-ink)] bg-white">
            <ExternalLink className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      <p className={`text-[17px] font-bold leading-[1.22] tracking-[-0.03em] ${c.selected ? "text-[var(--mk-indigo)]" : "text-[var(--mk-ink)]"}`}>{c.title}</p>
      <p className="mt-1.5 text-[13.5px] italic leading-[1.5] tracking-[-0.01em] text-[var(--mk-ink-2)]">{c.desc}</p>
      <p className="mt-2 text-[13.5px] leading-[1.6] tracking-[-0.01em] text-[var(--mk-ink)]">{c.text}</p>
      {c.image === "cohort" && <CohortChart />}
      <div className="mt-auto flex items-center gap-2 border-t border-[var(--mk-rule)] pt-2.5 text-[12.5px] tracking-tight text-[var(--mk-ink-2)]">
        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-[3px] text-[10px] font-bold text-white" style={{ background: AVATAR[c.who] }}>
          {c.who[0].toUpperCase()}
        </span>
        <span className="shrink-0 font-semibold text-[var(--mk-ink)]">@{c.who}</span>
        <span className="shrink-0 tabular-nums">· No. {c.id}</span>
        <PersonaChip who={c.who} />
      </div>
    </div>
  );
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
        @keyframes hw-out { to { opacity: 0; filter: blur(2px); } }
        @keyframes hw-show { 0% { opacity: 0; background: var(--mk-indigo-soft); } 30% { opacity: 1; background: var(--mk-indigo-soft); } 100% { opacity: 1; background: transparent; } }
        @keyframes hw-hide { from { opacity: 1; } to { opacity: 0; } }
        .hw-out { animation: hw-out 250ms ease var(--b) forwards; }
        .hw-layer { opacity: 0; animation: hw-show 600ms ease var(--a) forwards, hw-hide 200ms ease var(--b) forwards; }
        .hw-final { opacity: 0; animation: hw-show 1400ms ease var(--a) forwards; }
        .hw-dash { stroke-dasharray: 4 5; opacity: 0; animation: hw-in 500ms ease forwards; }
        @keyframes hw-breathe { 0%, 100% { box-shadow: 0 0 0 0 rgba(79,80,239,0); } 50% { box-shadow: 0 0 0 5px rgba(79,80,239,.12); } }
        .hw-ghost { opacity: 0; animation: hw-in 600ms cubic-bezier(.2,.7,.2,1) forwards, hw-breathe 2.4s ease-in-out 3; }
        @media (prefers-reduced-motion: reduce) {
          .hw-card, .hw-link, .hw-dash, .hw-ghost { animation: none; opacity: 1; stroke-dashoffset: 0; }
          .hw-out, .hw-layer { display: none; }
          .hw-final { animation: none; opacity: 1; }
        }
      `}</style>
      {/* Window bar, as on a space */}
      <div className="flex items-center gap-2 border-b border-[var(--mk-ink)] px-3 py-1.5">
        <span className="flex gap-1" aria-hidden>
          <span className="h-2 w-2 bg-[var(--mk-ink)]" />
          <span className="h-2 w-2 bg-[#868896]" />
          <span className="h-2 w-2 bg-[#c2c4cc]" />
        </span>
        {/* The address changes with the topic */}
        <span className="grid min-w-0 text-[10.5px] font-semibold uppercase tracking-[0.09em]">
          <Layer k={-1} className="truncate text-[var(--mk-ink-2)]">space://connected-collection</Layer>
          {TOPICS.map((t, k) => (
            <Layer key={k} k={k} className="truncate">
              space://{slug(t.topic)}
            </Layer>
          ))}
        </span>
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
        aria-label="A Collabrr space on rethinking the product catalogue architecture: an outline beside linked cards for a question, a claim, a counter-claim with a chart, evidence with a web link and a risk, converging on a decision that cites the cards behind it. The space names itself from the cards, and a dashed AI-suggested card shows a possible next step"
      >
        <div className="absolute left-0 top-0 origin-top-left" style={{ width: W, height: H, transform: `scale(${scale})` }}>
          {/* Doc outline */}
          <div className="absolute left-0 top-0 h-full border-r border-[var(--mk-ink)] bg-white px-5 py-6" style={{ width: RAIL }}>
            {/* The emergent topic: nobody named this space; AI reads the
                name from the cards and it moves as the discussion does. */}
            <p className="mk-pixel flex items-center gap-1.5 text-[9.5px] text-[var(--mk-indigo)]">
              <PixelIcon name="spark" color="var(--mk-indigo)" className="h-3 w-3" />
              Emergent topic
            </p>
            <p className="mt-2 grid text-[15px] font-bold leading-tight tracking-[-0.03em]">
              <Layer k={-1} className="text-[#9a9db3]">Connected Collection</Layer>
              {TOPICS.map((t, k) => (
                <Layer key={k} k={k} className="-mx-1 rounded-[3px] px-1 text-[var(--mk-ink)]">
                  {t.topic}
                </Layer>
              ))}
            </p>
            <p className="mt-1.5 text-[11px] leading-snug text-[var(--mk-ink-2)]">Re-read from the cards as each one lands.</p>
            <p className="mt-2 grid text-[11.5px] text-[var(--mk-ink-2)]">
              <Layer k={-1}>No cards yet</Layer>
              {TOPICS.map((t, k) => (
                <Layer key={k} k={k}>
                  {t.count}
                </Layer>
              ))}
            </p>
            <p className="mk-pixel mt-6 text-[9.5px] text-[var(--mk-ink-2)]">Outline</p>
            <div className="mt-2 space-y-3.5">
              {OUTLINE.map((o) => (
                <div key={o.phase} className="hw-card" style={{ animationDelay: `${enter(Math.min(...o.items.map((it) => it.step)))}ms` }}>
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--mk-ink)]">
                    <span className="h-2 w-2" style={{ background: o.tone }} />
                    {o.phase}
                  </p>
                  <ul className="mt-1 space-y-1 border-l border-[var(--mk-rule)] pl-3 text-[12px] leading-snug text-[var(--mk-ink-2)]">
                    {o.items.map((it) => (
                      <li key={it.t} className={`hw-card ${it.step === LAST ? "font-semibold text-[var(--mk-indigo)]" : ""}`} style={{ animationDelay: `${enter(it.step)}ms` }}>
                        {it.t}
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
            {LINKS.map(([a, b]) => (
              <path
                key={`${a}-${b}`}
                d={path(at(a), at(b))}
                className="hw-link"
                fill="none"
                stroke="#0d0e18"
                strokeOpacity={0.35}
                strokeWidth={1.5}
                style={{ animationDelay: `${enter(Math.max(at(a).step, at(b).step)) + 250}ms` }}
              />
            ))}
            <path d={path(at(21), GHOST)} className="hw-dash" fill="none" stroke="var(--mk-indigo)" strokeWidth={1.5} style={{ animationDelay: `${GHOST_AT - 150}ms` }} />
          </svg>
          {CARDS.map((c) => (
            <CardView key={c.id} c={c} />
          ))}
          {/* AI reading of the space */}
          <div
            className="hw-card absolute flex items-center gap-2 rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo-soft)] px-3.5 py-2 text-[13px] text-[var(--mk-indigo-deep)] shadow-[2px_2px_0_var(--mk-ink)]"
            style={{ left: X[0], top: 668, maxWidth: X[2] - X[0] - 28, animationDelay: `${PILL_AT}ms` }}
          >
            <Sparkles className="h-4 w-4" aria-hidden />
            <span>
              <b className="font-semibold">Where it stands:</b> split on flexibility, agreed on the feed risk. Marcus&apos;s latency test (#17) shaped the call.
            </span>
          </div>
          {/* Possible expansion: an AI-suggested next card, not yet written */}
          <div
            className="hw-ghost absolute flex flex-col rounded-[5px] border-[1.5px] border-dashed border-[var(--mk-indigo)] bg-white/80 px-4 pb-3 pt-3"
            style={{ left: GHOST.x, top: GHOST.y, width: CW, height: GHOST.h, animationDelay: `${GHOST_AT}ms` }}
          >
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-[var(--mk-indigo)]" aria-hidden />
              <span className="text-[12px] font-semibold text-[var(--mk-ink)]">Possible next card</span>
              <span className="ml-auto rounded-[3px] border border-[var(--mk-indigo)] px-1 py-px text-[9.5px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-indigo)]">AI</span>
            </div>
            <p className="mt-2 text-[10.5px] font-semibold uppercase tracking-[0.1em]">
              <span className="text-[var(--mk-indigo)]">Specs</span>
              <span className="text-[var(--mk-rule)]"> · </span>
              <span className="text-[var(--mk-cyan)]">Experiment</span>
            </p>
            <p className="mt-1 text-[14.5px] font-bold leading-[1.25] tracking-[-0.03em] text-[var(--mk-indigo-deep)]">Launch the next category as config only</p>
            <p className="mt-1 text-[12.5px] italic leading-[1.45] text-[var(--mk-ink-2)]">Time it against the six weeks. Tests <R n={21} />.</p>
            <span className="mt-auto inline-flex w-fit items-center gap-1.5 rounded-[3px] bg-[var(--mk-indigo-soft)] px-2 py-1 text-[11.5px] font-semibold text-[var(--mk-indigo-deep)]">
              <PenLine className="h-3 w-3" aria-hidden /> Draft it
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
