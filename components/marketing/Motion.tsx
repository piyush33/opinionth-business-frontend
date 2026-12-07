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
    const grids = [...root.querySelectorAll<HTMLElement>(".mk-grid")];
    const move = (e: PointerEvent) => {
      const g = e.currentTarget as HTMLElement;
      const r = g.getBoundingClientRect();
      g.style.setProperty("--mx", `${e.clientX - r.left}px`);
      g.style.setProperty("--my", `${e.clientY - r.top}px`);
      g.style.setProperty("--mo", "1");
    };
    const leave = (e: PointerEvent) => (e.currentTarget as HTMLElement).style.setProperty("--mo", "0");
    grids.forEach((g) => {
      g.addEventListener("pointermove", move);
      g.addEventListener("pointerleave", leave);
    });
    return () => {
      io.disconnect();
      grids.forEach((g) => {
        g.removeEventListener("pointermove", move);
        g.removeEventListener("pointerleave", leave);
      });
    };
  }, []);
  return null;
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
