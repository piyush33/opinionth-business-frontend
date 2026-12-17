"use client";

// The product window under the hero: one space as linked cards on a
// whiteboard, with an outline beside it like a doc. Each card is drawn like
// the real one in the app (components/card.tsx): a kicker with the phase in
// indigo and roles in cyan, the title, an italic description, the text with
// card references, an optional image or web link, and a hairline footer with
// the author, card number and thinking shape (persona). Drawn at a fixed size
// and scaled to fit; cards
// arrive one by one, the links draw in, and the topic emerges: the space
// starts as "Connected Collection" and, once the cards are in, takes the name
// AI reads from them, as a real space does. Then it rests.
import { useEffect, useRef, useState } from "react";
import { ExternalLink, Sparkles } from "lucide-react";
import { PixelIcon } from "@/components/marketing/Bitmap";

const W = 1160;
const H = 716;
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
  selected?: boolean;
};

/** A card reference, in the app's indigo link style. */
const R = ({ n }: { n: number }) => <span className="font-semibold text-[var(--mk-indigo)]">#{n}</span>;

const CARDS: C[] = [
  {
    id: 12,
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

const OUTLINE: { phase: string; tone: string; items: string[] }[] = [
  { phase: "Seed", tone: "#4f50ef", items: ["The question"] },
  { phase: "Discovery", tone: "#0ea3c3", items: ["Generic attributes", "Typed core + JSON"] },
  { phase: "Hypothesis", tone: "#b85c0a", items: ["Filters slow down", "Partner feed risk"] },
  { phase: "Decision", tone: "#0d0e18", items: ["Hybrid schema"] },
];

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
function path(a: C, b: C) {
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

function CardView({ c, i }: { c: C; i: number }) {
  return (
    <div
      className={`hw-card absolute flex flex-col overflow-hidden rounded-[5px] border bg-white px-5 pb-4 pt-[18px] ${
        c.selected ? "border-[var(--mk-indigo)] shadow-[4px_4px_0_var(--mk-indigo)]" : "border-[var(--mk-ink)] shadow-[2px_2px_0_var(--mk-ink)]"
      }`}
      style={{ left: c.x, top: c.y, width: CW, height: c.h, animationDelay: `${i * 140}ms` }}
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
        @keyframes hw-topic { 0% { opacity: 0; background: var(--mk-indigo-soft); } 35% { opacity: 1; background: var(--mk-indigo-soft); } 100% { opacity: 1; background: transparent; } }
        .hw-out { animation: hw-out 400ms ease 1500ms forwards; }
        .hw-topic { opacity: 0; animation: hw-topic 1400ms ease 1750ms forwards; }
        @media (prefers-reduced-motion: reduce) {
          .hw-card, .hw-link { animation: none; opacity: 1; stroke-dashoffset: 0; }
          .hw-out { display: none; }
          .hw-topic { animation: none; opacity: 1; }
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
          <span className="hw-out col-start-1 row-start-1 truncate text-[var(--mk-ink-2)]">space://connected-collection</span>
          <span className="hw-topic col-start-1 row-start-1 truncate">space://catalogue-architecture</span>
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
        aria-label="A Collabrr space on rethinking the product catalogue architecture: an outline beside linked cards for a question, a claim, a counter-claim with a chart, evidence with a web link and a risk, converging on a decision that cites the cards behind it"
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
            <div className="mt-2 grid">
              <p className="hw-out col-start-1 row-start-1 text-[15px] font-bold leading-tight tracking-[-0.03em] text-[#9a9db3]">Connected Collection</p>
              <p className="hw-topic col-start-1 row-start-1 -mx-1 rounded-[3px] px-1 text-[15px] font-bold leading-tight tracking-[-0.03em] text-[var(--mk-ink)]">
                Catalogue architecture
              </p>
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-[var(--mk-ink-2)]">Read from the cards, it moves as the discussion does.</p>
            <p className="mt-2 text-[11.5px] text-[var(--mk-ink-2)]">6 cards · 5 people · 3 days</p>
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
                      <li key={it} className={it === "Hybrid schema" ? "font-semibold text-[var(--mk-indigo)]" : ""}>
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
              <path key={`${a}-${b}`} d={path(at(a), at(b))} className="hw-link" fill="none" stroke="#0d0e18" strokeOpacity={0.35} strokeWidth={1.5} style={{ animationDelay: `${700 + i * 160}ms` }} />
            ))}
          </svg>
          {CARDS.map((c, i) => (
            <CardView key={c.id} c={c} i={i} />
          ))}
          {/* AI reading of the space */}
          <div
            className="hw-card absolute flex items-center gap-2 rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo-soft)] px-3.5 py-2 text-[13px] text-[var(--mk-indigo-deep)] shadow-[2px_2px_0_var(--mk-ink)]"
            style={{ left: X[0], top: 664, animationDelay: "1900ms" }}
          >
            <Sparkles className="h-4 w-4" aria-hidden />
            <span>
              <b className="font-semibold">Where it stands:</b> split on flexibility, agreed on the feed risk. Marcus&apos;s latency test (#17) shaped the call.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
