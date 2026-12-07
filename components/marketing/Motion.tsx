"use client";

// Small pieces of motion for the marketing page. Everything renders its
// final state on the server, so the page reads the same without scripts or
// with reduced motion; the motion only plays on top.
import { useEffect, useRef, useState } from "react";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Run `fn` the first time `el` is well on screen. */
function onceVisible(el: Element, fn: () => void, threshold = 0.35) {
  const io = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) {
        io.disconnect();
        fn();
      }
    },
    { threshold },
  );
  io.observe(el);
  return () => io.disconnect();
}

/**
 * Page-wide motion, mounted once:
 * - `.mk-grid` sections light their dot grid around the pointer.
 */
export function LandingMotion() {
  useEffect(() => {
    const root = document.querySelector(".mk");
    if (!root || reduced()) return;
    root.classList.add("mk-anim");

    // The pointer's position goes on its own empty layer, not on the section,
    // so moving the mouse restyles that layer only.
    const grids = [...root.querySelectorAll<HTMLElement>(".mk-grid")];
    const spots = new Map<HTMLElement, HTMLElement>();
    grids.forEach((g) => {
      const d = document.createElement("div");
      d.className = "mk-spot";
      d.setAttribute("aria-hidden", "true");
      g.prepend(d);
      spots.set(g, d);
    });
    const move = (e: PointerEvent) => {
      const g = e.currentTarget as HTMLElement;
      const d = spots.get(g)!;
      const r = g.getBoundingClientRect();
      d.style.setProperty("--mx", `${e.clientX - r.left}px`);
      d.style.setProperty("--my", `${e.clientY - r.top}px`);
      d.style.opacity = "1";
    };
    const leave = (e: PointerEvent) => void (spots.get(e.currentTarget as HTMLElement)!.style.opacity = "0");
    grids.forEach((g) => {
      g.addEventListener("pointermove", move);
      g.addEventListener("pointerleave", leave);
    });

    // Boxes move in depth as they cross the screen: they rise up out of the
    // page as they scroll in (zooming in from behind it) and move out toward
    // the viewer as they scroll away, in both directions. While a box sits in
    // the middle of the screen it is flat and still (so hover works as usual).
    // Each box gets its own transform, all reads before writes, and only
    // when the value changes, so scrolling stays light.
    const zs = [...root.querySelectorAll<HTMLElement>("[data-z]")];
    const zLast = zs.map(() => "");
    let zRaf = 0;
    const depth = () => {
      zRaf = 0;
      const h = window.innerHeight;
      const rects = zs.map((el) => el.getBoundingClientRect());
      zs.forEach((el, i) => {
        const r = rects[i];
        if (r.bottom < -200 || r.top > h + 200) return;
        // Where the box's centre is on screen: 1 at the bottom edge, 0 at the top.
        const c = (r.top + Math.min(r.height, h) / 2) / h;
        const inn = Math.min(1, Math.max(0, (c - 0.72) / 0.36)); // entering from below
        const out = Math.min(1, Math.max(0, (0.24 - c) / 0.36)); // leaving at the top
        const ei = inn * inn;
        const eo = out * out;
        const z = Math.round(-70 * ei + 24 * eo); // a hint of depth, not a zoom
        const o = Math.round((1 - 0.3 * ei - 0.2 * eo) * 100) / 100;
        const v = z || o < 1 ? `perspective(1200px) translateZ(${z}px)|${o}` : "";
        if (v === zLast[i]) return;
        zLast[i] = v;
        el.style.transform = v ? `perspective(1200px) translateZ(${z}px)` : "";
        el.style.opacity = v ? String(o) : "";
      });
    };
    const onZ = () => {
      if (!zRaf) zRaf = requestAnimationFrame(depth);
    };
    window.addEventListener("scroll", onZ, { passive: true });
    window.addEventListener("resize", onZ);
    depth();

    // Sections off screen pause their decorative loops (see .mk-pause).
    const blocks = [...root.querySelectorAll<HTMLElement>("main > section, footer")];
    const pio = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("mk-pause", !e.isIntersecting)), {
      rootMargin: "200px 0px",
    });
    blocks.forEach((b) => pio.observe(b));

    // Kinetic words play when they come into view, and again on hover.
    const kin = [...root.querySelectorAll<HTMLElement>("[data-kinetic]")];
    const play = (el: Element) => {
      el.classList.remove("mk-play");
      void (el as HTMLElement).offsetWidth;
      el.classList.add("mk-play");
    };
    const kio = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && play(e.target)), { threshold: 0.8 });
    const replay = (e: Event) => {
      const el = e.currentTarget as HTMLElement;
      if (!el.getAnimations({ subtree: true }).some((a) => a.playState === "running")) play(el);
    };
    kin.forEach((el) => {
      kio.observe(el);
      el.addEventListener("pointerenter", replay);
    });

    return () => {
      cancelAnimationFrame(zRaf);
      window.removeEventListener("scroll", onZ);
      window.removeEventListener("resize", onZ);
      kio.disconnect();
      pio.disconnect();
      grids.forEach((g) => {
        g.removeEventListener("pointermove", move);
        g.removeEventListener("pointerleave", leave);
      });
      spots.forEach((d) => d.remove());
      kin.forEach((el) => el.removeEventListener("pointerenter", replay));
    };
  }, []);
  return null;
}

/** A word whose letters act out what it says: `forget` fades away, `stale`
 *  greys and droops, `squeeze` compresses, `fall` drops. Plays inside a
 *  `[data-kinetic]` block. Screen readers get the plain word. */
export function Kinetic({ fx, children }: { fx: "forget" | "stale" | "squeeze" | "fall"; children: string }) {
  let i = 0;
  return (
    <span className={`mk-k mk-k-${fx}`}>
      <span className="sr-only">{children}</span>
      <span aria-hidden>
        {children.split(/(\s+)/).map((w, k) =>
          /^\s+$/.test(w) ? (
            w
          ) : (
            <span key={k} className="inline-block whitespace-nowrap">
              {[...w].map((ch) => (
                <span key={i} className="inline-block" style={{ ["--i" as string]: i++ }}>
                  {ch}
                </span>
              ))}
            </span>
          ),
        )}
      </span>
    </span>
  );
}

const BUBBLES = ["+1", "wait, which doc?", "seen", "can we hop on a call?", "who decided this??", "+1", "bumping this"];

/** "63 replies": hover it and the thread spills over. */
export function Replies({ children }: { children: React.ReactNode }) {
  const [n, setN] = useState(0);
  return (
    <span
      className="relative inline-block cursor-default underline decoration-[var(--mk-indigo)] decoration-dotted decoration-2 underline-offset-4"
      onPointerEnter={() => !reduced() && setN((k) => k + 1)}
      onClick={() => !reduced() && setN((k) => k + 1)}
    >
      {children}
      {n > 0 && (
        <span key={n} aria-hidden className="pointer-events-none absolute bottom-full left-1/2 z-20 h-0 w-0">
          {BUBBLES.map((b, i) => (
            <span
              key={i}
              className="mk-bubble absolute whitespace-nowrap rounded-[10px] border border-[var(--mk-ink)] bg-white px-2 py-0.5 text-[12px] font-medium tracking-tight text-[var(--mk-ink)] shadow-[2px_2px_0_var(--mk-ink)]"
              style={{ ["--i" as string]: i, ["--x" as string]: `${((i * 53) % 140) - 70}px` }}
            >
              {b}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/** A number that counts up the first time it's seen. */
export function CountUp({ to, decimals = 0, prefix = "", suffix = "", ms = 1400 }: { to: number; decimals?: number; prefix?: string; suffix?: string; ms?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(to);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    setV(0);
    let raf = 0;
    const stop = onceVisible(el, () => {
      const t0 = performance.now();
      const tick = (now: number) => {
        const u = Math.min(1, (now - t0) / ms);
        setV(to * (1 - (1 - u) ** 4));
        if (u < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    return () => {
      stop();
      cancelAnimationFrame(raf);
    };
  }, [to, ms]);
  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {v.toFixed(decimals)}
      {suffix}
    </span>
  );
}

/** "This card → This space → Every space → The world", stepping outward on a loop. */
export function GrainSteps({ steps }: { steps: string[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const [i, setI] = useState(-1);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    let timer = 0;
    let on = false;
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      window.clearInterval(timer);
      if (on) {
        setI(0);
        timer = window.setInterval(() => setI((x) => (x + 1) % (steps.length + 1)), 1250);
      } else setI(-1);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearInterval(timer);
    };
  }, [steps.length]);
  return (
    <ol ref={ref} className="mt-4 flex flex-wrap items-center gap-2 text-[14px] font-semibold tracking-tight">
      {steps.map((t, k) => {
        const reached = i >= k && i < steps.length;
        const current = i === k;
        return (
          <li key={t} className="flex items-center gap-2">
            {k > 0 && (
              <span aria-hidden className="mk-lane relative block h-px w-6 bg-white/25" data-on={current ? "" : undefined}>
                <i className="absolute -top-[2.5px] left-0 block h-[6px] w-[6px] rounded-full bg-[#8fe3f3] opacity-0" />
              </span>
            )}
            <span
              className={`rounded-[4px] border px-3 py-1.5 transition-colors duration-300 ${
                current
                  ? "border-[#8fe3f3] bg-[#8fe3f3] text-[var(--mk-ink)]"
                  : reached
                    ? "border-[#8fe3f3]/70 bg-white/10 text-white"
                    : "border-white/30 bg-white/5"
              }`}
            >
              {t}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
