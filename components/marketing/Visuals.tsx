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
import { sound } from "./Sound";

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

function Ref({ id, lit = false }: { id: number; lit?: boolean }) {
  return (
    <span data-ref={id} className={`font-semibold text-[var(--mk-indigo)] ${lit ? "mk-ref-lit" : ""}`}>
      @{id}
    </span>
  );
}

/** Where `el` sits inside `box`, by layout (ignores transforms, so it's right
 *  even while a card is mid-flip). */
function offsetIn(el: HTMLElement, box: HTMLElement) {
  let x = 0;
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== box) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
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
  badge,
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
  badge?: React.ReactNode;
  onHover?: (on: boolean) => void;
}) {
  return (
    <div
      style={style}
      onPointerEnter={onHover && (() => onHover(true))}
      onPointerLeave={onHover && (() => onHover(false))}
      className={`mk-mini relative rounded-[5px] border border-[var(--mk-ink)] bg-white px-3.5 pb-3 pt-3.5 shadow-[2px_2px_0_var(--mk-ink)] ${hot ? "mk-hot" : ""} ${className}`}
    >
      {badge}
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
  ["L", "bg-[var(--mk-indigo)]", "Berlin", "Lena"],
  ["M", "bg-[var(--mk-cyan)]", "Austin", "Marcus"],
  ["W", "bg-[#d8628a]", "Singapore", "Wei"],
] as const;

const STANDS = [
  "two options on the table, provider retry ordering contested, migration timing still a risk.",
  "two options on the table, retry ordering still contested; the migration risk now has a mitigation.",
];

// The hero's story, in seconds. Each card is "being written" for WRITE
// seconds before it flips in; links draw from the @ref to the card it cites.
const WRITE = 1.25;
const S = {
  c142: 1.0,
  c148: 2.7,
  c151: 4.4,
  link1: [5.7, 6.8],
  c157: 8.0,
  sug: 9.8,
  link2: [11.0, 12.1],
  post: 13.6,
  stands: 14.6,
  out: 19.6,
  loop: 20.4,
} as const;
// The picture shown without motion: every card, both links, the suggestion not yet posted.
const STILL = 12.8;

type Ev = { at: number; msg: string; who?: number; kind?: "card" | "link" | "post" };
const EVENTS: Ev[] = [
  { at: S.c142 - WRITE, msg: "Lena is writing…" },
  { at: S.c142, msg: "Lena posted a claim", who: 0, kind: "card" },
  { at: S.c148 - WRITE, msg: "Wei is writing…" },
  { at: S.c148, msg: "Wei added evidence", who: 2, kind: "card" },
  { at: S.c151 - WRITE, msg: "Marcus is writing…" },
  { at: S.c151, msg: "Marcus countered No. 142", who: 1, kind: "card" },
  { at: S.link1[1], msg: "No. 151 → No. 142", kind: "link" },
  { at: S.c157 - WRITE, msg: "Lena is writing…" },
  { at: S.c157, msg: "Lena flagged a risk", who: 0, kind: "card" },
  { at: S.sug - WRITE, msg: "AI is reading the space…" },
  { at: S.sug, msg: "AI suggested a mitigation", kind: "card" },
  { at: S.link2[1], msg: "Suggestion → No. 157", kind: "link" },
  { at: S.post, msg: "Lena posted the suggestion", who: 0, kind: "post" },
  { at: S.stands, msg: "Summary updated" },
];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

type Arc = { d: string; sx: number; sy: number } | null;
const HERO_LINKS = [
  { ref: "[data-ref='142']", card: "[data-slot='142']", side: "l" },
  { ref: "[data-sug] [data-ref='157']", card: "[data-slot='157']", side: "r" },
] as const;

/** Hero: one live space, as a crisp window, telling its story on a loop. */
export function HeroSpace() {
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const on = useOnScreen(root, 0.15);
  const [motion, setMotion] = useState(false);
  const [t, setT] = useState<number>(STILL);
  const tRef = useRef(STILL);
  tRef.current = t;
  const [hot, setHot] = useState<number | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [arcs, setArcs] = useState<Arc[]>([null, null]);

  // Measure the links once laid out, and on resize.
  useLayoutEffect(() => {
    const box = grid.current;
    if (!box) return;
    const measure = () =>
      setArcs(
        HERO_LINKS.map(({ ref, card, side }) => {
          const r = box.querySelector<HTMLElement>(ref);
          const c = box.querySelector<HTMLElement>(card);
          if (!r || !c) return null;
          const a = offsetIn(r, box);
          const b = offsetIn(c, box);
          const sy = a.y + a.h / 2;
          const ey = b.y + Math.min(b.h / 2, 34);
          if (side === "l") {
            const sx = a.x - 3;
            const ex = b.x - 3;
            const bx = Math.min(sx, ex) - 10;
            // An elbow, like the boxes: out, up, straight in.
            return { d: `M${sx},${sy} H${bx} V${ey} H${ex}`, sx, sy };
          }
          const sx = a.x + a.w + 3;
          const ex = b.x + b.w + 4;
          const bx = Math.max(sx, ex) + 10;
          return { d: `M${sx},${sy} H${bx} V${ey} H${ex}`, sx, sy };
        }),
      );
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (reduced()) return;
    setMotion(true);
    setT(0);
  }, []);

  // The story's clock: runs only while the hero is on screen.
  useEffect(() => {
    if (!motion || !on) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      acc += dt;
      // Smooth only while a link is being drawn; the rest of the story reads fine at 15fps.
      const tt = tRef.current;
      const drawing = (tt >= S.link1[0] && tt <= S.link1[1]) || (tt >= S.link2[0] && tt <= S.link2[1]);
      if (acc > (drawing ? 1 / 60 : 1 / 15)) {
        const step = acc;
        acc = 0;
        setT((x) => (x + step) % S.loop);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [motion, on]);

  // Hero tilts in 3D toward the pointer; layers inside move by depth.
  // Each element gets its own transform (one write per frame, at most), so a
  // mouse move never restyles the whole hero.
  useEffect(() => {
    const sec = root.current?.closest("section");
    const stage = root.current;
    if (!sec || !stage || reduced()) return;
    const layers: [HTMLElement, number, number][] = [];
    for (const [cls, kx, ky] of [
      ["mk-depth-1", 4, 3],
      ["mk-depth-2", 9, 7],
      ["mk-depth-3", -26, -18],
    ] as const)
      sec.querySelectorAll<HTMLElement>(`.${cls}`).forEach((el) => layers.push([el, kx, ky]));
    let rx = 0;
    let ry = 0;
    let raf = 0;
    const apply = () => {
      raf = 0;
      stage.style.transform = rx || ry ? `perspective(1300px) rotateX(${(ry * -7).toFixed(2)}deg) rotateY(${(rx * 9).toFixed(2)}deg)` : "";
      for (const [el, kx, ky] of layers) el.style.translate = rx || ry ? `${(rx * kx).toFixed(1)}px ${(ry * ky).toFixed(1)}px` : "";
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    let rect = sec.getBoundingClientRect();
    const enter = () => void (rect = sec.getBoundingClientRect());
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      rx = (e.clientX - rect.left) / rect.width - 0.5;
      ry = (e.clientY - rect.top) / rect.height - 0.5;
      queue();
    };
    const leave = () => {
      rx = ry = 0;
      queue();
    };
    sec.addEventListener("pointerenter", enter);
    sec.addEventListener("pointermove", move);
    sec.addEventListener("pointerleave", leave);
    window.addEventListener("scroll", enter, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      sec.removeEventListener("pointerenter", enter);
      sec.removeEventListener("pointermove", move);
      sec.removeEventListener("pointerleave", leave);
      window.removeEventListener("scroll", enter);
    };
  }, []);

  const evIndex = EVENTS.reduce((k, e, i) => (t >= e.at ? i : k), -1);
  const ev = evIndex >= 0 ? EVENTS[evIndex] : null;
  const rewinding = motion && t >= S.out;

  // Sounds, when each beat of the story lands.
  const lastEv = useRef(-1);
  useEffect(() => {
    if (!motion || evIndex === lastEv.current) return;
    lastEv.current = evIndex;
    const k = EVENTS[evIndex]?.kind;
    if (k === "card") sound.pop();
    else if (k === "link") sound.link();
    else if (k === "post") sound.chime();
  }, [evIndex, motion]);

  const posted = t >= S.post && !rewinding;
  const stands = STANDS[t >= S.stands ? 1 : 0];
  const prevStands = useRef(stands);
  useEffect(() => {
    if (prevStands.current === stands) return;
    prevStands.current = stands;
    let n = 0;
    const id = window.setInterval(() => {
      n += 2;
      setTyped(n >= stands.length ? null : stands.slice(0, n));
      if (n >= stands.length) window.clearInterval(id);
    }, 22);
    return () => window.clearInterval(id);
  }, [stands]);

  const shown = (at: number) => t >= at && !rewinding;
  const writing = (at: number) => motion && t >= at - WRITE && t < at;
  const p1 = ease(clamp01((t - S.link1[0]) / (S.link1[1] - S.link1[0])));
  const p2 = ease(clamp01((t - S.link2[0]) / (S.link2[1] - S.link2[0])));
  const prog = [rewinding ? 0 : p1, rewinding ? 0 : p2];
  const arrived = (i: number) => prog[i] >= 1;
  const ringing = (i: number) => motion && t >= S[i ? "link2" : "link1"][1] && t < S[i ? "link2" : "link1"][1] + 1.1;
  const refLit = (i: number) => motion && t >= S[i ? "link2" : "link1"][0] - 0.5 && t < S[i ? "link2" : "link1"][1] + 0.6;
  const cards = 59 + [S.c142, S.c148, S.c151, S.c157, S.sug].filter((a) => t >= a).length + (posted ? 1 : 0);

  const isHot = (i: number) => hot === i;
  const hover = (i: number) => (v: boolean) => setHot(v ? i : null);

  const slot = (no: number | "sug", at: number, who: string, ai = false) => ({
    ghost: writing(at) ? (
      <div className="mk-fade absolute inset-0 grid place-items-center rounded-[5px] border border-dashed border-[var(--mk-indigo)] bg-[var(--mk-indigo-soft)]/60">
        <span className="flex items-center gap-2 text-[12px] font-semibold tracking-tight text-[var(--mk-indigo-deep)]">
          {ai ? <PixelIcon name="spark" color="var(--mk-indigo-deep)" className="mk-twinkle h-3.5 w-3.5" /> : null}
          {who}
          <span className="mk-typing flex gap-[3px]" aria-hidden>
            <i />
            <i />
            <i />
          </span>
        </span>
      </div>
    ) : motion && !shown(at) ? (
      <div aria-hidden className="absolute inset-0 rounded-[5px] border border-dashed border-[var(--mk-ink-2)]/30" />
    ) : null,
    style: (shown(at) ? undefined : { opacity: 0, transform: "perspective(700px) rotateX(-78deg) translateY(-6px)" }) as React.CSSProperties | undefined,
    no,
  });

  const s142 = slot(142, S.c142, "Lena is writing");
  const s148 = slot(148, S.c148, "Wei is writing");
  const s151 = slot(151, S.c151, "Marcus is writing");
  const s157 = slot(157, S.c157, "Lena is writing");
  const sSug = slot("sug", S.sug, "Reading the space", true);

  const badge = (show: boolean, text: string, key: string) =>
    show ? (
      <span key={key} className="mk-badge absolute -top-2.5 right-2.5 z-10 flex items-center gap-1 rounded-[3px] border border-[var(--mk-indigo)] bg-[var(--mk-indigo)] px-1.5 py-[1px] text-[9.5px] font-semibold uppercase tracking-[0.06em] text-white">
        <span aria-hidden>←</span>
        {text}
      </span>
    ) : null;

  return (
    <div ref={root} className="mk-stage">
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
                    {motion && ev?.who === k && (
                      <span key={evIndex} aria-hidden className="mk-ping absolute -inset-[3px] border-2 border-[var(--mk-indigo)]" />
                    )}
                  </span>
                ))}
              </div>
              {motion && (
                <span className="flex max-w-[11.5rem] items-center gap-1.5 text-[10.5px] tracking-tight text-[var(--mk-ink-2)]">
                  <span className="mk-live h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mk-green)]" />
                  <span key={evIndex} className="mk-fade truncate">
                    {ev?.msg ?? "Live · 3 time zones"}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* The scale of it: a discussion that has run for days, across phases */}
          <dl className="mb-3 grid grid-cols-4 border-l border-t border-[var(--mk-ink)]">
            {[
              [String(cards), "cards"],
              ["5", "phases"],
              ["3", "time zones"],
              ["11", "days open"],
            ].map(([n, l]) => (
              <div key={l} className="border-b border-r border-[var(--mk-ink)] px-2.5 py-1.5">
                <dd
                  key={n}
                  className={`text-[15px] font-bold tabular-nums leading-none tracking-[-0.03em] text-[var(--mk-ink)] ${l === "cards" && motion ? "mk-tick" : ""}`}
                >
                  {n}
                </dd>
                <dt className="mt-1 text-[9px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-ink-2)]">{l}</dt>
              </div>
            ))}
          </dl>

          <div className="mk-depth-1 mb-3 flex items-start gap-2 border border-dashed border-[var(--mk-cyan)] bg-[var(--mk-cyan-soft)] px-2.5 py-2 text-[12px] leading-snug text-[#08596c]">
            <PixelIcon name="spark" color="#08596c" className="mt-0.5 h-3 w-3 shrink-0" />
            <span>
              <b>Where it stands:</b> {typed ?? stands}
              {typed !== null && <span className="mk-caret" aria-hidden />}
            </span>
          </div>

          <div ref={grid} className="mk-depth-2 relative grid gap-3 sm:grid-cols-2">
            <div className="grid content-start gap-3">
              <div data-slot="142" className="relative">
                {s142.ghost}
                <MiniCard
                  author="lena"
                  initial="L"
                  tint="bg-[var(--mk-indigo)]"
                  phase="Hypothesis"
                  roles={["Claim"]}
                  no={142}
                  style={s142.style}
                  className={`mk-flip ${ringing(0) ? "mk-ring" : ""}`}
                  hot={isHot(0)}
                  onHover={hover(0)}
                  badge={badge(arrived(0), "Countered by No. 151", "b1")}
                  title="Event-driven billing lets us add usage pricing without touching invoicing."
                >
                  We believe events decouple metering from invoices; we&apos;ll know if a new plan ships in under a sprint.
                </MiniCard>
              </div>
              <div data-slot="151" className="relative">
                {s151.ghost}
                <MiniCard
                  author="marcus"
                  initial="M"
                  tint="bg-[var(--mk-cyan)]"
                  phase="Hypothesis"
                  roles={["Counter-claim"]}
                  no={151}
                  style={s151.style}
                  className="mk-flip"
                  hot={isHot(0)}
                  onHover={hover(0)}
                  title="Ordering isn't guaranteed by our payment provider."
                >
                  <Ref id={142} lit={refLit(0)} /> assumes events arrive in order. Provider retries arrive out of order today.
                </MiniCard>
              </div>
            </div>
            <div className="grid content-start gap-3">
              <div data-slot="148" className="relative">
                {s148.ghost}
                <MiniCard
                  author="wei"
                  initial="W"
                  tint="bg-[#d8628a]"
                  phase="Discovery"
                  roles={["Evidence"]}
                  no={148}
                  style={s148.style}
                  className="mk-flip"
                  title="3 of the last 5 billing incidents were sync timeouts."
                />
              </div>
              <div data-slot="157" className="relative">
                {s157.ghost}
                <MiniCard
                  author="lena"
                  initial="L"
                  tint="bg-[var(--mk-indigo)]"
                  phase="Specs"
                  roles={["Risk"]}
                  no={157}
                  style={s157.style}
                  className={`mk-flip ${ringing(1) ? "mk-ring" : ""}`}
                  hot={isHot(1)}
                  onHover={hover(1)}
                  badge={badge(arrived(1), posted ? "Mitigated · @lena" : "Mitigation suggested", posted ? "b3" : "b2")}
                  title="The migration window overlaps quarter-end close."
                />
              </div>
              <div data-slot="sug" className="relative">
                {sSug.ghost}
                <div
                  data-sug
                  onPointerEnter={() => setHot(1)}
                  onPointerLeave={() => setHot(null)}
                  style={sSug.style}
                  className={`mk-flip relative rounded-[5px] border p-3 transition-[background-color,border-color,box-shadow] duration-500 ${
                    posted
                      ? "border-solid border-[var(--mk-ink)] bg-white shadow-[2px_2px_0_var(--mk-ink)]"
                      : "mk-sheen border-dashed border-[var(--mk-indigo)] bg-[var(--mk-indigo-soft)]"
                  } ${isHot(1) ? "mk-hot" : ""}`}
                >
                  {posted && motion && (
                    <span className="mk-stamp mk-pixel absolute -top-2.5 right-2.5 border-2 border-[var(--mk-green)] bg-white px-1.5 text-[9px] text-[var(--mk-green)]">
                      Posted
                    </span>
                  )}
                  <div className="mk-pixel mb-1.5 flex items-center gap-1.5 text-[10px] text-[var(--mk-indigo-deep)]">
                    {posted ? (
                      <span key="posted" className="mk-fade flex items-center gap-1.5">
                        <span className="grid h-3.5 w-3.5 place-items-center rounded-[2px] bg-[var(--mk-indigo)] text-[8px] font-bold normal-case text-white">
                          L
                        </span>
                        Mitigation · @lena
                      </span>
                    ) : (
                      <>
                        <PixelIcon name="spark" color="var(--mk-indigo-deep)" className="h-3 w-3" /> Suggested · Mitigation
                      </>
                    )}
                  </div>
                  <p className="text-[12.5px] leading-snug text-[var(--mk-ink)]">
                    Cut over after close: run both pipelines in shadow mode for two weeks, addressing <Ref id={157} lit={refLit(1)} />.
                  </p>
                </div>
              </div>
            </div>

            {/* @links, drawn round the outside of the cards, a dot riding each one in */}
            <svg aria-hidden className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible">
              <defs>
                <marker id="mk-arrow" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="7" markerHeight="7" orient="auto">
                  <path d="M0,0.5 L7.5,4 L0,7.5 z" fill="var(--mk-indigo)" />
                </marker>
              </defs>
              {arcs.map((a, i) =>
                a && prog[i] > 0 ? (
                  <g key={i} className={isHot(i) ? "mk-arc-hot" : ""}>
                    <path d={a.d} pathLength={1} fill="none" stroke="var(--mk-indigo)" strokeOpacity="0.16" strokeWidth="7" strokeLinecap="butt" strokeLinejoin="miter" strokeDasharray={`${prog[i]} 1`} />
                    <path
                      d={a.d}
                      pathLength={1}
                      fill="none"
                      stroke="var(--mk-indigo)"
                      strokeWidth="2"
                      strokeLinecap="butt" strokeLinejoin="miter"
                      strokeDasharray={`${prog[i]} 1`}
                      markerEnd={prog[i] >= 1 ? "url(#mk-arrow)" : undefined}
                    />
                    <rect x={a.sx - 3} y={a.sy - 3} width="6" height="6" fill="var(--mk-indigo)" />
                  </g>
                ) : null,
              )}
            </svg>
            {arcs.map((a, i) =>
              a && prog[i] > 0 && prog[i] < 1 ? (
                <span
                  key={i}
                  aria-hidden
                  className="mk-rider pointer-events-none absolute left-0 top-0 z-30 h-[10px] w-[10px] border-2 border-white bg-[var(--mk-indigo)]"
                  style={{ offsetPath: `path('${a.d}')`, offsetDistance: `${prog[i] * 100}%` } as React.CSSProperties}
                />
              ) : null,
            )}
          </div>

          {/* Only a slice is on screen: the rest of the space sits beneath */}
          <div className="relative mb-2 mt-4">
            <div aria-hidden className="absolute inset-x-3 -bottom-[7px] h-3 rounded-b-[5px] border border-t-0 border-[var(--mk-ink)] bg-white" />
            <div aria-hidden className="absolute inset-x-1.5 -bottom-[4px] h-3 rounded-b-[5px] border border-t-0 border-[var(--mk-ink)] bg-white" />
            <div className="relative flex items-center gap-2 rounded-[5px] border border-[var(--mk-ink)] bg-white px-3 py-2 text-[12px] tracking-tight">
              <span className="font-semibold tabular-nums text-[var(--mk-ink)]">+ {cards - 4} more cards</span>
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
            <div className="border border-[var(--mk-amber)] bg-[var(--mk-amber-soft)] px-3 py-2">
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
  const beat = !Number.isFinite(s) ? -1 : [0, 1, 2, 3].filter(lit).length + (s >= T.decide ? 1 : 0);
  const lastBeat = useRef(-1);
  useEffect(() => {
    if (beat === lastBeat.current) return;
    if (beat > lastBeat.current && beat > 0) (beat === 5 ? sound.chime : sound.pop)();
    lastBeat.current = beat;
  }, [beat]);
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
                  style={{ top: 0, transform: `translateY(${(p1 * 16 - 3).toFixed(1)}px)` }}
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
                  style={{ top: 0, transform: `translateY(${(p2 * 16 - 3).toFixed(1)}px)` }}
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
              <span className="mk-fade mk-pixel absolute right-3 top-2.5 rotate-[-5deg] border-2 border-[var(--mk-green)] bg-white px-1.5 py-0.5 text-[9px] text-[var(--mk-green)]">
                Decided
              </span>
            )}
          </div>
        </div>
      </Window>
    </div>
  );
}
