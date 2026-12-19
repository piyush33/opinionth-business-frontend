"use client";

// Seeing and following a card's links without selecting it (a click on a
// card opens its page).
//
// - Rest on a card for a moment and its links light up across the space:
//   the cards it cites are ringed indigo, the cards citing it cyan, and the
//   rest fade back.
// - A small pill at the card's top right corner (on hover) counts its links.
//   Click it (or tap it on a phone) for the list, and pick one to follow it:
//   that's a step on the trace, exactly like following a link from the dock.
// - Hovering a link in the list, or in the trace dock, picks out that card.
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

/** The link count at a card's top right corner; click it for the card's links. */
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
      className="mk-hard-sm absolute -top-[11px] right-3 z-[2] flex h-[22px] items-center gap-1.5 rounded-full bg-white px-2 text-[11px] font-semibold tabular-nums text-[var(--mk-ink)] opacity-0 transition-[opacity,transform] duration-150 group-hover:opacity-100 focus-visible:opacity-100 data-[open=1]:opacity-100 hover:-translate-y-px [@media(hover:none)]:opacity-100"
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

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const cardEl = (id: number) => document.querySelector<HTMLElement>(`[data-trace-id="${id}"]`);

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
      // A link in the list or the dock: pick out its card.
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

  // Where the list sits, kept beside its pill while scrolling.
  const place = useCallback(() => {
    const m = menuRef.current;
    if (!m) return;
    const r = m.el.getBoundingClientRect();
    const w = Math.min(336, window.innerWidth - 24);
    const left = clamp(r.right - w, 12, window.innerWidth - w - 12);
    setMenuPos(window.innerHeight - r.bottom > 320 || r.top < 320 ? { left, top: r.bottom + 8 } : { left, bottom: window.innerHeight - r.top + 8 });
  }, []);

  useLayoutEffect(() => {
    if (!menu) return;
    place();
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(place);
    };
    window.addEventListener("scroll", on, true);
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on, true);
      window.removeEventListener("resize", on);
    };
  }, [menu, place]);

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
