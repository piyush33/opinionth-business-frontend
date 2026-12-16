"use client";

// The product window under the hero, drawn like the real space page: the
// space header (topic and tagline derived from the cards, Summary, Converge,
// Artifacts, Members, the stats), then phase sections numbered like a report,
// newest first, with cards that carry a phase and role, a body, @-style card
// references and a footer with the author and card number.
//
// Four highlights walk through what makes it more than chat, one at a time:
// the AI reading of the space, a linked conversation, a doc in place, and a
// decision that keeps its why. They cycle on their own; any can be pinned.
import { useEffect, useRef, useState } from "react";
import { FileText, GitMerge, Link2, Users } from "lucide-react";
import { PixelIcon } from "../Bitmap";

const W = 1140;
const H = 760;
const COL = 257;
const GAP = 16;
const cx = (i: number) => 32 + i * (COL + GAP);

type Step = 0 | 1 | 2 | 3;
const STEPS: { title: string; line: string }[] = [
  { title: "AI reads the space", line: "The title and summary are derived from the cards, and stay current as they change." },
  { title: "A linked conversation", line: "Each card answers another by number, so an argument keeps its shape over days." },
  { title: "Docs in place", line: "A card can hold a whole document, written where the thinking happened." },
  { title: "Decisions keep their why", line: "The convergence card cites the cards that shaped it, dissent included." },
];
const DWELL = 4800;

type Card = {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  phase: string;
  role: string;
  roleColor: string;
  title: string;
  desc: string;
  body: React.ReactNode;
  who: string;
  link?: boolean;
};

const ROW_D = 300; // decision row top
const ROW_H = 542; // hypothesis row top

/** A card reference (#17), in the indigo link style the app uses. */
function Ref({ n, on }: { n: number; on?: boolean }) {
  return (
    <span className={`rounded-[3px] px-0.5 font-semibold transition-colors duration-300 ${on ? "bg-[var(--mk-indigo)] text-white" : "text-[var(--mk-indigo)]"}`}>#{n}</span>
  );
}

function cards(step: Step | null): Card[] {
  const linked = step === 1;
  const traced = step === 3;
  return [
    {
      id: 21,
      x: cx(0),
      y: ROW_D,
      w: COL * 2 + GAP,
      h: 178,
      phase: "Decision",
      role: "Convergence",
      roleColor: "var(--mk-indigo)",
      title: "Patch the sync pipeline with idempotency keys. Revisit event-driven billing in Q2.",
      desc: "Backed by 3 of 4. Lena dissents: event-driven is cleaner in the long run.",
      body: (
        <>
          Because duplicates are real <Ref n={17} on={traced} />, delivery is at least once <Ref n={19} on={traced} />, and annual plans wait for
          renewal <Ref n={13} on={traced} />.
        </>
      ),
      who: "amit",
    },
    {
      id: 22,
      x: cx(2),
      y: ROW_D,
      w: COL * 2 + GAP,
      h: 178,
      phase: "Artifact",
      role: "Doc",
      roleColor: "var(--mk-cyan)",
      title: "Billing change: the one-pager",
      desc: "Drafted from the space, edited by Priya.",
      body: null,
      who: "priya",
    },
    {
      id: 14,
      x: cx(0),
      y: ROW_H,
      w: COL,
      h: 212,
      phase: "Hypothesis",
      role: "Claim",
      roleColor: "var(--mk-cyan)",
      title: "Event-driven billing makes usage pricing easy",
      desc: "Every usage event flows straight into the invoice, no nightly batch.",
      body: (
        <ul className="list-disc space-y-0.5 pl-4">
          <li>We already emit an event per API call</li>
          <li>Meter them, invoice monthly</li>
        </ul>
      ),
      who: "lena",
    },
    {
      id: 17,
      x: cx(1),
      y: ROW_H,
      w: COL,
      h: 212,
      phase: "Hypothesis",
      role: "Counter-claim",
      roleColor: "#c2417a",
      title: "Provider retries arrive out of order",
      desc: "Naive metering bills a retried event twice.",
      body: (
        <>
          Last week 0.8% of events arrived twice. Challenges <Ref n={14} on={linked} />.
        </>
      ),
      who: "marcus",
    },
    {
      id: 19,
      x: cx(2),
      y: ROW_H,
      w: COL,
      h: 212,
      phase: "Hypothesis",
      role: "Evidence",
      roleColor: "#1c7548",
      title: "Webhooks are delivered at least once",
      desc: "From the provider's docs, with sources.",
      body: (
        <>
          Dedupe on an idempotency key per event. Supports <Ref n={17} on={linked} />.
        </>
      ),
      who: "priya",
      link: true,
    },
    {
      id: 13,
      x: cx(3),
      y: ROW_H,
      w: COL,
      h: 212,
      phase: "Hypothesis",
      role: "Risk",
      roleColor: "#b85c0a",
      title: "Annual customers could get a surprise bill",
      desc: "A third of revenue is on annual plans.",
      body: <>Mitigation: grandfather annual plans until renewal.</>,
      who: "arun",
    },
  ];
}

// Which cards each highlight lights up; the rest dim.
const LIT: Record<Step, number[]> = { 0: [], 1: [14, 17, 19], 2: [22], 3: [21, 17, 19, 13] };
const AVATAR: Record<string, string> = { amit: "var(--mk-indigo)", lena: "var(--mk-cyan)", marcus: "#d8628a", priya: "#1c7548", arun: "#6b5a3e" };

/** The one-pager, as blocks: a heading, a short table and a list. */
function DocBody() {
  return (
    <div className="mt-2 grid grid-cols-[1fr_190px] gap-4 text-[11.5px] leading-[1.45]">
      <div>
        <p className="text-[12px] font-bold">What changes</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--mk-ink)]">
          <li>Usage pricing for new monthly plans in Q1</li>
          <li>Idempotency key on every billing event</li>
        </ul>
      </div>
      <table className="self-start border border-[var(--mk-ink)] text-[11px]">
        <tbody>
          {[
            ["Monthly", "Switch in Q1"],
            ["Annual", "At renewal"],
            ["Event billing", "Q2 review"],
          ].map(([a, b]) => (
            <tr key={a} className="border-b border-[var(--mk-rule)] last:border-0">
              <td className="border-r border-[var(--mk-rule)] px-2 py-0.5 font-semibold">{a}</td>
              <td className="px-2 py-0.5 text-[var(--mk-ink-2)]">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CardView({ c, step }: { c: Card; step: Step | null }) {
  const lit = step !== null && LIT[step].includes(c.id);
  const dim = step !== null && step !== 0 && !lit;
  const lead = (step === 1 && c.id === 17) || (step === 2 && c.id === 22) || (step === 3 && c.id === 21);
  const selected = step === 3 && c.id === 21;
  return (
    <div className="absolute transition-opacity duration-500" style={{ left: c.x, top: c.y, width: c.w, height: c.h, opacity: dim ? 0.38 : 1 }}>
      {/* Stacked sheets behind a hovered card, as in the app */}
      {[3, 2, 1].map((n) => (
        <span
          key={n}
          aria-hidden
          className="absolute inset-0 rounded-[5px] border border-[var(--mk-paper)] bg-[var(--mk-ink)] transition-[transform,opacity] ease-out"
          style={{ transform: lead && !selected ? `translate(${n * 3}px, ${n * 3}px)` : "none", opacity: lead && !selected ? 1 : 0, transitionDuration: `${270 + n * 100}ms` }}
        />
      ))}
      <div
        className={`relative z-[4] flex h-full flex-col overflow-hidden rounded-[5px] border bg-white px-4 pb-3 pt-3.5 transition-[transform,box-shadow,border-color] duration-500 ease-out ${
          selected
            ? "-translate-x-0.5 -translate-y-0.5 border-[var(--mk-indigo)] shadow-[4px_4px_0_var(--mk-indigo)]"
            : lead
              ? "-translate-x-[2px] -translate-y-[2px] border-[var(--mk-ink)]"
              : lit
                ? "border-[var(--mk-indigo)] shadow-[2px_2px_0_var(--mk-indigo)]"
                : "border-[var(--mk-ink)] shadow-[2px_2px_0_var(--mk-ink)]"
        }`}
      >
        <div className="flex items-start gap-3">
          <p className="min-w-0 flex-1 text-[10px] font-semibold uppercase leading-[1.5] tracking-[0.1em]">
            <span className="text-[var(--mk-indigo)]">{c.phase}</span>
            <span className="text-[var(--mk-rule)]"> · </span>
            <span style={{ color: c.roleColor }}>{c.role}</span>
          </p>
          {c.link && (
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[4px] border border-[var(--mk-ink)]">
              <Link2 className="h-3 w-3" />
            </span>
          )}
        </div>
        <p className={`mt-1 text-[15px] font-bold leading-[1.22] tracking-[-0.03em] transition-colors ${lead || selected ? "text-[var(--mk-indigo)]" : "text-[var(--mk-ink)]"}`}>{c.title}</p>
        <p className="mt-1.5 text-[12px] italic leading-[1.45] text-[var(--mk-ink-2)]">{c.desc}</p>
        {c.id === 22 ? <DocBody /> : <div className="mt-2 text-[12px] leading-[1.5] text-[var(--mk-ink)]">{c.body}</div>}
        <div className="mt-auto flex items-center gap-1.5 border-t border-[var(--mk-rule)] pt-2 text-[11.5px] text-[var(--mk-ink-2)]">
          <span className="grid h-[18px] w-[18px] place-items-center rounded-[3px] text-[9.5px] font-bold text-white" style={{ background: AVATAR[c.who] }}>
            {c.who[0].toUpperCase()}
          </span>
          <span className="font-semibold text-[var(--mk-ink)]">@{c.who}</span>
          <span className="tabular-nums">· No. {c.id}</span>
          {c.id === 22 && <span className="ml-auto font-semibold text-[var(--mk-indigo)]">Export · Share</span>}
        </div>
      </div>
    </div>
  );
}

function PhaseHead({ y, n, name, count, converge }: { y: number; n: number; name: string; count: number; converge?: boolean }) {
  return (
    <div className="absolute flex items-center gap-3 border-b border-[var(--mk-ink)] pb-2" style={{ left: 32, top: y, width: W - 64 }}>
      <span className="mk-bit inline-flex items-center gap-2 text-[var(--mk-indigo)]">
        <span className="inline-block h-2 w-2 bg-[var(--mk-indigo)]" />§{n} {name}
      </span>
      {converge && (
        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--mk-ink)] bg-white px-2 py-0.5 text-[12px] font-semibold shadow-[2px_2px_0_var(--mk-ink)]">
          <GitMerge className="h-3 w-3 text-[var(--mk-indigo)]" /> Converge <span className="text-[var(--mk-indigo)]">1</span>
        </span>
      )}
      <span className="ml-auto text-[12px] font-semibold tabular-nums text-[var(--mk-ink-2)]">
        {count} {count === 1 ? "card" : "cards"}
      </span>
    </div>
  );
}

/** A numbered marker pinned beside what a highlight points at. */
function Marker({ n, x, y, on }: { n: number; x: number; y: number; on: boolean }) {
  return (
    <span
      aria-hidden
      className={`absolute z-10 grid h-7 w-7 place-items-center border-2 border-[var(--mk-ink)] text-[12px] font-bold transition-[transform,background-color,color] duration-300 ${
        on ? "scale-110 bg-[var(--mk-indigo)] text-white" : "bg-white text-[var(--mk-ink)]"
      }`}
      style={{ left: x, top: y }}
    >
      {n}
    </span>
  );
}

export default function HeroWindow() {
  const frame = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [step, setStep] = useState<Step>(0);
  const [pinned, setPinned] = useState(false);
  const [still, setStill] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / W));
    if (frame.current) ro.observe(frame.current);
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    if (root.current) io.observe(root.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      setStep(3);
    }
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  useEffect(() => {
    if (pinned || still || !visible) return;
    const t = setTimeout(() => setStep((s) => ((s + 1) % 4) as Step), DWELL);
    return () => clearTimeout(t);
  }, [step, pinned, still, visible]);

  const list = cards(step);
  const at = (id: number) => list.find((c) => c.id === id)!;
  const d = at(21);

  return (
    <div ref={root}>
      <div className="mk-hard overflow-hidden rounded-[6px] bg-white">
        <style>{`
          @keyframes hw-draw { from { stroke-dashoffset: 120; } to { stroke-dashoffset: 0; } }
          .hw-trace { stroke-dasharray: 6 5; animation: hw-draw 700ms ease-out both; }
          @keyframes hw-bar { from { transform: scaleX(0); } to { transform: scaleX(1); } }
          @media (prefers-reduced-motion: reduce) { .hw-trace { animation: none; } }
        `}</style>
        {/* Window bar, as on a space */}
        <div className="flex items-center gap-2 border-b border-[var(--mk-ink)] px-3 py-1.5">
          <span className="flex gap-1" aria-hidden>
            <span className="h-2 w-2 bg-[var(--mk-ink)]" />
            <span className="h-2 w-2 bg-[#868896]" />
            <span className="h-2 w-2 bg-[#c2c4cc]" />
          </span>
          <span className="truncate text-[10.5px] font-semibold uppercase tracking-[0.09em]">space://usage-based-billing</span>
        </div>
        <div
          ref={frame}
          className="mk-grid relative w-full overflow-hidden bg-[var(--mk-paper)]"
          style={{ height: H * scale }}
          role="img"
          aria-label="A Collabrr space: a header with a topic and summary derived from the cards, then a Decision section with a convergence card and a one-page doc, and a Hypothesis section with a claim, a counter-claim, evidence and a risk that reference each other by number"
        >
          <div className="absolute left-0 top-0 origin-top-left" style={{ width: W, height: H, transform: `scale(${scale})` }}>
            {/* Space header */}
            <div className="absolute rounded-[6px] border border-[var(--mk-ink)] bg-white" style={{ left: 32, top: 24, width: W - 64, height: 214 }}>
              <div className="grid h-full grid-cols-[1fr_272px] gap-6 p-6">
                <div
                  className={`min-w-0 rounded-[4px] outline-2 outline-offset-[6px] transition-[outline-color] duration-300 ${step === 0 ? "outline-dashed outline-[var(--mk-indigo)]" : "outline-transparent"}`}
                >
                  <p className="mk-bit inline-flex items-center gap-2 text-[var(--mk-indigo)]">
                    <span className="inline-block h-2 w-2 bg-[var(--mk-indigo)]" />
                    Space · Product
                  </p>
                  <p className="mk-display mt-2.5 text-[30px]">
                    Usage-based billing, without double-counting
                    <PixelIcon name="spark" color="var(--mk-indigo)" className="ml-2 inline-block h-6 w-6 align-top" />
                  </p>
                  <p className="mt-2 max-w-[600px] text-[13.5px] leading-[1.5] text-[var(--mk-ink-2)]">
                    Usage pricing this quarter hinges on metering the team can trust. Split on event-driven billing, agreed on the annual-plan risk,
                    converged on idempotency keys.
                  </p>
                  <div className="mt-3.5 flex items-center gap-2 text-[12.5px] font-semibold">
                    <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--mk-ink)] bg-white px-2.5 py-1 shadow-[2px_2px_0_var(--mk-ink)]">
                      <PixelIcon name="spark" color="var(--mk-indigo)" className="h-3 w-3" /> Summary
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--mk-ink)] bg-white px-2.5 py-1 shadow-[2px_2px_0_var(--mk-ink)]">
                      <GitMerge className="h-3 w-3 text-[var(--mk-indigo)]" /> Converge <span className="text-[var(--mk-indigo)]">1</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--mk-ink)] bg-white px-2.5 py-1 shadow-[2px_2px_0_var(--mk-ink)]">
                      <FileText className="h-3 w-3 text-[var(--mk-indigo)]" /> Artifacts <span className="text-[var(--mk-indigo)]">1</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-ink)] px-2.5 py-1 text-white shadow-[2px_2px_0_var(--mk-indigo)]">
                      <Users className="h-3 w-3" /> Members
                    </span>
                    <span className="ml-1 flex gap-1">
                      {Object.entries(AVATAR).map(([u, c]) => (
                        <span key={u} className="grid h-6 w-6 place-items-center rounded-[3px] border border-[var(--mk-ink)] text-[10px] font-bold text-white" style={{ background: c }}>
                          {u[0].toUpperCase()}
                        </span>
                      ))}
                    </span>
                  </div>
                </div>
                <dl className="grid grid-cols-2 self-start border-l border-t border-[var(--mk-ink)]">
                  {[
                    { l: "Cards", v: 9, c: "var(--mk-ink)" },
                    { l: "Contributors", v: 5, c: "var(--mk-ink)" },
                    { l: "Links", v: 3, c: "var(--mk-indigo)" },
                    { l: "Phases", v: 3, c: "var(--mk-cyan)" },
                  ].map((s) => (
                    <div key={s.l} className="border-b border-r border-[var(--mk-ink)] px-3.5 py-2.5">
                      <dd className="mk-display text-[26px] tabular-nums" style={{ color: s.c }}>
                        {s.v}
                      </dd>
                      <dt className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-ink-2)]">{s.l}</dt>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <PhaseHead y={ROW_D - 40} n={3} name="Decision" count={2} />
            <PhaseHead y={ROW_H - 40} n={2} name="Hypothesis" count={4} converge />

            {/* The decision's trace down to the cards behind it */}
            {step === 3 && (
              <svg className="pointer-events-none absolute inset-0 z-[5]" width={W} height={H} aria-hidden>
                {[17, 19, 13].map((id, k) => {
                  const c = at(id);
                  const x1 = d.x + 180 + k * 110;
                  const y1 = d.y + d.h;
                  const x2 = c.x + c.w / 2;
                  const y2 = c.y;
                  return (
                    <path
                      key={id}
                      d={`M ${x1} ${y1} C ${x1} ${y1 + 40}, ${x2} ${y2 - 40}, ${x2} ${y2}`}
                      className="hw-trace"
                      fill="none"
                      stroke="var(--mk-indigo)"
                      strokeWidth={2}
                      style={{ animationDelay: `${k * 120}ms` }}
                    />
                  );
                })}
              </svg>
            )}

            {list.map((c) => (
              <CardView key={c.id} c={c} step={step} />
            ))}

            <Marker n={1} x={W - 64} y={14} on={step === 0} />
            <Marker n={2} x={cx(1) + COL - 18} y={ROW_H - 12} on={step === 1} />
            <Marker n={3} x={cx(3) + COL - 18} y={ROW_D - 12} on={step === 2} />
            <Marker n={4} x={cx(1) + COL - 18} y={ROW_D - 12} on={step === 3} />

            {/* More below */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[6] h-16 bg-gradient-to-t from-[var(--mk-paper)] to-transparent" />
          </div>
        </div>
      </div>

      {/* What each highlight shows; click to pin one */}
      <div className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" role="group" aria-label="What this space shows">
        {STEPS.map((s, i) => {
          const on = step === i;
          return (
            <button
              key={s.title}
              type="button"
              aria-pressed={on && pinned}
              onClick={() => {
                if (on && pinned) setPinned(false);
                else {
                  setStep(i as Step);
                  setPinned(true);
                }
              }}
              className={`relative flex flex-col justify-start overflow-hidden rounded-[5px] border border-[var(--mk-ink)] p-4 text-left transition-[background-color,box-shadow,transform] duration-300 ${
                on ? "-translate-x-0.5 -translate-y-0.5 bg-white shadow-[3px_3px_0_var(--mk-indigo)]" : "bg-[var(--mk-paper)] hover:bg-white"
              }`}
            >
              <span className="flex items-center gap-2">
                <span className={`grid h-6 w-6 shrink-0 place-items-center border-2 border-[var(--mk-ink)] text-[11px] font-bold ${on ? "bg-[var(--mk-indigo)] text-white" : "bg-white"}`}>{i + 1}</span>
                <span className="text-[14.5px] font-bold tracking-[-0.02em]">{s.title}</span>
              </span>
              <span className="mt-2 block text-[13px] leading-[1.45] text-[var(--mk-ink-2)]">{s.line}</span>
              {on && !pinned && !still && (
                <span
                  key={`bar-${step}`}
                  aria-hidden
                  className="absolute bottom-0 left-0 h-[3px] w-full origin-left bg-[var(--mk-indigo)]"
                  style={{ animation: `hw-bar ${DWELL}ms linear both` }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
