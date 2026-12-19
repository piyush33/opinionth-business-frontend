"use client";

// Seeing and following a card's links without selecting it (a click on a
// card opens its page).
//
// - A small pill at the card's top right corner (on hover) counts its links.
//   Click it (or tap it on a phone) for the list, and pick one to follow it:
//   that's a step on the trace, exactly like following a link from the dock.
// - Hovering a link in the list, or in the trace dock, rings that card.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDownLeft, ArrowUpRight, Crosshair, Route } from "lucide-react";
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
      title={[to ? `Links to ${to} card${to === 1 ? "" : "s"}` : "", from ? `cited by ${from} card${from === 1 ? "" : "s"}` : ""].filter(Boolean).join(", ") + ". Click to see and follow them."}
      aria-label={`${to} link${to === 1 ? "" : "s"} out, ${from} in`}
      className="mk-trace-pill mk-hard-sm absolute -top-[11px] right-3 z-[6] flex h-[22px] items-center rounded-full bg-white px-2 text-[11px] font-semibold tabular-nums text-[var(--mk-ink)]"
    >
      {to > 0 && (
        <span className="flex items-center gap-0.5 text-[var(--mk-indigo-deep)]">
          <ArrowUpRight className="mk-trace-pill-icon h-3 w-3" strokeWidth={2.5} aria-hidden />
          {to} out
        </span>
      )}
      {to > 0 && from > 0 && <span className="mx-1.5 h-3 w-px bg-[var(--mk-rule)]" aria-hidden />}
      {from > 0 && (
        <span className="flex items-center gap-0.5 text-[var(--mk-cyan-deep)]">
          <ArrowDownLeft className={`${to > 0 ? "" : "mk-trace-pill-icon "}h-3 w-3`} strokeWidth={2.5} aria-hidden />
          {from} in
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
  // The link picked out (hovered in the list or the dock), and the open list.
  const [hot, setHot] = useState<number | null>(null);
  const [menu, setMenu] = useState<{ id: number; el: HTMLElement } | null>(null);
  const [menuPos, setMenuPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const [outside, setOutside] = useState<Map<number, LinkedCard | null>>(() => new Map());
  const local = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);

  const menuRef = useRef(menu);
  menuRef.current = menu;

  // Hovering a link in the list or the dock rings its card.
  useEffect(() => {
    const onOver = (e: PointerEvent) => {
      const t = e.target as Element | null;
      const hotEl = t?.closest?.<HTMLElement>("[data-trace-hot]");
      setHot(hotEl ? Number(hotEl.dataset.traceHot) : null);
    };
    document.addEventListener("pointerover", onOver);
    return () => document.removeEventListener("pointerover", onOver);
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
    const w = Math.min(384, window.innerWidth - 24);
    const left = clamp(r.right - w, 12, window.innerWidth - w - 12);
    setMenuPos(window.innerHeight - r.bottom > 420 || r.top < window.innerHeight - r.bottom ? { left, top: r.bottom + 8 } : { left, bottom: window.innerHeight - r.top + 8 });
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
  /** What the card says: its description, else the start of its text, as plain words. */
  const descOf = (id: number) => {
    const c = byId(id);
    const raw = c?.description?.trim() || c?.text?.trim() || "";
    return raw
      .replace(/<[^>]+>/g, " ")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[#*_`>~]+/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 600);
  };

  const follow = (from: number, to: number) => {
    trace.visit({ id: from, title: byId(from)?.title ?? null }, { id: to, title: byId(to)?.title ?? null });
    setMenu(null);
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
          <ArrowUpRight className="mt-[2px] h-3.5 w-3.5 shrink-0 text-[var(--mk-indigo)]" aria-hidden />
        ) : (
          <ArrowDownLeft className="mt-[2px] h-3.5 w-3.5 shrink-0 text-[var(--mk-cyan-deep)]" aria-hidden />
        )}
        <span className="min-w-0 flex-1">
          <span className="block font-medium leading-snug text-[var(--mk-ink)]">{titleOf(id)}</span>
          {descOf(id) && <span className="mt-0.5 line-clamp-3 text-[11.5px] leading-snug text-[var(--mk-ink-2)]">{descOf(id)}</span>}
          <span className="mt-1 flex min-w-0 items-center gap-1 text-[11px] text-[var(--mk-ink-2)]">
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
          className="mk-hard fixed z-40 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-[6px] bg-white"
          style={menuPos}
        >
          <div className="border-b border-[var(--mk-ink)] px-2.5 py-2">
            <div className="flex items-center gap-2">
              <Route className="h-4 w-4 shrink-0 text-[var(--mk-indigo)]" aria-hidden />
              <span className="mr-auto text-[12px] font-semibold text-[var(--mk-ink)]">No. {menu.id}</span>
              <button
                type="button"
                onClick={() => traceFrom(menu.id)}
                className="flex shrink-0 items-center gap-1 rounded-[4px] border border-[var(--mk-rule)] px-1.5 py-[3px] text-[11.5px] font-medium text-[var(--mk-ink)] hover:border-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]"
                title="Select this card and open the trace"
              >
                <Crosshair className="h-3 w-3" aria-hidden /> Trace from here
              </button>
            </div>
            <p className="mt-1.5 text-[13px] font-semibold leading-snug text-[var(--mk-ink)]">{titleOf(menu.id)}</p>
            {descOf(menu.id) && <p className="mt-0.5 line-clamp-4 text-[12px] leading-snug text-[var(--mk-ink-2)]">{descOf(menu.id)}</p>}
          </div>
          <div className="max-h-[min(28rem,55vh)] space-y-3 overflow-y-auto overscroll-contain p-2.5">
            {to.length > 0 && (
              <div>
                <p className={tag}>Links to · {to.length} out</p>
                <div className="mt-1.5 space-y-1">{to.map((id) => row(menu.id, id, "to"))}</div>
              </div>
            )}
            {from.length > 0 && (
              <div>
                <p className={tag}>Cited by · {from.length} in</p>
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
