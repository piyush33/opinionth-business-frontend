"use client";

// The product window under the hero: one space as linked cards on a
// whiteboard, with an outline beside it like a doc. Each card is drawn like
// the real one in the app (components/card.tsx): a kicker with the phase in
// indigo and roles in cyan, the title, an italic description, the text with
// card references, an optional image or web link, and a hairline footer with
// the author, card number and thinking shape (persona). Drawn at a fixed size
// and scaled to fit; cards
// arrive one at a time in the order the discussion happened, each author
// typing their text in place with a live caret, each link draws
// in as its card lands, and the topic emerges: the space starts as "Connected
// Collection" and AI re-reads its name after every card, as a real space's
// header does. The outline and the counts grow with it.
//
// Then a higher layer, the flow, fades over the board: each card shrinks to
// its role and meaning in a few words, and the links say what they do
// (answers, challenges, supports, shapes). The two bottom corner cards pulse
// and each sprouts a possible next card (AI-suggested, dashed). The topic is
// global to the space: each local addition at a corner sends a line up to the
// space topic banner, which re-reads for the whole space (a sweep crosses the
// board, and the rail title and address change with it), keeping a trail. The board comes back with the two
// expansions in place, rests, fades, and the whole thing plays again from the
// first card, on a loop. Picking Cards or Flow on the toggle stops the loop. Reduced motion shows the final
// board.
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
  /** Body text; #12-style references render as links. */
  text: string;
  image?: "cohort";
  weblink?: boolean;
  who: string;
  /** Order the card joined the discussion (0 first). */
  step: number;
  selected?: boolean;
};

/** A card reference, in the app's indigo link style. */
const R = ({ n }: { n: number }) => <span className="font-semibold text-[var(--mk-indigo)]">#{n}</span>;
/** Text with #12-style references drawn as links. */
const withRefs = (t: string) => t.split(/(#\d+)/).map((part, k) => (/^#\d+$/.test(part) ? <R key={k} n={Number(part.slice(1))} /> : part));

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
    text: "Every category has its own tables. Can one schema stay fast (#14), and what breaks downstream (#13)?",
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
    text: "A new format stops listings syncing. Mitigation: version the feed. Answers #12.",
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
    text: "Categories become data, not code, and search and filters read one schema. Answers #12.",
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
    text: "In the prototype, latency triples past five filters. Challenges #14.",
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
    text: "Keep price, stock and SKU typed; put category attributes in indexed JSON. Supports #17.",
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
    text: "Generic joins are too slow (#17), indexed JSON keeps filters fast (#19), and partners get a versioned feed (#13). Revisit after two new categories.",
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
const PILL_AT = enter(LAST) + STEP;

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

// After the build: the flow layer, then each corner expands and the topic it
// opens emerges, left then right, then back to the board.
// One rhythm throughout: every beat is STEP ms, with no pauses between them.
// The flow waits for the last card to finish typing.
const TYPE_MAX_MS = 2400;
const FLOW_AT = Math.max(PILL_AT + STEP, enter(LAST) + 250 + TYPE_MAX_MS + 300);
const EXP_L_AT = FLOW_AT + STEP + 250; // the chips finish arriving
const TOPIC_L_AT = EXP_L_AT + STEP;
const EXP_R_AT = TOPIC_L_AT + STEP;
const TOPIC_R_AT = EXP_R_AT + STEP;
const BACK_AT = TOPIC_R_AT + 1600; // long enough to read the new topic
// Stages: 0 build, 1 flow, 2 left expansion, 3 left topic, 4 right expansion,
// 5 right topic, 6 board. After a rest the window fades and the whole run,
// build included, starts again.
const BOARD = 6;
const CYCLE = [FLOW_AT, EXP_L_AT, TOPIC_L_AT, EXP_R_AT, TOPIC_R_AT, BACK_AT].map((t) => t - FLOW_AT);
const REST = 1600;
const FADE = 450;
const RUN = BACK_AT + REST;

// Possible expansions from the two bottom corner cards, as the
// card-suggestion hover offers them in a space.
type Ghost = {
  from: number;
  x: number;
  y: number;
  h: number;
  /** Where its chip sits on the flow layer */
  fy: number;
  stage: number;
  phase: string;
  role: string;
  title: string;
  desc: React.ReactNode;
  short: string;
  verb: string;
  /** The topic this expansion opens, and when it emerges */
  topic: string;
  topicStage: number;
};
const GHOSTS: Ghost[] = [
  {
    from: 13,
    x: X[0],
    y: 584,
    h: 162,
    fy: 618,
    stage: 2,
    phase: "Specs",
    role: "Mitigation",
    title: "Ship feed v2 beside v1",
    desc: (
      <>
        Retire v1 after 90 days. Answers <R n={13} />.
      </>
    ),
    short: "Feed v2 beside v1",
    verb: "could mitigate",
    // Still a summary of the whole space, now with where this corner points.
    topic: "Hybrid catalogue, feeds migrated safely",
    topicStage: 3,
  },
  {
    from: 21,
    x: X[2],
    y: 620,
    h: 162,
    fy: 640,
    stage: 4,
    phase: "Specs",
    role: "Experiment",
    title: "Launch the next category as config only",
    desc: (
      <>
        Time it against the six weeks. Tests <R n={21} />.
      </>
    ),
    short: "Next category as config",
    verb: "could test",
    topic: "Hybrid catalogue, proven on the next launch",
    topicStage: 5,
  },
];

// The flow layer: each card as its role and meaning, and links that say what they do.
const SHORT: Record<number, { role: string; meaning: string }> = {
  12: { role: "Question", meaning: "One attribute model?" },
  14: { role: "Claim", meaning: "New category = config" },
  19: { role: "Evidence", meaning: "Typed core + JSON" },
  13: { role: "Risk", meaning: "Partner feeds break" },
  17: { role: "Counter-claim", meaning: "Filters get slow" },
  21: { role: "Decision", meaning: "Hybrid schema, versioned feed" },
};
const FLOW_EDGES: { a: number; b: number; verb: string; via?: [number, number] }[] = [
  { a: 14, b: 12, verb: "answers" },
  { a: 13, b: 12, verb: "answers" },
  { a: 17, b: 14, verb: "challenges" },
  { a: 19, b: 17, verb: "supports" },
  { a: 17, b: 21, verb: "shapes" },
  { a: 19, b: 21, verb: "grounds" },
  { a: 13, b: 21, verb: "shapes", via: [668, 590] },
];
const center = (id: number) => {
  const c = at(id);
  return { x: c.x + CW / 2, y: c.y + c.h / 2 };
};
const ghostCenter = (g: Ghost) => ({ x: g.x + CW / 2, y: g.fy });
// The space topic over time: the reading from the cards, then the re-reads
// each corner expansion causes. It belongs to the whole space.
const BASE_TOPIC = TOPICS[TOPICS.length - 1].topic;
const topicIndex = (stage: number) => GHOSTS.filter((g) => stage >= g.topicStage).length;
const topicAt = (i: number) => (i === 0 ? BASE_TOPIC : GHOSTS[i - 1].topic);
// The space topic banner on the flow layer, centred over the board.
const BANNER = { x: RAIL + (W - RAIL) / 2, y: 14, w: 640, h: 92 };
// Each expansion's line to the banner runs along the board's outer edge.
const beam = (g: Ghost) => {
  const left = g.x === X[0];
  const chipEdge = left ? g.x + CW / 2 - 110 : g.x + CW / 2 + 110;
  const rim = left ? RAIL + 12 : W - 12;
  const bannerEdge = left ? BANNER.x - BANNER.w / 2 : BANNER.x + BANNER.w / 2;
  const by = BANNER.y + BANNER.h / 2;
  return `M ${chipEdge} ${g.fy} H ${rim} V ${by} H ${bannerEdge}`;
};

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

// Typing: the author writes the card's text in place, with a caret in their
// colour and a name flag, as in a live space. At most TYPE_MAX ms per card,
// so a long card types faster and the run keeps its rhythm.
const TYPE_MAX = TYPE_MAX_MS;
const TYPE_CHAR = 40;

function Typed({ text, who, delay, className = "" }: { text: string; who: string; delay: number; className?: string }) {
  const [n, setN] = useState(0);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setN(text.length);
      setDone(true);
      return;
    }
    const per = Math.min(TYPE_CHAR, TYPE_MAX / text.length);
    const start = performance.now() + delay;
    let raf = 0;
    let hide = 0;
    const tick = (now: number) => {
      const k = Math.max(0, Math.min(text.length, Math.floor((now - start) / per)));
      setN(k);
      if (k < text.length) raf = requestAnimationFrame(tick);
      else hide = window.setTimeout(() => setDone(true), 700);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(hide);
    };
  }, [text, delay]);
  const typing = n > 0 && !done;
  return (
    <span className={className}>
      {withRefs(text.slice(0, n))}
      {typing && (
        <span className="relative inline-block h-[1.05em] w-[2px] translate-y-[2px] align-baseline" style={{ background: AVATAR[who] }}>
          <span className="hw-caret absolute inset-0" style={{ background: AVATAR[who] }} />
          <span
            className="absolute bottom-full left-0 mb-0.5 whitespace-nowrap rounded-[2px] px-1 py-px text-[9.5px] font-semibold leading-none text-white"
            style={{ background: AVATAR[who] }}
          >
            {who}
          </span>
        </span>
      )}
    </span>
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
      <p className="mt-2 grid text-[13.5px] leading-[1.6] tracking-[-0.01em] text-[var(--mk-ink)]">
        {/* The full text holds the space; the typed text sits on top of it */}
        <span aria-hidden className="invisible col-start-1 row-start-1">{withRefs(c.text)}</span>
        <Typed className="col-start-1 row-start-1" text={c.text} who={c.who} delay={enter(c.step) + 250} />
      </p>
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

function GhostCard({ g, show }: { g: Ghost; show: boolean }) {
  return (
    <div
      className={`absolute flex flex-col rounded-[5px] border-[1.5px] border-dashed border-[var(--mk-indigo)] bg-white/85 px-4 pb-3 pt-3 transition-[opacity,transform] duration-500 ${show ? "hw-breathe" : "pointer-events-none"}`}
      style={{ left: g.x, top: g.y, width: CW, height: g.h, opacity: show ? 1 : 0, transform: show ? "none" : "translateY(10px)" }}
    >
      <div className="flex items-center gap-2">
        <Sparkles className="h-3.5 w-3.5 text-[var(--mk-indigo)]" aria-hidden />
        <span className="text-[12px] font-semibold text-[var(--mk-ink)]">Possible next card</span>
        <span className="ml-auto rounded-[3px] border border-[var(--mk-indigo)] px-1 py-px text-[9.5px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-indigo)]">AI</span>
      </div>
      <p className="mt-2 text-[10.5px] font-semibold uppercase tracking-[0.1em]">
        <span className="text-[var(--mk-indigo)]">{g.phase}</span>
        <span className="text-[var(--mk-rule)]"> · </span>
        <span className="text-[var(--mk-cyan)]">{g.role}</span>
      </p>
      <p className="mt-1 text-[14.5px] font-bold leading-[1.25] tracking-[-0.03em] text-[var(--mk-indigo-deep)]">{g.title}</p>
      <p className="mt-1 text-[12.5px] italic leading-[1.45] text-[var(--mk-ink-2)]">{g.desc}</p>
      <div className="mt-auto flex items-center gap-2">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[3px] bg-[var(--mk-indigo-soft)] px-2 py-1 text-[11.5px] font-semibold text-[var(--mk-indigo-deep)]">
          <PenLine className="h-3 w-3" aria-hidden /> Draft it
        </span>
        <span className="truncate text-[11px] text-[var(--mk-ink-2)]" title="Re-reads the space topic">
          → re-reads the <b className="font-semibold text-[var(--mk-indigo)]">space topic</b>
        </span>
      </div>
    </div>
  );
}

/** An edge label on the flow layer: what the link does. */
function Verb({ x, y, children, dashed }: { x: number; y: number; children: React.ReactNode; dashed?: boolean }) {
  return (
    <span
      className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-[3px] border bg-white px-1.5 py-px text-[10.5px] font-semibold tracking-tight ${
        dashed ? "border-dashed border-[var(--mk-indigo)] text-[var(--mk-indigo)]" : "border-[var(--mk-rule)] text-[var(--mk-ink-2)]"
      }`}
      style={{ left: x, top: y }}
    >
      {children}
    </span>
  );
}

function SpaceTopicBanner({ stage }: { stage: number }) {
  const i = topicIndex(stage);
  const cause = i > 0 ? GHOSTS[i - 1] : null;
  return (
    <div
      className="absolute rounded-[6px] border-2 border-[var(--mk-ink)] bg-[var(--mk-indigo)] px-5 py-3 text-white shadow-[4px_4px_0_var(--mk-ink)]"
      style={{ left: BANNER.x - BANNER.w / 2, top: BANNER.y, width: BANNER.w, height: BANNER.h }}
    >
      <div className="flex items-center gap-2">
        <span className="mk-pixel flex items-center gap-1.5 text-[9.5px] text-[#c9caff]">
          <PixelIcon name="spark" color="#c9caff" className="h-3 w-3" /> Space topic
        </span>
        <span className="ml-auto text-[11px] text-[#c9caff]">{cause ? `Re-read from all six cards + the possible next card on #${cause.from}` : "Read from all six cards"}</span>
      </div>
      <p key={i} className="hw-retopic mt-1 truncate text-[26px] font-bold leading-tight tracking-[-0.03em]">
        {topicAt(i)}
      </p>
      {/* The trail: where the space's topic has been */}
      <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11.5px] text-[#c9caff]">
        {Array.from({ length: i }, (_, k) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className="line-through decoration-[#c9caff]/60">{topicAt(k)}</span>
            <span aria-hidden>›</span>
          </span>
        ))}
        <span className="text-white/80">{i === 0 ? "Watching the corners for what comes next" : "now"}</span>
      </p>
    </div>
  );
}

function FlowLayer({ on, stage }: { on: boolean; stage: number }) {
  const ids = [12, 14, 19, 13, 17, 21];
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  return (
    <div
      className={`absolute top-0 h-full transition-opacity duration-500 ${on ? "" : "pointer-events-none"}`}
      style={{ left: RAIL, width: W - RAIL, opacity: on ? 1 : 0 }}
      aria-hidden
    >
      {/* Laid over the board, so the cards stay faintly underneath */}
      <div className="absolute inset-0 bg-[#f3f4f8]/[0.93]" />
      {/* A sweep across the whole board each time the space topic re-reads */}
      {on && topicIndex(stage) > 0 && <div key={topicIndex(stage)} className="hw-sweep pointer-events-none absolute inset-x-0 top-0 h-1/3" />}
      <div className="absolute" style={{ left: -RAIL, top: 0, width: W, height: H }}>
        <svg className="absolute inset-0" width={W} height={H}>
          {FLOW_EDGES.map((e) => {
            const a = center(e.a);
            const b = center(e.b);
            const d = e.via ? `M ${a.x} ${a.y} Q ${e.via[0]} ${e.via[1]} ${b.x} ${b.y}` : `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
            return <path key={`${e.a}-${e.b}`} d={d} fill="none" stroke="#0d0e18" strokeOpacity={0.45} strokeWidth={1.5} />;
          })}
          {GHOSTS.map((g) => {
            const a = center(g.from);
            const b = ghostCenter(g);
            return (
              <g key={g.from} className="transition-opacity duration-500" style={{ opacity: stage >= g.stage ? 1 : 0 }}>
                <path d={`M ${a.x} ${a.y} L ${b.x} ${b.y}`} fill="none" stroke="var(--mk-indigo)" strokeWidth={1.5} strokeDasharray="4 5" />
                {/* Local addition, global effect: the line up to the space topic */}
                <path
                  d={beam(g)}
                  fill="none"
                  stroke="var(--mk-indigo)"
                  strokeWidth={2}
                  strokeDasharray="6 6"
                  className={`transition-opacity duration-500 ${stage >= g.topicStage ? "hw-flowline" : ""}`}
                  style={{ opacity: stage >= g.topicStage ? 0.9 : 0 }}
                />
              </g>
            );
          })}
        </svg>
        {FLOW_EDGES.map((e) => {
          const m = e.via ? { x: e.via[0], y: (center(e.a).y + center(e.b).y) / 4 + e.via[1] / 2 } : mid(center(e.a), center(e.b));
          return (
            <Verb key={`v-${e.a}-${e.b}`} x={m.x} y={m.y}>
              {e.verb}
            </Verb>
          );
        })}
        {ids.map((id, k) => {
          const c = center(id);
          const sh = SHORT[id];
          const corner = GHOSTS.find((g) => g.from === id);
          const pulsing = !!corner && stage === corner.stage;
          return (
            <div
              key={id}
              className={`absolute w-[220px] -translate-x-1/2 -translate-y-1/2 rounded-[5px] border bg-white px-3 py-2 transition-[opacity,box-shadow] duration-500 ${
                id === 21 ? "border-[var(--mk-indigo)] shadow-[3px_3px_0_var(--mk-indigo)]" : "border-[var(--mk-ink)] shadow-[2px_2px_0_var(--mk-ink)]"
              } ${pulsing ? "hw-pulse" : ""}`}
              style={{ left: c.x, top: c.y, opacity: on ? 1 : 0, transitionDelay: on ? `${150 + k * 90}ms` : "0ms" }}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--mk-cyan)]">
                {sh.role} <span className="text-[var(--mk-ink-2)]">· #{id}</span>
              </span>
              <span className={`block text-[15px] font-bold leading-tight tracking-[-0.03em] ${id === 21 ? "text-[var(--mk-indigo)]" : "text-[var(--mk-ink)]"}`}>{sh.meaning}</span>
            </div>
          );
        })}
        {GHOSTS.map((g) => {
          const b = ghostCenter(g);
          const a = center(g.from);
          const show = stage >= g.stage;
          return (
            <div key={`g-${g.from}`} className="transition-[opacity,transform] duration-500" style={{ opacity: show ? 1 : 0, transform: show ? "none" : "translateY(8px)" }}>
              <Verb x={a.x} y={(a.y + b.y) / 2} dashed>
                {g.verb}
              </Verb>
              <div className="absolute w-[220px] -translate-x-1/2 -translate-y-1/2 rounded-[5px] border-[1.5px] border-dashed border-[var(--mk-indigo)] bg-white px-3 py-2" style={{ left: b.x, top: b.y }}>
                <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--mk-indigo)]">
                  <Sparkles className="h-3 w-3" /> {g.role}?
                </span>
                <span className="block text-[15px] font-bold leading-tight tracking-[-0.03em] text-[var(--mk-indigo-deep)]">{g.short}</span>
              </div>
            </div>
          );
        })}
        {/* The space topic: one for the whole space, re-read when a corner adds */}
        <SpaceTopicBanner stage={stage} />
      </div>
    </div>
  );
}

export default function HeroWindow() {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [stage, setStage] = useState(0);
  const [run, setRun] = useState(0);
  const [fading, setFading] = useState(false);
  // The visitor's choice on the Cards / Flow toggle wins over the timeline.
  const [pick, setPick] = useState<"cards" | "flow" | null>(null);
  const view = pick ?? (stage >= 1 && stage < BOARD ? "flow" : "cards");
  const ti = topicIndex(stage);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStage(BOARD);
      return;
    }
    // Once the visitor picks a view, stop and show everything.
    if (pick) {
      setStage(BOARD);
      setFading(false);
      return;
    }
    // One run: the CSS build plays on mount (keyed by run), these timers
    // drive the flow, then a short fade and the next run remounts it all.
    const timers = CYCLE.map((t, k) => window.setTimeout(() => setStage(k + 1), FLOW_AT + t));
    timers.push(window.setTimeout(() => setFading(true), RUN - FADE));
    timers.push(
      window.setTimeout(() => {
        setStage(0);
        setFading(false);
        setRun((r) => r + 1);
      }, RUN),
    );
    return () => timers.forEach(clearTimeout);
  }, [pick, run]);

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
        @keyframes hw-breathe { 0%, 100% { box-shadow: 0 0 0 0 rgba(79,80,239,0); } 50% { box-shadow: 0 0 0 5px rgba(79,80,239,.12); } }
        .hw-breathe { animation: hw-breathe 2.4s ease-in-out 3; }
        @keyframes hw-blink { 50% { opacity: 0; } }
        .hw-caret { animation: hw-blink 1s steps(1) infinite; }
        @keyframes hw-dashflow { to { stroke-dashoffset: -48; } }
        .hw-flowline { animation: hw-dashflow 1s linear infinite; }
        @keyframes hw-retopic { 0% { opacity: 0; transform: translateY(6px); } 100% { opacity: 1; transform: none; } }
        .hw-retopic { animation: hw-retopic 600ms cubic-bezier(.2,.7,.2,1) both; }
        @keyframes hw-sweep { from { transform: translateY(-100%); opacity: 1; } to { transform: translateY(300%); opacity: 0.6; } }
        .hw-sweep { background: linear-gradient(to bottom, transparent, rgba(79,80,239,.13), transparent); animation: hw-sweep 1100ms ease-out forwards; }
        @keyframes hw-glow { 0% { background: #c9caff; } 100% { background: transparent; } }
        .hw-glow { animation: hw-glow 1600ms ease-out both; }
        @keyframes hw-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(79,80,239,.0), 3px 3px 0 var(--mk-indigo); } 50% { box-shadow: 0 0 0 7px rgba(79,80,239,.22), 3px 3px 0 var(--mk-indigo); } }
        .hw-pulse { animation: hw-pulse 900ms ease-in-out 2; border-color: var(--mk-indigo); }
        @media (prefers-reduced-motion: reduce) {
          .hw-card, .hw-link { animation: none; opacity: 1; stroke-dashoffset: 0; }
          .hw-caret,
          .hw-breathe, .hw-pulse, .hw-flowline, .hw-retopic, .hw-glow { animation: none; }
          .hw-sweep { display: none; }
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
        <span key={run} className="grid min-w-0 text-[10.5px] font-semibold uppercase tracking-[0.09em] transition-opacity duration-500" style={{ opacity: fading ? 0 : 1 }}>
          <span className="col-start-1 row-start-1 grid min-w-0" style={{ visibility: ti > 0 ? "hidden" : "visible" }}>
            <Layer k={-1} className="truncate text-[var(--mk-ink-2)]">space://connected-collection</Layer>
            {TOPICS.map((t, k) => (
              <Layer key={k} k={k} className="truncate">
                space://{slug(t.topic)}
              </Layer>
            ))}
          </span>
          {ti > 0 && (
            <span key={ti} className="hw-glow col-start-1 row-start-1 truncate rounded-[2px] px-0.5">
              space://{slug(topicAt(ti))}
            </span>
          )}
        </span>
        {/* Cards / Flow: the board, or the higher layer that reads it in short */}
        <span className="ml-auto flex overflow-hidden rounded-[3px] border border-[var(--mk-ink)] text-[10px] font-semibold uppercase tracking-[0.09em]">
          {(["cards", "flow"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setPick(v)}
              aria-pressed={view === v}
              className={`px-2 py-0.5 uppercase ${view === v ? "bg-[var(--mk-indigo)] text-white" : "bg-white text-[var(--mk-ink-2)] hover:text-[var(--mk-ink)]"}`}
            >
              {v}
            </button>
          ))}
        </span>
        <span className="mk-pixel hidden gap-1 text-[9.5px] text-[var(--mk-ink-2)] lg:flex">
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
        aria-label="A Collabrr space on rethinking the product catalogue architecture: an outline beside linked cards for a question, a claim, a counter-claim with a chart, evidence with a web link and a risk, converging on a decision that cites the cards behind it. The space names itself from the cards, and two dashed AI-suggested cards grow from the bottom corners, and each one re-reads the topic of the whole space: still summarised from the whole space: first hybrid catalogue with feeds migrated safely, then hybrid catalogue proven on the next launch"
      >
        <div
          key={run}
          className="absolute left-0 top-0 origin-top-left transition-opacity duration-500"
          style={{ width: W, height: H, transform: `scale(${scale})`, opacity: fading ? 0 : 1 }}
        >
          {/* Doc outline */}
          <div className="absolute left-0 top-0 h-full border-r border-[var(--mk-ink)] bg-white px-5 py-6" style={{ width: RAIL }}>
            {/* The emergent topic: nobody named this space; AI reads the
                name from the cards and it moves as the discussion does. */}
            <p className="mk-pixel flex items-center gap-1.5 text-[9.5px] text-[var(--mk-indigo)]">
              <PixelIcon name="spark" color="var(--mk-indigo)" className="h-3 w-3" />
              Emergent topic
            </p>
            <p className="mt-2 grid text-[15px] font-bold leading-tight tracking-[-0.03em]">
              <span className="col-start-1 row-start-1 grid" style={{ visibility: ti > 0 ? "hidden" : "visible" }}>
                <Layer k={-1} className="text-[#9a9db3]">Connected Collection</Layer>
                {TOPICS.map((t, k) => (
                  <Layer key={k} k={k} className="-mx-1 rounded-[3px] px-1 text-[var(--mk-ink)]">
                    {t.topic}
                  </Layer>
                ))}
              </span>
              {ti > 0 && (
                <span key={ti} className="hw-glow col-start-1 row-start-1 -mx-1 rounded-[3px] px-1 text-[var(--mk-ink)]">
                  {topicAt(ti)}
                </span>
              )}
            </p>
            {ti > 0 ? (
              <p className="mt-1.5 text-[11px] leading-snug text-[var(--mk-ink-2)]">
                Re-read from the whole space with the possible next card on #{GHOSTS[ti - 1].from}. Was <span className="line-through">{topicAt(ti - 1)}</span>.
              </p>
            ) : (
              <p className="mt-1.5 text-[11px] leading-snug text-[var(--mk-ink-2)]">Re-read from the cards as each one lands.</p>
            )}
            <p className="mt-2 grid text-[11.5px] text-[var(--mk-ink-2)]">
              <Layer k={-1}>No cards yet</Layer>
              {TOPICS.map((t, k) => (
                <Layer key={k} k={k}>
                  {t.count}
                </Layer>
              ))}
            </p>
            <p className="mk-pixel mt-5 text-[9.5px] text-[var(--mk-ink-2)]">Outline</p>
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
            {GHOSTS.map((g) => (
              <path
                key={g.from}
                d={path(at(g.from), g)}
                fill="none"
                stroke="var(--mk-indigo)"
                strokeWidth={1.5}
                strokeDasharray="4 5"
                className="transition-opacity duration-500"
                style={{ opacity: stage >= g.stage ? 1 : 0 }}
              />
            ))}
          </svg>
          {CARDS.map((c) => (
            <CardView key={c.id} c={c} />
          ))}
          {/* AI reading of the space */}
          <div
            className="hw-card absolute flex items-start gap-2 rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo-soft)] px-3.5 py-2 text-[13px] text-[var(--mk-indigo-deep)] shadow-[2px_2px_0_var(--mk-ink)]"
            style={{ left: X[1], top: 664, width: CW, animationDelay: `${PILL_AT}ms` }}
          >
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              <b className="font-semibold">Where it stands:</b> split on flexibility, agreed on the feed risk. Marcus&apos;s latency test (#17) shaped the call.
            </span>
          </div>
          {/* Possible expansions from the bottom corners */}
          {GHOSTS.map((g) => (
            <GhostCard key={g.from} g={g} show={stage >= g.stage} />
          ))}

          {/* The flow: a higher layer that reads the board in short */}
          <FlowLayer on={view === "flow"} stage={stage} />
        </div>
      </div>
    </div>
  );
}
