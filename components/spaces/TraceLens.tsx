"use client";

// Seeing and following a card's links without selecting it (a click on a
// card opens its page).
//
// - Rest on a card for a moment and its links light up across the space:
//   threads run from it to the cards it cites (indigo) and from the cards
//   that cite it (cyan); those cards are ringed and the rest fade back.
// - A small pill on the card's lower edge counts its links. Click it (or tap
//   it on a phone) for the list, and pick one to follow it: that's a step on
//   the trace, exactly like following a link from the trace dock.
// - Hovering a link in the list, or in the trace dock, picks out that one
//   card and its thread.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CornerDownRight, CornerUpLeft, Crosshair, Route } from "lucide-react";
import { tag } from "@/components/app/ui";
import { getPhaseById } from "@/lib/phases";
import { fetchLinkedCard, type LinkedCard } from "@/lib/feed";
import { DOCK_OPEN, Roles, refsOf, type useTrace } from "@/components/spaces/TraceDock";

type Linkable = Parameters<typeof refsOf>[0] & {
  roleTypes?: string[] | null;
  phase?: string | null;
  username?: string | null;
  space?: string | null;
};

export type Links = { to: Map<number, number[]>; from: Map<number, number[]> };

/** Who cites whom in a space: `to` a card's own links, `from` the cards citing it. */
export function linkMap(cards: Linkable[]): Links {
  const to = new Map<number, number[]>();
  const from = new Map<number, number[]>();
  const here = new Set(cards.map((c) => c.id));
  for (const c of cards) {
    const refs = refsOf(c);
    if (refs.length) to.set(c.id, refs);
    for (const r of refs) if (here.has(r)) from.set(r, [...(from.get(r) ?? []), c.id]);
  }
  return { to, from };
}

const OPEN = "collabrr:trace-lens:open";

/** The link count on a card's lower edge; click it for the card's links. */
export function TracePill({ id, to, from }: { id: number; to: number; from: number }) {
  if (!to && !from) return null;
  return (
    <button
      type="button"
      data-trace-pill={id}
      onClick={(e) => {
        e.stopPropagation();
        window.dispatchEvent(new CustomEvent(OPEN, { detail: { id, el: e.currentTarget } }));
      }}
      title="See and follow this card's links"
      aria-label={`Links: ${to} out, ${from} in`}
      className="mk-hard-sm absolute -bottom-[11px] right-3 z-[2] flex h-[22px] items-center gap-1.5 rounded-full bg-white px-2 text-[11px] font-semibold tabular-nums text-[var(--mk-ink)] opacity-0 transition-[opacity,transform] duration-150 group-hover:opacity-100 focus-visible:opacity-100 data-[open=1]:opacity-100 hover:-translate-y-px [@media(hover:none)]:opacity-100"
    >
      <Route className="h-3 w-3 text-[var(--mk-indigo)]" aria-hidden />
      {to > 0 && (
        <span className="text-[var(--mk-indigo-deep)]">
          {to}
          <span aria-hidden>→</span>
        </span>
      )}
      {from > 0 && (
        <span className="text-[var(--mk-cyan-deep)]">
          <span aria-hidden>←</span>
          {from}
        </span>
      )}
    </button>
  );
}

type Pt = { x: number; y: number };
type Thread = { id: number; kind: "to" | "from"; d: string; s: Pt; e: Pt };

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const cardEl = (id: number) => document.querySelector<HTMLElement>(`[data-trace-id="${id}"]`);

/** A curve from rect a to rect b, leaving and arriving square to their edges. */
function curve(a: DOMRect, b: DOMRect): { d: string; s: Pt; e: Pt } {
  const ac = { x: a.left + a.width / 2, y: a.top + a.height / 2 };
  const bc = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  let s: Pt, e: Pt, n1: Pt, n2: Pt;
  const gapX = Math.max(b.left - a.right, a.left - b.right);
  // A column or more apart: arc over (or under) the cards between, not through them.
  if (gapX > 60) {
    const up = Math.min(a.top, b.top) > 150 || Math.max(a.bottom, b.bottom) > window.innerHeight - 150;
    const edge = (r: DOMRect) => (up ? r.top : r.bottom);
    const toward = bc.x > ac.x ? 1 : -1;
    s = { x: clamp(ac.x + toward * a.width * 0.25, a.left + 18, a.right - 18), y: edge(a) + (up ? -5 : 5) };
    e = { x: clamp(bc.x - toward * b.width * 0.25, b.left + 18, b.right - 18), y: edge(b) + (up ? -7 : 7) };
    const lift = clamp(Math.abs(e.x - s.x) / 5, 40, 110) * (up ? -1 : 1);
    const peak = up ? Math.min(s.y, e.y) : Math.max(s.y, e.y);
    return { d: `M${s.x},${s.y} C${s.x},${peak + lift} ${e.x},${peak + lift} ${e.x},${e.y}`, s, e };
  }
  const sideBySide = b.left >= a.right - 4 || b.right <= a.left + 4;
  const near = b.top - a.bottom < 48 && a.top - b.bottom < 48;
  if (sideBySide) {
    const right = bc.x > ac.x;
    s = { x: right ? a.right : a.left, y: clamp(bc.y, a.top + 18, a.bottom - 18) };
    e = { x: right ? b.left : b.right, y: clamp(ac.y, b.top + 18, b.bottom - 18) };
    // Rows that overlap: run level across, through the middle of the overlap.
    const top = Math.max(a.top, b.top) + 18;
    const bottom = Math.min(a.bottom, b.bottom) - 18;
    if (top <= bottom) s.y = e.y = (top + bottom) / 2;
    n1 = { x: right ? 1 : -1, y: 0 };
    n2 = { x: right ? -1 : 1, y: 0 };
  } else if (near) {
    // Stacked neighbours in one column: straight down the gap.
    const down = bc.y > ac.y;
    s = { x: ac.x, y: down ? a.bottom : a.top };
    e = { x: bc.x, y: down ? b.top : b.bottom };
    n1 = { x: 0, y: down ? 1 : -1 };
    n2 = { x: 0, y: down ? -1 : 1 };
  } else {
    // Same column with cards between: bow out through the gutter beside them.
    const side = a.right + 160 < window.innerWidth ? 1 : -1;
    const edge = (r: DOMRect) => (side > 0 ? r.right : r.left);
    s = { x: edge(a), y: clamp(bc.y, a.top + 18, a.bottom - 18) };
    e = { x: edge(b), y: clamp(ac.y, b.top + 18, b.bottom - 18) };
    n1 = { x: side, y: 0 };
    n2 = { x: side, y: 0 };
  }
  // Stop short of the ring around the card.
  e = { x: e.x + n2.x * 7, y: e.y + n2.y * 7 };
  s = { x: s.x + n1.x * 5, y: s.y + n1.y * 5 };
  const dist = Math.hypot(e.x - s.x, e.y - s.y);
  const k = sideBySide || near ? clamp(dist / 2.6, 4, 140) : clamp(dist / 4, 48, 120);
  const c1 = { x: s.x + n1.x * k, y: s.y + n1.y * k };
  const c2 = { x: e.x + n2.x * k, y: e.y + n2.y * k };
  return { d: `M${s.x},${s.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${e.x},${e.y}`, s, e };
}

export default function TraceLens({
  cards,
  links,
  trace,
  onGo,
}: {
  cards: Linkable[];
  links: Links;
  trace: ReturnType<typeof useTrace>;
  onGo: (id: number) => void;
}) {
  // The card whose links are lit, the one link picked out, and the open list.
  const [focus, setFocus] = useState<number | null>(null);
  const [hot, setHot] = useState<number | null>(null);
  const [menu, setMenu] = useState<{ id: number; el: HTMLElement } | null>(null);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [menuPos, setMenuPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const [outside, setOutside] = useState<Map<number, LinkedCard | null>>(() => new Map());
  const local = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const lit = menu?.id ?? focus;

  const menuRef = useRef(menu);
  menuRef.current = menu;
  const linksRef = useRef(links);
  linksRef.current = links;

  // Resting on a card (with a mouse) lights its links; moving off clears them.
  useEffect(() => {
    let dwell: ReturnType<typeof setTimeout> | undefined;
    let leave: ReturnType<typeof setTimeout> | undefined;
    let over: number | null = null;
    const has = (id: number) => linksRef.current.to.has(id) || linksRef.current.from.has(id);
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const t = e.target as Element | null;
      if (!t?.closest) return;
      // A link in the list or the dock: light its card's thread.
      const hotEl = t.closest<HTMLElement>("[data-trace-hot]");
      setHot(hotEl ? Number(hotEl.dataset.traceHot) : null);
      if (hotEl?.dataset.traceFrom) {
        clearTimeout(leave);
        clearTimeout(dwell);
        over = Number(hotEl.dataset.traceFrom);
        setFocus(over);
        return;
      }
      if (t.closest("[data-trace-lens]")) {
        clearTimeout(leave);
        return;
      }
      const card = t.closest<HTMLElement>("[data-trace-id]");
      const id = card ? Number(card.dataset.traceId) : null;
      if (id === over) {
        clearTimeout(leave);
        return;
      }
      over = id;
      clearTimeout(dwell);
      clearTimeout(leave);
      if (id != null && has(id)) {
        // Already lit (moving between cards): switch at once; otherwise wait a beat.
        dwell = setTimeout(() => setFocus(id), 260);
      } else {
        leave = setTimeout(() => setFocus(null), 140);
      }
    };
    document.addEventListener("pointerover", onOver);
    return () => {
      document.removeEventListener("pointerover", onOver);
      clearTimeout(dwell);
      clearTimeout(leave);
    };
  }, []);

  // The pill asks for the list.
  useEffect(() => {
    const onOpen = (e: Event) => {
      const { id, el } = (e as CustomEvent<{ id: number; el: HTMLElement }>).detail;
      setMenu((m) => (m?.id === id ? null : { id, el }));
    };
    window.addEventListener(OPEN, onOpen);
    return () => window.removeEventListener(OPEN, onOpen);
  }, []);

  // The list closes on Esc or a click elsewhere.
  useEffect(() => {
    if (!menu) return;
    menu.el.dataset.open = "1";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t?.closest?.("[data-trace-lens]") && !t?.closest?.(`[data-trace-pill="${menu.id}"]`)) setMenu(null);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      delete menu.el.dataset.open;
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [menu]);

  // Ring the linked cards and fade the rest.
  useEffect(() => {
    if (lit == null) return;
    const to = new Set(links.to.get(lit) ?? []);
    const from = new Set(links.from.get(lit) ?? []);
    if (!to.size && !from.size) return;
    const els = document.querySelectorAll<HTMLElement>("[data-trace-id]");
    els.forEach((el) => {
      const id = Number(el.dataset.traceId);
      el.dataset.trace = id === lit ? "focus" : to.has(id) && from.has(id) ? "both" : to.has(id) ? "to" : from.has(id) ? "from" : "dim";
    });
    return () => els.forEach((el) => delete el.dataset.trace);
  }, [lit, links]);

  useEffect(() => {
    if (hot == null) return;
    const el = cardEl(hot);
    if (!el) return;
    el.dataset.traceHot = "1";
    return () => {
      delete el.dataset.traceHot;
    };
  }, [hot]);

  // Where the threads run (and the list sits), kept in step with scrolling.
  const measure = useCallback(() => {
    const m = menuRef.current;
    if (m) {
      const r = m.el.getBoundingClientRect();
      const w = Math.min(336, window.innerWidth - 24);
      const left = clamp(r.right - w, 12, window.innerWidth - w - 12);
      setMenuPos(window.innerHeight - r.bottom > 320 || r.top < 320 ? { left, top: r.bottom + 8 } : { left, bottom: window.innerHeight - r.top + 8 });
    }
    const id = m?.id ?? focus;
    const a = id != null ? cardEl(id)?.getBoundingClientRect() : null;
    if (id == null || !a) return setThreads([]);
    const out: Thread[] = [];
    const add = (other: number, kind: Thread["kind"]) => {
      const b = cardEl(other)?.getBoundingClientRect();
      if (!b) return;
      out.push({ id: other, kind, ...(kind === "to" ? curve(a, b) : curve(b, a)) });
    };
    for (const t of links.to.get(id) ?? []) add(t, "to");
    for (const f of links.from.get(id) ?? []) if (!(links.to.get(id) ?? []).includes(f)) add(f, "from");
    setThreads(out);
  }, [focus, links]);

  useLayoutEffect(() => {
    measure();
    if (lit == null) return;
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    window.addEventListener("scroll", on, true);
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on, true);
      window.removeEventListener("resize", on);
    };
  }, [lit, menu, measure]);

  // Cards linked from other spaces aren't on the page: look them up for the list.
  useEffect(() => {
    if (!menu) return;
    const missing = (links.to.get(menu.id) ?? []).filter((id) => !local.has(id) && !outside.has(id)).slice(0, 12);
    if (!missing.length) return;
    let live = true;
    Promise.all(missing.map((id) => fetchLinkedCard(id).then((c) => [id, c] as const))).then((got) => {
      if (live) setOutside((m) => new Map([...m, ...got]));
    });
    return () => {
      live = false;
    };
  }, [menu, links, local, outside]);

  const byId = (id: number): Linkable | null | undefined => local.get(id) ?? outside.get(id);
  const titleOf = (id: number) => byId(id)?.title?.trim() || `Card No. ${id}`;

  const follow = (from: number, to: number) => {
    trace.visit({ id: from, title: byId(from)?.title ?? null }, { id: to, title: byId(to)?.title ?? null });
    setMenu(null);
    setFocus(null);
    onGo(to);
  };
  const traceFrom = (id: number) => {
    trace.visit(null, { id, title: byId(id)?.title ?? null });
    setMenu(null);
    onGo(id);
    window.dispatchEvent(new Event(DOCK_OPEN));
  };

  const row = (from: number, id: number, kind: "to" | "from") => {
    const c = byId(id);
    return (
      <button
        key={`${kind}-${id}`}
        type="button"
        data-trace-hot={id}
        onClick={() => follow(from, id)}
        className="flex w-full items-start gap-1.5 rounded-[4px] border border-[var(--mk-rule)] px-2 py-1 text-left text-[12.5px] transition-colors hover:border-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]"
      >
        {kind === "to" ? (
          <CornerDownRight className="mt-[2px] h-3.5 w-3.5 shrink-0 text-[var(--mk-indigo)]" aria-hidden />
        ) : (
          <CornerUpLeft className="mt-[2px] h-3.5 w-3.5 shrink-0 text-[var(--mk-cyan-deep)]" aria-hidden />
        )}
        <span className="min-w-0 flex-1">
          <span className="line-clamp-1 font-medium text-[var(--mk-ink)]">{titleOf(id)}</span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] text-[var(--mk-ink-2)]">
            <Roles c={c} small />
            <span className="min-w-0 truncate">
              No. {id}
              {c?.space ? ` · in ${c.space}` : !c ? (outside.get(id) === null ? " · not available to you" : " · in another space") : ""}
              {c?.phase && getPhaseById(c.phase) ? ` · ${getPhaseById(c.phase)!.name}` : ""}
            </span>
          </span>
        </span>
      </button>
    );
  };

  const box = typeof document !== "undefined" ? document.body : null;
  if (!box) return null;
  const mid = menu?.id;
  const to = mid != null ? links.to.get(mid) ?? [] : [];
  const from = mid != null ? links.from.get(mid) ?? [] : [];

  return createPortal(
    <>
      {threads.length > 0 && (
        <svg className="mk-trace-threads pointer-events-none fixed inset-0 z-20 h-full w-full" aria-hidden key={lit ?? "none"}>
          <defs>
            {(["to", "from"] as const).map((k) => (
              <marker key={k} id={`trace-arrow-${k}`} viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
                <path d="M0,0.5 L7,4 L0,7.5 Z" fill={k === "to" ? "var(--mk-indigo)" : "var(--mk-cyan)"} />
              </marker>
            ))}
          </defs>
          {threads.map((t) => {
            const color = t.kind === "to" ? "var(--mk-indigo)" : "var(--mk-cyan)";
            const isHot = hot === t.id;
            return (
              <g key={`${t.kind}-${t.id}`} opacity={hot != null && !isHot ? 0.35 : 1}>
                <path d={t.d} fill="none" stroke="white" strokeWidth={isHot ? 6 : 4.5} strokeLinecap="round" />
                <path
                  d={t.d}
                  pathLength={1}
                  className="mk-trace-line"
                  fill="none"
                  stroke={color}
                  strokeWidth={isHot ? 2.75 : 1.75}
                  strokeLinecap="round"
                  markerEnd={`url(#trace-arrow-${t.kind})`}
                />
                <circle cx={t.s.x} cy={t.s.y} r={3} fill={color} className="mk-trace-dot" />
              </g>
            );
          })}
        </svg>
      )}

      {menu && menuPos && (
        <div
          data-trace-lens
          role="dialog"
          aria-label={`Links of card No. ${menu.id}`}
          className="mk-hard fixed z-40 w-[min(21rem,calc(100vw-1.5rem))] overflow-hidden rounded-[6px] bg-white"
          style={menuPos}
        >
          <div className="flex items-start gap-2 border-b border-[var(--mk-ink)] px-2.5 py-2">
            <Route className="mt-[2px] h-4 w-4 shrink-0 text-[var(--mk-indigo)]" aria-hidden />
            <p className="min-w-0 flex-1 text-[12.5px] text-[var(--mk-ink-2)]">
              <span className="font-semibold text-[var(--mk-ink)]">No. {menu.id}</span>
              <span className="line-clamp-1">{titleOf(menu.id)}</span>
            </p>
            <button
              type="button"
              onClick={() => traceFrom(menu.id)}
              className="flex shrink-0 items-center gap-1 rounded-[4px] border border-[var(--mk-rule)] px-1.5 py-[3px] text-[11.5px] font-medium text-[var(--mk-ink)] hover:border-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]"
              title="Select this card and open the trace"
            >
              <Crosshair className="h-3 w-3" aria-hidden /> Trace from here
            </button>
          </div>
          <div className="max-h-[min(18rem,50vh)] space-y-3 overflow-y-auto overscroll-contain p-2.5">
            {to.length > 0 && (
              <div>
                <p className={tag}>Links to · {to.length}</p>
                <div className="mt-1.5 space-y-1">{to.map((id) => row(menu.id, id, "to"))}</div>
              </div>
            )}
            {from.length > 0 && (
              <div>
                <p className={tag}>Cited by · {from.length}</p>
                <div className="mt-1.5 space-y-1">{from.map((id) => row(menu.id, id, "from"))}</div>
              </div>
            )}
          </div>
          <p className="border-t border-[var(--mk-rule)] bg-[var(--mk-paper)] px-2.5 py-1 text-[11px] text-[var(--mk-ink-2)]">
            Pick a link to follow it · <kbd className="font-sans">[</kbd> <kbd className="font-sans">]</kbd> step back and forward
          </p>
        </div>
      )}
    </>,
    box,
  );
}
