"use client";

// The line of reasoning, drawn down the page as you read: one indigo thread
// (the product film's running line) that wanders through the left margin,
// curls now and then, and reaches out to each section's label square, which
// lights up as the thread arrives. Ahead of the tip the route shows as a
// faint dotted map. On dark sections the thread turns phosphor cyan.
//
// Stations are `[data-thread]` elements; dark bands are `[data-dark]`.
// With reduced motion the whole thread is drawn at once, without the tip.
import { useEffect, useRef } from "react";

type Pt = [number, number];
type Station = { x: number; y: number; el: Element; len: number; g: number };

const SAMPLE = 5; // px between polyline samples

export default function Thread() {
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = svg.current;
    const root = el?.parentElement;
    if (!el || !root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const q = <T extends Element>(s: string) => el.querySelector(s) as T;
    const solid = q<SVGPathElement>("[data-k=solid]");
    const cyan = q<SVGPathElement>("[data-k=cyan]");
    const map = q<SVGPathElement>("[data-k=map]");
    const clip = q<SVGClipPathElement>("clipPath");
    const spurs = q<SVGGElement>("[data-k=spurs]");
    const tip = q<SVGGElement>("[data-k=tip]");
    const burstG = q<SVGGElement>("[data-k=burst]");
    let maxLit = -1;
    let ready = false;
    let burst = false;

    let pts: Pt[] = [];
    let cum: number[] = [];
    let maxY: number[] = [];
    let total = 0;
    let stations: Station[] = [];
    let dark: { y0: number; y1: number }[] = [];
    let drawn = 0;
    let rootTop = 0;
    let docHeight = 0;
    let litState: boolean[] = [];
    let tipDark = "";
    let tipShown = "";
    let target = 0;
    let raf = 0;
    let last = 0;

    const layout = () => {
      const rr = root.getBoundingClientRect();
      rootTop = rr.top + window.scrollY;
      docHeight = document.documentElement.scrollHeight;
      const at = (e: Element) => {
        const r = e.getBoundingClientRect();
        return { x: r.left - rr.left + r.width / 2, y: r.top - rr.top + r.height / 2, w: r.width };
      };
      const W = rr.width;
      // The container's own height, never its scrollHeight: scrollHeight
      // includes this SVG, so it could only ever grow, leaving the page
      // taller than its content and turning it into a hidden inner scroller.
      const H = root.offsetHeight;
      el.setAttribute("width", String(W));
      el.setAttribute("height", String(H));
      el.setAttribute("viewBox", `0 0 ${W} ${H}`);

      dark = [...root.querySelectorAll("[data-dark]")].map((d) => {
        const r = d.getBoundingClientRect();
        return { y0: r.top - rr.top, y1: r.bottom - rr.top };
      });
      clip.innerHTML = dark.map((d) => `<rect x="0" y="${d.y0}" width="${W}" height="${d.y1 - d.y0}"/>`).join("");

      const els = [...root.querySelectorAll("[data-thread]")].filter((e) => (e as HTMLElement).offsetParent !== null);
      stations = els.map((e) => {
        const p = at(e);
        // The thread passes a little left of the square, never under text.
        const g = Math.max(6, p.x - p.w / 2 - 22);
        return { x: p.x, y: p.y, el: e, len: 0, g };
      });
      if (stations.length < 2) return;

      // Build the route as a dense polyline: out of the first square, then
      // station to station through the margin, drifting and curling.
      pts = [];
      const push = (x: number, y: number) => pts.push([x, y]);
      const s0 = stations[0];
      for (let x = s0.x; x > s0.g; x -= SAMPLE) push(x, s0.y);
      for (let i = 0; i < stations.length - 1; i++) {
        const a = stations[i];
        const b = stations[i + 1];
        const run = b.y - a.y;
        const n = Math.max(2, Math.ceil(run / SAMPLE));
        const room = Math.min(a.g, b.g) - 4;
        const amp = Math.min(room * 0.7, 74) * (i % 3 === 1 ? 0.45 : 1);
        const r = Math.min(17, (room - amp) / 2);
        const curl = run > 520 && r >= 9 && i % 2 === 0;
        const t0 = 0.5;
        const dt = curl ? (2.3 * r) / run : 0;
        for (let k = 0; k <= n; k++) {
          const u = k / n;
          const ease = u * u * (3 - 2 * u);
          let x = a.g + (b.g - a.g) * ease - amp * Math.sin(Math.PI * u) ** 1.4;
          let y = a.y + run * u;
          if (curl && Math.abs(u - t0) < dt) {
            const th = (Math.PI * (u - t0 + dt)) / dt;
            x -= r * (1 - Math.cos(th));
            y += r * Math.sin(th) * 1.15;
          }
          push(x, y);
          if (curl && Math.abs(u - t0) < dt) {
            // Densify inside the curl so it stays round.
            const u2 = (k + 0.5) / n;
            if (Math.abs(u2 - t0) < dt) {
              const th = (Math.PI * (u2 - t0 + dt)) / dt;
              const e2 = u2 * u2 * (3 - 2 * u2);
              push(
                a.g + (b.g - a.g) * e2 - amp * Math.sin(Math.PI * u2) ** 1.4 - r * (1 - Math.cos(th)),
                a.y + run * u2 + r * Math.sin(th) * 1.15,
              );
            }
          }
        }
      }
      // The last station: the thread turns in and ends on its square.
      const z = stations[stations.length - 1];
      for (let x = z.g; x <= z.x; x += SAMPLE) push(x, z.y);
      push(z.x, z.y);

      cum = [0];
      maxY = [pts[0][1]];
      for (let i = 1; i < pts.length; i++) {
        cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        maxY.push(Math.max(maxY[i - 1], pts[i][1]));
      }
      total = cum[cum.length - 1];
      // Where along the thread each station is passed.
      for (const s of stations) s.len = cum[indexAtY(s.y)];
      stations[0].len = 0;
      stations[stations.length - 1].len = total;

      const d = "M" + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L");
      for (const p of [solid, cyan, map]) p.setAttribute("d", d);
      for (const p of [solid, cyan]) p.style.strokeDasharray = `${total} ${total + 10}`;

      // Spurs: a short branch from the margin to each middle station.
      spurs.innerHTML = stations
        .slice(1, -1)
        .map((s) => {
          const x1 = s.x - 7;
          const len = Math.max(0, x1 - (pts[indexAtY(s.y)]?.[0] ?? s.g));
          const x0 = x1 - len;
          const onDark = dark.some((k) => s.y >= k.y0 && s.y <= k.y1);
          return `<path d="M${x0.toFixed(1)},${s.y.toFixed(1)}H${x1.toFixed(1)}" stroke="${onDark ? "#8fe3f3" : "var(--mk-indigo)"}" stroke-width="2" fill="none" stroke-linecap="round" style="stroke-dasharray:${len + 1};stroke-dashoffset:${len + 1}"/><circle cx="${x0.toFixed(1)}" cy="${s.y.toFixed(1)}" r="3.2" fill="${onDark ? "#8fe3f3" : "var(--mk-indigo)"}" opacity="0"/>`;
        })
        .join("");

      litState = [];
      measureTarget();
      if (reduce) drawn = total;
      paint();
    };

    const indexAtY = (y: number) => {
      let lo = 0;
      let hi = maxY.length - 1;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (maxY[m] >= y) hi = m;
        else lo = m + 1;
      }
      return lo;
    };
    const pointAt = (len: number): Pt => {
      let lo = 0;
      let hi = cum.length - 1;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (cum[m] >= len) hi = m;
        else lo = m + 1;
      }
      if (lo === 0) return pts[0];
      const a = pts[lo - 1];
      const b = pts[lo];
      const f = (len - cum[lo - 1]) / (cum[lo] - cum[lo - 1] || 1);
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    };

    // Scroll handlers read only scrollY: no layout reads, so a scroll event
    // never forces the browser to lay the page out mid-gesture.
    const measureTarget = () => {
      if (!pts.length) return;
      const y = window.scrollY - rootTop + window.innerHeight * 0.62;
      target = y >= maxY[maxY.length - 1] ? total : cum[indexAtY(y)];
      // Near the bottom of the page, finish the thread.
      if (window.innerHeight + window.scrollY >= docHeight - 4) target = total;
    };

    const paint = () => {
      if (!pts.length) return;
      for (const p of [solid, cyan]) p.style.strokeDashoffset = String(total - drawn);
      const spurEls = spurs.children;
      let litN = -1;
      stations.forEach((s, i) => {
        const lit = drawn >= s.len - 1;
        if (lit) litN = i;
        // Touch the DOM only when a station changes state.
        if (litState[i] === lit) return;
        litState[i] = lit;
        if (lit) s.el.setAttribute("data-lit", "");
        else s.el.removeAttribute("data-lit");
        if (i > 0 && i < stations.length - 1) {
          const path = spurEls[(i - 1) * 2] as SVGPathElement | undefined;
          const dot = spurEls[(i - 1) * 2 + 1] as SVGCircleElement | undefined;
          if (path) path.style.strokeDashoffset = lit ? "0" : path.style.strokeDasharray;
          if (dot) dot.setAttribute("opacity", lit ? "1" : "0");
        }
      });
      // Tell the page (the soundtrack listens) when a new section is reached.
      if (litN > maxLit) {
        if (ready) for (let i = maxLit + 1; i <= litN; i++) window.dispatchEvent(new CustomEvent("mk:station", { detail: { i } }));
        maxLit = litN;
      }
      if (reduce) {
        tip.style.display = "none";
        return;
      }
      if (ready && !burst && drawn >= total - 1) {
        burst = true;
        const z = stations[stations.length - 1];
        const cols = ["var(--mk-indigo)", "#8fe3f3", "#f4fbfd", "var(--mk-indigo-bright)"];
        burstG.innerHTML = Array.from({ length: 22 }, (_, k) => {
          const a = (k / 22) * Math.PI * 2 + Math.random() * 0.3;
          const d = 30 + Math.random() * 60;
          const sz = 3 + Math.round(Math.random() * 3);
          return `<rect x="${z.x - sz / 2}" y="${z.y - sz / 2}" width="${sz}" height="${sz}" fill="${cols[k % 4]}" class="mk-spark" style="--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d).toFixed(1)}px;--r:${Math.round(Math.random() * 180)}deg"/>`;
        }).join("");
        window.dispatchEvent(new CustomEvent("mk:end"));
        window.setTimeout(() => (burstG.innerHTML = ""), 1600);
      }
      const [x, y] = pointAt(drawn);
      tip.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      const onDark = dark.some((k) => y >= k.y0 && y <= k.y1);
      const dk = onDark ? "1" : "0";
      if (dk !== tipDark) tip.setAttribute("data-dark", (tipDark = dk));
      const sh = drawn > 2 && drawn < total - 1 ? "1" : "0";
      if (sh !== tipShown) tip.style.opacity = tipShown = sh;
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      // Critically damped glide toward the scroll position.
      const k = 1 - Math.exp(-dt * 5.5);
      drawn += (target - drawn) * k;
      if (Math.abs(target - drawn) < 0.5) drawn = target;
      paint();
      if (drawn !== target) raf = requestAnimationFrame(step);
      else {
        raf = 0;
        last = 0;
      }
    };
    const kick = () => {
      if (reduce) return;
      measureTarget();
      if (!raf && drawn !== target) raf = requestAnimationFrame(step);
    };

    // Re-measure the page after it settles, not on every small resize
    // (the hero's story changes heights while it plays).
    let pending = 0;
    const relayout = () => {
      window.clearTimeout(pending);
      pending = window.setTimeout(() => {
        layout();
        kick();
      }, 250);
    };
    const ro = new ResizeObserver(relayout);
    ro.observe(root);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", relayout);
    // Fonts change line heights; lay out again once they're in.
    document.fonts?.ready.then(relayout);
    layout();
    kick();
    // Stations already on screen at load don't count as "reached".
    const readyT = window.setTimeout(() => (ready = true), 1500);
    return () => {
      window.clearTimeout(readyT);
      ro.disconnect();
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", relayout);
      cancelAnimationFrame(raf);
      window.clearTimeout(pending);
    };
  }, []);

  return (
    <svg ref={svg} aria-hidden className="mk-thread pointer-events-none absolute left-0 top-0 z-[5]" width="0" height="0">
      <defs>
        <clipPath id="mk-thread-dark" />
      </defs>
      <path data-k="map" fill="none" stroke="var(--mk-ink-2)" strokeOpacity="0.28" strokeWidth="1.2" strokeDasharray="1 6" strokeLinecap="round" />
      <path data-k="solid" fill="none" stroke="var(--mk-indigo)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path data-k="cyan" fill="none" stroke="#8fe3f3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" clipPath="url(#mk-thread-dark)" />
      <g data-k="spurs" />
      <g data-k="burst" />
      <g data-k="tip" style={{ opacity: 0 }}>
        <circle className="mk-thread-halo" r="5" />
        <circle className="mk-thread-dot" r="4.5" />
      </g>
    </svg>
  );
}
