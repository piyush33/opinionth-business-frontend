"use client";

// Product illustrations for the marketing site, drawn in HTML so they stay
// sharp and match the app's own cards (phase · role kicker, italic
// description, ruled footer, @id links).
// Styled as crisp windows: 1px ink outlines, hard shadows, pixel title bars.
// Each one renders its finished state on the server and plays its story on
// top once it's on screen (never with reduced motion).
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { PixelIcon } from "./Bitmap";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Track whether `ref` is on screen. */
function useOnScreen(ref: React.RefObject<Element | null>, threshold = 0.25) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), {
      threshold,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold]);
  return on;
}

function Ref({ id }: { id: number }) {
  return (
    <span data-ref={id} className="font-semibold text-[var(--mk-indigo)]">
      @{id}
    </span>
  );
}

/** A window with a pixel title bar, the frame for every illustration. */
export function Window({
  title,
  children,
  className = "",
  dark = false,
  status,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  dark?: boolean;
  status?: React.ReactNode;
}) {
  return (
    <div className={`mk-hard overflow-hidden rounded-[6px] ${dark ? "bg-[var(--mk-ink)]" : "bg-white"} ${className}`}>
      <div
        className={`flex items-center gap-2 border-b px-3 py-1.5 ${
          dark ? "border-white/15 text-white/70" : "border-[var(--mk-ink)] text-[var(--mk-ink)]"
        }`}
      >
        <span className="flex gap-1" aria-hidden>
          <span className={`h-2 w-2 ${dark ? "bg-white/70" : "bg-[var(--mk-ink)]"}`} />
          <span className={`h-2 w-2 ${dark ? "bg-white/40" : "bg-[var(--mk-ink)]/40"}`} />
          <span className={`h-2 w-2 ${dark ? "bg-white/20" : "bg-[var(--mk-ink)]/20"}`} />
        </span>
        <span className="mk-pixel truncate text-[10px]">{title}</span>
        {status}
      </div>
      {children}
    </div>
  );
}

/** A card as it looks in the app: kicker (phase · roles), title, italic
 *  description, and a ruled footer with author and card number. */
export function MiniCard({
  author,
  initial,
  tint,
  phase,
  roles,
  children,
  title,
  no,
  className = "",
  style,
  hot = false,
  onHover,
}: {
  author: string;
  initial: string;
  tint: string;
  phase: string;
  roles: string[];
  children?: React.ReactNode;
  title: string;
  no?: number;
  className?: string;
  style?: React.CSSProperties;
  hot?: boolean;
  onHover?: (on: boolean) => void;
}) {
  return (
    <div
      data-card={no}
      style={style}
      onPointerEnter={onHover && (() => onHover(true))}
      onPointerLeave={onHover && (() => onHover(false))}
      className={`mk-mini rounded-[5px] border border-[var(--mk-ink)] bg-white px-3.5 pb-3 pt-3.5 shadow-[2px_2px_0_var(--mk-ink)] ${hot ? "mk-hot" : ""} ${className}`}
    >
      <p className="text-[9.5px] font-semibold uppercase tracking-[0.09em]">
        <span className="text-[var(--mk-indigo)]">{phase}</span>
        {roles.map((r) => (
          <span key={r}>
            <span className="text-[var(--mk-ink-2)]"> · </span>
            <span className="text-[var(--mk-cyan)]">{r}</span>
          </span>
        ))}
      </p>
      <p className="mt-1.5 text-[13.5px] font-bold leading-snug tracking-[-0.03em] text-[var(--mk-ink)]">{title}</p>
      {children && <p className="mt-1.5 text-[12px] italic leading-snug text-[var(--mk-ink-2)]">{children}</p>}
      <div className="mt-3 flex items-center gap-1.5 border-t border-[var(--mk-rule)] pt-2 text-[11px] tracking-tight text-[var(--mk-ink-2)]">
        <span className={`grid h-4 w-4 place-items-center rounded-[2px] text-[8.5px] font-bold text-white ${tint}`}>{initial}</span>
        <span className="font-semibold text-[var(--mk-ink)]">@{author}</span>
        {no !== undefined && <span>· No. {no}</span>}
        <span className="ml-auto text-[var(--mk-ink)]" aria-hidden>
          ↗
        </span>
      </div>
    </div>
  );
}

const PEOPLE = [
  ["L", "bg-[var(--mk-indigo)]", "Berlin"],
  ["M", "bg-[var(--mk-cyan)]", "Austin"],
  ["W", "bg-[#d8628a]", "Singapore"],
] as const;

const STANDS = [
  "two options on the table, provider retry ordering contested, migration timing still a risk.",
  "two options on the table, retry ordering still contested; the migration risk now has a mitigation.",
];

// What happens in the hero space while you watch: people in three cities add
// to it, one of them posts the card the AI suggested, the summary catches up.
const EVENTS: {
  who: number;
  msg: string;
  cards: number;
  posted?: boolean;
  stands?: number;
}[] = [
  { who: -1, msg: "", cards: 64 },
  { who: 2, msg: "Wei added evidence", cards: 65 },
  { who: 1, msg: "Marcus replied to No. 142", cards: 66 },
  { who: 0, msg: "Lena posted the suggested card", cards: 67, posted: true },
  { who: -1, msg: "Summary updated", cards: 67, posted: true, stands: 1 },
];

/** Links between cards: from an @ref to the card it cites, round the outside. */
type Arc = { d: string; sx: number; sy: number; ex: number; ey: number };
function useArcs(box: React.RefObject<HTMLDivElement | null>, links: { ref: number; card: number; side: "l" | "r"; within?: string }[]) {
  const [arcs, setArcs] = useState<Arc[]>([]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const b = el.getBoundingClientRect();
      setArcs(
        links.map(({ ref, card, side, within }) => {
          const scope = within ? el.querySelector(within) : el;
          const r = scope?.querySelector(`[data-ref="${ref}"]`)?.getBoundingClientRect();
          const c = el.querySelector(`[data-card="${card}"]`)?.getBoundingClientRect();
          if (!r || !c) return { d: "", sx: 0, sy: 0, ex: 0, ey: 0 };
          const sy = r.top - b.top + r.height / 2;
          const ey = c.top - b.top + Math.min(c.height / 2, 34);
          if (side === "l") {
            const sx = r.left - b.left - 3;
            const ex = c.left - b.left - 2;
            const bx = Math.min(sx, ex) - 13;
            return {
              d: `M${sx},${sy} C${bx},${sy} ${bx},${ey} ${ex},${ey}`,
              sx,
              sy,
              ex,
              ey,
            };
          }
          const sx = r.right - b.left + 3;
          const ex = c.right - b.left + 3;
          const bx = Math.max(sx, ex) + 13;
          return {
            d: `M${sx},${sy} C${bx},${sy} ${bx},${ey} ${ex},${ey}`,
            sx,
            sy,
            ex,
            ey,
          };
        }),
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
    // links is a constant per call site
  }, [box]);
  return arcs;
}

const HERO_LINKS = [
  { ref: 142, card: 142, side: "l" as const },
  { ref: 157, card: 157, side: "r" as const, within: "[data-sug]" },
];

/** Hero: one live space, as a crisp window. */
export function HeroSpace() {
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const on = useOnScreen(root);
  const [motion, setMotion] = useState(false);
  const [ev, setEv] = useState(0);
  const [drawn, setDrawn] = useState(true);
  const [hot, setHot] = useState<number | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const arcs = useArcs(grid, HERO_LINKS);

  useEffect(() => {
    if (reduced()) return;
    setMotion(true);
    setDrawn(false);
    const t = window.setTimeout(() => setDrawn(true), 1300);
    return () => window.clearTimeout(t);
  }, []);

  // The activity loop, only while the hero is on screen.
  useEffect(() => {
    if (!motion || !on) return;
    const t = window.setInterval(() => setEv((e) => (e + 1) % (EVENTS.length + 1)), 3400);
    return () => window.clearInterval(t);
  }, [motion, on]);

  const e = EVENTS[ev] ?? EVENTS[EVENTS.length - 1];
  const stands = STANDS[e.stands ?? 0];

  // Retype the summary when it changes.
  const prevStands = useRef(stands);
  useEffect(() => {
    if (prevStands.current === stands) return;
    prevStands.current = stands;
    let n = 0;
    const t = window.setInterval(() => {
      n += 2;
      setTyped(n >= stands.length ? null : stands.slice(0, n));
      if (n >= stands.length) window.clearInterval(t);
    }, 22);
    return () => window.clearInterval(t);
  }, [stands]);

  const link = (card: number) =>
    hot === null ? false : (hot === 0 && (card === 142 || card === 151)) || (hot === 1 && (card === 157 || card === -1));
  const hover = (i: number) => (v: boolean) => setHot(v ? i : null);
  const pop = (i: number): React.CSSProperties | undefined => (motion ? { ["--mk-d" as string]: `${200 + i * 110}ms` } : undefined);

  return (
    <div ref={root}>
      <Window title="space://billing-architecture-rethink">
        <div className="p-4">
          <div className="mb-3 flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="mk-pixel text-[10px] text-[var(--mk-ink-2)]">Engineering · Space</div>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="text-[18px] font-bold tracking-[-0.03em] text-[var(--mk-indigo)]">Billing Architecture Rethink</span>
                <PixelIcon name="spark" color="var(--mk-indigo)" className="mk-twinkle h-3.5 w-3.5" />
              </div>
              <p className="mt-0.5 text-[12.5px] text-[var(--mk-ink-2)]">Should we rebuild billing as an event-driven service?</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <div className="flex gap-1" aria-label="Participants in Berlin, Austin and Singapore">
                {PEOPLE.map(([i, c, city], k) => (
                  <span
                    key={city}
                    title={city}
                    className={`relative grid h-6 w-6 place-items-center border border-[var(--mk-ink)] text-[10px] font-bold text-white ${c}`}
                  >
                    {i}
                    {e.who === k && (
                      <span key={ev} aria-hidden className="mk-ping absolute -inset-[3px] border-2 border-[var(--mk-indigo)]" />
                    )}
                  </span>
                ))}
              </div>
              {motion && (
                <span className="flex max-w-[11rem] items-center gap-1.5 text-[10.5px] tracking-tight text-[var(--mk-ink-2)]">
                  <span className="mk-live h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mk-green)]" />
                  <span key={ev} className="mk-fade truncate">
                    {e.msg || "Live"}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* The scale of it: a discussion that has run for days, across phases */}
          <dl className="mb-3 grid grid-cols-4 border-l border-t border-[var(--mk-ink)]">
            {[
              [String(e.cards), "cards"],
              ["5", "phases"],
              ["3", "time zones"],
              ["11", "days open"],
            ].map(([n, l]) => (
              <div key={l} className="border-b border-r border-[var(--mk-ink)] px-2.5 py-1.5">
                <dd
                  key={n}
                  className={`text-[15px] font-bold tabular-nums leading-none tracking-[-0.03em] text-[var(--mk-ink)] ${l === "cards" && ev ? "mk-tick" : ""}`}
                >
                  {n}
                </dd>
                <dt className="mt-1 text-[9px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-ink-2)]">{l}</dt>
              </div>
            ))}
          </dl>

          <div className="mb-3 flex items-start gap-2 border border-dashed border-[var(--mk-cyan)] bg-[var(--mk-cyan-soft)] px-2.5 py-2 text-[12px] leading-snug text-[#08596c]">
            <PixelIcon name="spark" color="#08596c" className="mt-0.5 h-3 w-3 shrink-0" />
            <span>
              <b>Where it stands:</b> {typed ?? stands}
              {typed !== null && <span className="mk-caret" aria-hidden />}
            </span>
          </div>

          <div ref={grid} className="relative grid gap-3 sm:grid-cols-2">
            <div className="grid content-start gap-3">
              <MiniCard
                author="lena"
                initial="L"
                tint="bg-[var(--mk-indigo)]"
                phase="Hypothesis"
                roles={["Claim"]}
                no={142}
                className={motion ? "mk-pop" : ""}
                style={pop(0)}
                hot={link(142)}
                onHover={hover(0)}
                title="Event-driven billing lets us add usage pricing without touching invoicing."
              >
                We believe events decouple metering from invoices; we&apos;ll know if a new plan ships in under a sprint.
              </MiniCard>
              <MiniCard
                author="marcus"
                initial="M"
                tint="bg-[var(--mk-cyan)]"
                phase="Hypothesis"
                roles={["Counter-claim"]}
                no={151}
                className={motion ? "mk-pop" : ""}
                style={pop(1)}
                hot={link(151)}
                onHover={hover(0)}
                title="Ordering isn't guaranteed by our payment provider."
              >
                <Ref id={142} /> assumes events arrive in order. Provider retries arrive out of order today.
              </MiniCard>
            </div>
            <div className="grid content-start gap-3">
              <MiniCard
                author="wei"
                initial="W"
                tint="bg-[#d8628a]"
                phase="Discovery"
                roles={["Evidence"]}
                no={148}
                className={motion ? "mk-pop" : ""}
                style={pop(2)}
                title="3 of the last 5 billing incidents were sync timeouts."
              />
              <MiniCard
                author="lena"
                initial="L"
                tint="bg-[var(--mk-indigo)]"
                phase="Specs"
                roles={["Risk"]}
                no={157}
                className={motion ? "mk-pop" : ""}
                style={pop(3)}
                hot={link(157)}
                onHover={hover(1)}
                title="The migration window overlaps quarter-end close."
              />
              <div
                data-sug
                onPointerEnter={() => setHot(1)}
                onPointerLeave={() => setHot(null)}
                style={pop(4)}
                className={`rounded-[5px] border p-3 transition-[background-color,border-color,box-shadow] duration-500 ${motion ? "mk-pop" : ""} ${
                  e.posted
                    ? "border-solid border-[var(--mk-ink)] bg-white shadow-[2px_2px_0_var(--mk-ink)]"
                    : "mk-sheen border-dashed border-[var(--mk-indigo)] bg-[var(--mk-indigo-soft)]"
                } ${link(-1) ? "mk-hot" : ""}`}
              >
                <div className="mk-pixel mb-1.5 flex items-center gap-1.5 text-[10px] text-[var(--mk-indigo-deep)]">
                  {e.posted ? (
                    <span key="posted" className="mk-fade flex items-center gap-1.5">
                      <span className="grid h-3.5 w-3.5 place-items-center rounded-[2px] bg-[var(--mk-indigo)] text-[8px] font-bold normal-case text-white">
                        L
                      </span>
                      Mitigation · posted by @lena
                    </span>
                  ) : (
                    <>
                      <PixelIcon name="spark" color="var(--mk-indigo-deep)" className="h-3 w-3" /> Suggested · Mitigation
                    </>
                  )}
                </div>
                <p className="text-[12.5px] leading-snug text-[var(--mk-ink)]">
                  Cut over after close: run both pipelines in shadow mode for two weeks, addressing <Ref id={157} />.
                </p>
              </div>
            </div>

            {/* @links, drawn round the outside of the cards */}
            <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
              <defs>
                <marker id="mk-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
                  <path d="M0,0.5 L7.5,4 L0,7.5 z" fill="var(--mk-indigo)" />
                </marker>
              </defs>
              {arcs.map((a, i) =>
                a.d ? (
                  <g
                    key={i}
                    className={`mk-arc ${drawn ? "is-on" : ""} ${hot === i ? "is-hot" : ""}`}
                    style={{ ["--mk-d" as string]: `${i * 450}ms` }}
                  >
                    <path d={a.d} pathLength={1} fill="none" stroke="var(--mk-indigo)" strokeWidth="1.5" markerEnd="url(#mk-arrow)" />
                    <circle cx={a.sx} cy={a.sy} r="2.6" fill="var(--mk-indigo)" />
                  </g>
                ) : null,
              )}
            </svg>
          </div>

          {/* Only a slice is on screen: the rest of the space sits beneath */}
          <div className="relative mb-2 mt-4">
            <div
              aria-hidden
              className="absolute inset-x-3 -bottom-[7px] h-3 rounded-b-[5px] border border-t-0 border-[var(--mk-ink)] bg-white"
            />
            <div
              aria-hidden
              className="absolute inset-x-1.5 -bottom-[4px] h-3 rounded-b-[5px] border border-t-0 border-[var(--mk-ink)] bg-white"
            />
            <div className="relative flex items-center gap-2 rounded-[5px] border border-[var(--mk-ink)] bg-white px-3 py-2 text-[12px] tracking-tight">
              <span className="font-semibold tabular-nums text-[var(--mk-ink)]">+ {e.cards - 4} more cards</span>
              <span className="text-[var(--mk-ink-2)]">across Seed, Discovery, Hypothesis, Decision and Specs</span>
            </div>
          </div>
        </div>
      </Window>
    </div>
  );
}

/** A short lane with a dot travelling along it. */
function Lane({ vertical = false, delay = 0 }: { vertical?: boolean; delay?: number }) {
  return (
    <span
      aria-hidden
      className={`mk-run relative block ${vertical ? "h-5 w-px" : "h-px w-7"} bg-[var(--mk-ink-2)]/45`}
      data-dir={vertical ? "v" : "h"}
      style={{ ["--mk-d" as string]: `${delay}ms` }}
    >
      <i className="absolute block h-[6px] w-[6px] rounded-full bg-[var(--mk-indigo)]" />
    </span>
  );
}

/** Today: two layers, with complex discussion squeezed into the meeting. Proposed: three. */
export function LayersDiagram() {
  const box = "border border-[var(--mk-ink)] bg-white px-3 py-3 text-center";
  const arrow = "hidden items-center justify-center text-[var(--mk-ink-2)] sm:flex mk-pixel text-[11px]";
  return (
    <div className="grid gap-5">
      <div>
        <div className="mk-pixel mb-2 text-[10px] text-[var(--mk-ink-2)]">Today: two layers</div>
        <div className="grid items-stretch gap-2 sm:grid-cols-[1fr_auto_1.6fr]">
          <div className={box}>
            <div className="font-semibold tracking-tight">Chat</div>
            <div className="text-[12.5px] text-[var(--mk-ink-2)]">Linear and ephemeral</div>
          </div>
          <div className={arrow}>&lt;&gt;</div>
          <div className={box}>
            <div className="font-semibold tracking-tight">Meetings</div>
            <div className="mb-2.5 text-[12.5px] text-[var(--mk-ink-2)]">Compressed, context lost</div>
            <div className="mk-squeeze border border-[var(--mk-amber)] bg-[var(--mk-amber-soft)] px-3 py-2">
              <div className="text-[13.5px] font-semibold text-[var(--mk-amber)]">Complex discussion</div>
              <div className="text-[12px] text-[var(--mk-amber)]">Squeezed into one hour</div>
            </div>
          </div>
        </div>
      </div>
      <div className="border-t border-dashed border-[var(--mk-ink)]/30" />
      <div>
        <div className="mk-pixel mb-2 text-[10px] text-[var(--mk-ink-2)]">With Collabrr: three layers</div>
        <div className="grid items-stretch gap-2 sm:grid-cols-[1fr_auto_1.5fr_auto_1fr]">
          <div className={box}>
            <div className="font-semibold tracking-tight">Signal</div>
            <div className="text-[12.5px] text-[var(--mk-ink-2)]">Chat for quick updates</div>
          </div>
          <div className="hidden items-center sm:flex">
            <Lane />
          </div>
          <div className="mk-hard-sm mk-glow bg-[var(--mk-indigo)] px-3 py-3 text-center text-white">
            <div className="font-semibold tracking-tight">Reasoning</div>
            <div className="text-[12.5px] text-white/85">Collabrr: async, persistent</div>
          </div>
          <div className="hidden items-center sm:flex">
            <Lane delay={900} />
          </div>
          <div className={box}>
            <div className="font-semibold tracking-tight">Convergence</div>
            <div className="text-[12.5px] text-[var(--mk-ink-2)]">Short calls, when needed</div>
          </div>
        </div>
      </div>
    </div>
  );
}

const TEAMS = [
  ["Product", "Customer friction evidence", "border-emerald-400 bg-emerald-50 text-emerald-800"],
  ["Design", "Alternative interaction", "border-sky-400 bg-sky-50 text-sky-800"],
  ["Engineering", "Technical constraint", "border-orange-400 bg-orange-50 text-orange-800"],
  ["Business", "Commercial consideration", "border-violet-400 bg-violet-50 text-violet-800"],
];

// The story's clock, in seconds: four teams add their angle, the one
// disagreement surfaces, only it travels to a 15-minute call, then a decision.
const T = {
  team: 0.4,
  gap: 0.55,
  split: 2.9,
  down1: 3.5,
  call: 4.3,
  callEnd: 6.6,
  down2: 6.7,
  decide: 7.4,
  loop: 12,
};

/** Checkout redesign: async contributions, one disagreement, a 15-minute call, a decision. */
export function DecisionFlow() {
  const root = useRef<HTMLDivElement>(null);
  const on = useOnScreen(root, 0.35);
  const [s, setS] = useState(Infinity); // Infinity: the finished picture
  const armed = useRef(false);

  useEffect(() => {
    if (reduced()) return;
    armed.current = true;
    // Start from the beginning if it isn't on screen yet.
    if ((root.current?.getBoundingClientRect().top ?? 0) > window.innerHeight * 0.65) setS(0);
  }, []);

  useEffect(() => {
    if (!armed.current || !on) return;
    const t0 = performance.now() - (Number.isFinite(s) ? s * 1000 : 0);
    const t = window.setInterval(() => setS(((performance.now() - t0) / 1000) % T.loop), 50);
    return () => window.clearInterval(t);
    // Restart only when visibility changes.
  }, [on]);

  const lit = (k: number) => s >= T.team + k * T.gap;
  const split = s >= T.split;
  const p1 = Math.min(1, Math.max(0, (s - T.down1) / (T.call - T.down1)));
  const calling = s >= T.call && s < T.callEnd;
  const called = s >= T.call;
  const p2 = Math.min(1, Math.max(0, (s - T.down2) / (T.decide - T.down2)));
  const decided = s >= T.decide;
  const left = calling ? Math.max(0, 15 * 60 * (1 - (s - T.call) / (T.callEnd - T.call - 0.3))) : 0;
  const clock = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(Math.floor(left % 60)).padStart(2, "0")}`;
  const still = !Number.isFinite(s);

  const fade = "transition-[opacity,background-color,border-color,color,box-shadow] duration-500";
  return (
    <div ref={root}>
      <Window title="space://checkout-redesign">
        <div className="grid gap-2.5 p-4">
          <div className="border border-[var(--mk-ink)] p-3.5">
            <div className="mk-pixel mb-1 text-[10px] text-[var(--mk-green)]">Async · 4 days</div>
            <div className="font-semibold tracking-tight">Simplify address selection to reduce checkout abandonment</div>
            <ul className="mt-2.5 grid gap-1.5 text-[13px]">
              {TEAMS.map(([team, what, c], k) => (
                <li key={team} className={`flex items-center gap-2 ${fade} ${lit(k) ? "opacity-100" : "opacity-35"}`}>
                  <span
                    className={`w-[86px] shrink-0 border px-1.5 py-px text-center text-[11px] font-semibold ${lit(k) ? c : "border-[var(--mk-rule)] bg-white text-[var(--mk-ink-2)]"} ${fade}`}
                  >
                    {team}
                  </span>
                  <span className="text-[var(--mk-ink-2)]">{what}</span>
                  {!still && lit(k) && <span className="mk-fade ml-auto text-[11px] font-semibold text-[var(--mk-green)]">+ card</span>}
                </li>
              ))}
            </ul>
          </div>
          <div
            className={`border p-3.5 ${fade} ${split ? "border-[var(--mk-amber)] bg-[var(--mk-amber-soft)]" : "border-[var(--mk-rule)] bg-white opacity-40"} ${
              !still && split && s < T.down1 + 0.4 ? "mk-flash" : ""
            }`}
          >
            <div className="mk-pixel mb-1 text-[10px] text-[var(--mk-amber)]">Unresolved disagreement</div>
            <p className="text-[13.5px] text-[#663509]">
              Everyone agrees address entry needs work. They disagree on removing manual entry versus redesigning the flow.
            </p>
          </div>
          <div className="flex flex-col items-center gap-1">
            <span aria-hidden className="relative block h-4 w-px bg-[var(--mk-ink-2)]/45">
              {!still && p1 > 0 && p1 < 1 && (
                <i
                  className="absolute -left-[2.5px] block h-[6px] w-[6px] rounded-full bg-[var(--mk-amber)]"
                  style={{ top: `${p1 * 100}%` }}
                />
              )}
            </span>
            <span className="mk-pixel flex items-center gap-1.5 text-[10px] text-[var(--mk-ink-2)]">
              <ArrowDown className="h-3 w-3" /> Only this goes to a call
            </span>
          </div>
          <div
            className={`flex items-start gap-3 border p-3.5 ${fade} ${calling ? "border-[var(--mk-indigo)] shadow-[2px_2px_0_var(--mk-indigo)]" : "border-[var(--mk-ink)]"} ${called || still ? "" : "opacity-40"}`}
          >
            <div className="flex-1">
              <div className="font-semibold tracking-tight">A focused 15-minute meeting</div>
              <p className="text-[13px] text-[var(--mk-ink-2)]">
                Resolve the one disagreement, not 45 minutes rebuilding the whole discussion.
              </p>
            </div>
            {calling && (
              <span className="mk-fade mt-0.5 flex items-center gap-1.5 border border-[var(--mk-indigo)] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[var(--mk-indigo)]">
                <span className="mk-live h-1.5 w-1.5 rounded-full bg-[#e0453a]" />
                {clock}
              </span>
            )}
          </div>
          <div className="flex justify-center">
            <span aria-hidden className="relative block h-4 w-px bg-[var(--mk-ink-2)]/45">
              {!still && p2 > 0 && p2 < 1 && (
                <i
                  className="absolute -left-[2.5px] block h-[6px] w-[6px] rounded-full bg-[var(--mk-green)]"
                  style={{ top: `${p2 * 100}%` }}
                />
              )}
            </span>
          </div>
          <div
            className={`relative border p-3.5 ${fade} ${decided || still ? "border-[var(--mk-green)] bg-[var(--mk-green-soft)]" : "border-[var(--mk-rule)] bg-white opacity-40"}`}
          >
            <div className="mk-pixel mb-1 text-[10px] text-[var(--mk-green)]">Decision</div>
            <p className="text-[13.5px] text-[#134a2e]">
              The chosen approach, the rationale with its evidence, and the hand-off to execution, linked to the cards that shaped it.
            </p>
            {!still && decided && (
              <span className="mk-stamp mk-pixel absolute right-3 top-2.5 border-2 border-[var(--mk-green)] bg-white px-1.5 py-0.5 text-[9px] text-[var(--mk-green)]">
                Decided
              </span>
            )}
          </div>
        </div>
      </Window>
    </div>
  );
}

/** Two AI modes: human + AI and AI + human. */
export function ModesDiagram() {
  const human = "border border-[var(--mk-cyan)] bg-[var(--mk-cyan-soft)] px-3 py-4 text-[13px] text-[#08596c]";
  const ai = "border border-[var(--mk-indigo)] bg-[var(--mk-indigo-soft)] px-3 py-2 text-[13px] text-[var(--mk-indigo-deep)]";
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="mk-tile border border-[var(--mk-ink)] bg-white p-4">
        <div className="mb-3 text-[14px] font-semibold tracking-tight text-[#08596c]">Human + AI</div>
        <div className={`${ai} mk-rise`}>AI enriches: summary · topic · gaps</div>
        <div className={`${human} mt-1.5`}>Base: the cards your team wrote</div>
      </div>
      <div className="mk-tile border border-[var(--mk-ink)] bg-white p-4">
        <div className="mb-3 text-[14px] font-semibold tracking-tight text-[var(--mk-indigo-deep)]">AI + human</div>
        <div className={`${human} mk-rise`}>People enrich: edit · argue · post · build on it</div>
        <div className={`${ai} mt-1.5 border-dashed`}>Base: an AI draft or opening card</div>
      </div>
      <p className="text-[13px] text-[var(--mk-ink-2)] sm:col-span-2">
        Either side can lay the base and either can enrich it. What people post becomes what the AI reads next.
      </p>
    </div>
  );
}
