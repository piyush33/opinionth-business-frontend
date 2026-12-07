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
 * - `[data-reveal]` rises in when scrolled to (only if it starts below the
 *   fold, so nothing on screen at load ever blinks out). `[data-reveal=stagger]`
 *   reveals its children one after another.
 * - `.mk-grid` sections light their dot grid around the pointer.
 */
export function LandingMotion() {
  useEffect(() => {
    const root = document.querySelector(".mk");
    if (!root || reduced()) return;
    root.classList.add("mk-anim");

    const vh = window.innerHeight;
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.replace("mk-wait", "mk-in");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -12% 0px" },
    );
    root.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => {
      if (el.getBoundingClientRect().top < vh * 0.92) return;
      if (el.dataset.reveal === "stagger") {
        [...el.children].forEach((c, i) => (c as HTMLElement).style.setProperty("--mk-d", `${Math.min(i, 8) * 70}ms`));
      }
      el.classList.add("mk-wait");
      io.observe(el);
    });

    // Pointer spotlight on the plotter-paper grid.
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

    // 3D tilt toward the pointer (mouse only), lifting the tile off the page.
    const tilts = [...root.querySelectorAll<HTMLElement>("[data-tilt]")];
    const tilt = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const el = e.currentTarget as HTMLElement;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      const m = Number(el.dataset.tilt) || 7;
      el.style.transform = `perspective(900px) rotateX(${(-y * m).toFixed(2)}deg) rotateY(${(x * m).toFixed(2)}deg) translateZ(14px)`;
    };
    const untilt = (e: PointerEvent) => ((e.currentTarget as HTMLElement).style.transform = "");
    tilts.forEach((el) => {
      el.addEventListener("pointermove", tilt);
      el.addEventListener("pointerleave", untilt);
    });

    // Diagrams swing up out of the page as they scroll in (3D, scroll-linked).
    // Written as the element's own transform, never as an inherited CSS
    // variable, so a scroll frame restyles one box, not everything inside it.
    // All reads happen before any write, so the browser lays out once.
    const swings = [...root.querySelectorAll<HTMLElement>("[data-swing]")];
    const last = swings.map(() => -1);
    let raf = 0;
    const swing = () => {
      raf = 0;
      const h = window.innerHeight;
      const tops = swings.map((el) => el.getBoundingClientRect());
      swings.forEach((el, i) => {
        const r = tops[i];
        if (r.bottom < -100 || r.top > h + 100) return;
        const p = Math.min(1, Math.max(0, (h - r.top) / (h * 0.55)));
        const v = Math.round((1 - p) ** 2 * 200) / 200;
        if (v === last[i]) return;
        last[i] = v;
        el.style.transform = v ? `perspective(1500px) rotateX(${(v * 26).toFixed(2)}deg) translateY(${(v * 46).toFixed(1)}px) scale(${(1 - v * 0.05).toFixed(4)})` : "";
        el.style.opacity = v ? (1 - v * 0.75).toFixed(3) : "";
      });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(swing);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    swing();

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
      io.disconnect();
      kio.disconnect();
      pio.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      grids.forEach((g) => {
        g.removeEventListener("pointermove", move);
        g.removeEventListener("pointerleave", leave);
      });
      spots.forEach((d) => d.remove());
      tilts.forEach((el) => {
        el.removeEventListener("pointermove", tilt);
        el.removeEventListener("pointerleave", untilt);
      });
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
