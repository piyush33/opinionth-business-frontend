"use client";

// Following links between cards, both ways, with a memory of the way taken.
//
// - Forward: the cards a card cites with @id ("Links to").
// - Backward: the cards that cite it ("Cited by").
// - The trail: every hop is remembered, like a browser's history: Back and
//   Forward step along it, and any earlier step can be jumped to directly.
//   Going somewhere new from the middle drops the steps ahead, as a browser
//   does. A trail belongs to one space and one sign-in (kept for the tab):
//   entering another space, or signing in as someone else, starts afresh.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, CornerDownRight, CornerUpLeft, Route } from "lucide-react";
import { tag } from "@/components/app/ui";
import { getPhaseById, getRoleTypeById } from "@/lib/phases";
import { fetchLinkedCard, type LinkedCard } from "@/lib/feed";
import { sessionKey } from "@/lib/session";

export type TraceStep = { id: number; title: string | null };
type Trail = { steps: TraceStep[]; at: number };

/** Ask the dock to expand (the trace lens does, from "Trace from here"). */
export const DOCK_OPEN = "collabrr:trace-dock:open";

const PREFIX = "collabrr:trace:";
const MAX_STEPS = 40;

// "@412" in a card's words, the same rule as the app (lib/blocks.ts): not
// inside a word or a URL path.
const REF = /(^|[^\w/])@(\d{1,9})\b/g;

type Linkable = {
  id: number;
  title?: string | null;
  description?: string | null;
  text?: string | null;
  blocks?: unknown;
  roleTypes?: string[] | null;
  phase?: string | null;
  username?: string | null;
  /** Set for a card from another space: that space's name. */
  space?: string | null;
};

/** A card's role types by name (Question, Experiment…), as the card shows them. */
export const rolesOf = (c?: Linkable | null) =>
  (c?.roleTypes ?? []).map((id) => getRoleTypeById(id)?.name ?? id).filter(Boolean) as string[];

/** Role chips, cyan as on a card. */
export function Roles({ c, small = false }: { c?: Linkable | null; small?: boolean }) {
  const roles = rolesOf(c);
  if (!roles.length) return null;
  return (
    <>
      {roles.map((r) => (
        <span
          key={r}
          className={`shrink-0 rounded-[3px] border border-[var(--mk-cyan)] bg-[var(--mk-cyan-soft)] font-semibold text-[var(--mk-cyan-deep)] ${small ? "px-1 text-[10px]" : "px-1.5 py-[1px] text-[10.5px]"}`}
        >
          {r}
        </span>
      ))}
    </>
  );
}

/** The card ids a card cites, in order, without itself or repeats. */
export function refsOf(c: Linkable): number[] {
  const words = [c.title, c.description, c.text, c.blocks ? JSON.stringify(c.blocks) : ""].filter(Boolean).join(" \n ");
  const out: number[] = [];
  for (const m of words.matchAll(REF)) {
    const id = Number(m[2]);
    if (id !== c.id && !out.includes(id)) out.push(id);
  }
  return out;
}

const read = (key: string | null): Trail => {
  if (!key) return { steps: [], at: -1 };
  try {
    const t = JSON.parse(sessionStorage.getItem(key) || "null") as Trail | null;
    if (t && Array.isArray(t.steps) && Number.isInteger(t.at)) return t;
  } catch {
    /* none yet */
  }
  return { steps: [], at: -1 };
};
/** Only the current space's trail is kept: drop any other (other spaces, sign-ins). */
const dropOthers = (key: string) => {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k?.startsWith(PREFIX) && k !== key) sessionStorage.removeItem(k);
    }
  } catch {
    /* nothing kept */
  }
};
const write = (key: string | null, t: Trail) => {
  if (!key) return;
  try {
    sessionStorage.setItem(key, JSON.stringify(t));
  } catch {
    /* private mode: the trail just lasts for this page */
  }
};

/**
 * The trail for this space and sign-in, and moving along it. `space` is the
 * space's id (null until it's known: nothing is kept until then).
 */
export function useTrace(space: number | null) {
  const key = space ? `${PREFIX}${sessionKey()}|${space}` : null;
  const [trail, setTrail] = useState<Trail>({ steps: [], at: -1 });
  useEffect(() => {
    // Entering a space (or signing in as someone else) leaves other trails behind.
    if (key) dropOthers(key);
    setTrail(read(key));
  }, [key]);
  const save = useCallback(
    (t: Trail) => {
      setTrail(t);
      write(key, t);
    },
    [key],
  );

  /** Follow a link from `from` (where you are) to `to`: a new step. */
  const visit = useCallback(
    (from: TraceStep | null, to: TraceStep) => {
      const t = read(key);
      // Keep the steps up to where you are now; anything ahead is dropped.
      let steps = t.steps.slice(0, t.at + 1);
      if (from && steps[steps.length - 1]?.id !== from.id) steps.push(from);
      if (steps[steps.length - 1]?.id !== to.id) steps.push(to);
      steps = steps.slice(-MAX_STEPS);
      save({ steps, at: steps.length - 1 });
    },
    [key, save],
  );

  /** Move to step `i` of the trail (Back, Forward or a jump); returns that step. */
  const moveTo = useCallback(
    (i: number): TraceStep | null => {
      const t = read(key);
      if (i < 0 || i >= t.steps.length) return null;
      save({ ...t, at: i });
      return t.steps[i];
    },
    [key, save],
  );

  /** Fill in a step's title once the card is known (e.g. it was in another space). */
  const name = useCallback(
    (id: number, title: string | null) => {
      const t = read(key);
      if (!title || !t.steps.some((s) => s.id === id && !s.title)) return;
      save({ ...t, steps: t.steps.map((s) => (s.id === id && !s.title ? { ...s, title } : s)) });
    },
    [key, save],
  );

  return { steps: trail.steps, at: trail.at, visit, moveTo, name };
}

const label = (s: TraceStep) => s.title?.trim() || `Card No. ${s.id}`;

export default function TraceDock({
  current,
  cards,
  trace,
  onGo,
}: {
  /** The selected card. */
  current: (Linkable & { title?: string | null }) | null;
  /** The cards in this space, to find links and what cites the current card. */
  cards: Linkable[];
  trace: ReturnType<typeof useTrace>;
  /** Show a card: select it here, or open its space when it's elsewhere. */
  onGo: (id: number) => void;
}) {
  // Starts collapsed: just the bar, with Back and Forward.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(DOCK_OPEN, onOpen);
    return () => window.removeEventListener(DOCK_OPEN, onOpen);
  }, []);
  // Cards linked from other spaces aren't on this page: look them up (only
  // what you can see; null when it's gone or out of reach).
  const [outside, setOutside] = useState<Map<number, LinkedCard | null>>(() => new Map());
  const local = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const byId = useMemo(() => {
    const m = new Map<number, Linkable>(local);
    for (const [k, v] of outside) if (v && !m.has(k)) m.set(k, v);
    return m;
  }, [local, outside]);
  const linksTo = useMemo(() => (current ? refsOf(current) : []), [current]);
  const citedBy = useMemo(
    () => (current ? cards.filter((c) => c.id !== current.id && refsOf(c).includes(current.id)).map((c) => c.id) : []),
    [current, cards],
  );

  const missing = useMemo(
    () => [...linksTo, ...trace.steps.map((s) => s.id)].filter((id, i, a) => a.indexOf(id) === i && !local.has(id) && !outside.has(id)),
    [linksTo, trace.steps, local, outside],
  );
  useEffect(() => {
    if (!missing.length) return;
    let live = true;
    Promise.all(missing.slice(0, 12).map((id) => fetchLinkedCard(id).then((c) => [id, c] as const))).then((got) => {
      if (!live) return;
      setOutside((m) => {
        const next = new Map(m);
        for (const [id, c] of got) next.set(id, c);
        return next;
      });
      for (const [id, c] of got) if (c?.title) trace.name(id, c.title);
    });
    return () => {
      live = false;
    };
  }, [missing, trace]);

  // Name trail steps that were unknown when taken (cards from other spaces).
  useEffect(() => {
    if (current?.id) trace.name(current.id, current.title ?? null);
  }, [current?.id, current?.title, trace]);

  const { steps, at } = trace;
  const onTrail = at >= 0 && steps[at]?.id === current?.id;

  // [ and ] step back and forward along the trail (not while typing).
  const stepRef = useRef<(dir: -1 | 1) => void>(() => undefined);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.key !== "[" && e.key !== "]")) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      stepRef.current(e.key === "[" ? -1 : 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Keep the current step in view on a long trail.
  const strip = useRef<HTMLOListElement>(null);
  useEffect(() => {
    strip.current?.querySelector('[aria-current="step"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [at, open, steps.length]);
  stepRef.current = () => undefined;
  if (!current || (!linksTo.length && !citedBy.length && steps.length < 2)) return null;

  const follow = (id: number) => {
    const c = byId.get(id);
    trace.visit({ id: current.id, title: current.title ?? null }, { id, title: c?.title ?? null });
    onGo(id);
  };
  const move = (i: number) => {
    const s = trace.moveTo(i);
    if (s) onGo(s.id);
  };
  stepRef.current = (dir) => {
    if (onTrail) move(at + dir);
  };
  // How many cards a linked card leads on to (0: a dead end), not counting here.
  const onward = (id: number) => {
    const c = byId.get(id);
    if (!c) return 0;
    const out = new Set(refsOf(c));
    for (const o of cards) if (o.id !== id && refsOf(o).includes(id)) out.add(o.id);
    out.delete(current.id);
    return out.size;
  };
  const chip = (id: number, kind: "to" | "from") => {
    const c = byId.get(id);
    return (
      <button
        key={`${kind}-${id}`}
        // Hovering lights this link's thread across the space (TraceLens).
        data-trace-hot={id}
        data-trace-from={current.id}
        onClick={() => follow(id)}
        className="flex w-full items-start gap-1.5 rounded-[4px] border border-[var(--mk-rule)] px-2 py-1 text-left text-[12.5px] transition-colors hover:border-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]"
        title={kind === "to" ? "Follow this link" : "Go back along this citation"}
      >
        {kind === "to" ? (
          <CornerDownRight className="mt-[2px] h-3.5 w-3.5 shrink-0 text-[var(--mk-indigo)]" aria-hidden />
        ) : (
          <CornerUpLeft className="mt-[2px] h-3.5 w-3.5 shrink-0 text-[var(--mk-cyan-deep)]" aria-hidden />
        )}
        <span className="min-w-0 flex-1">
          <span className="line-clamp-1 font-medium text-[var(--mk-ink)]">{c?.title?.trim() || `Card No. ${id}`}</span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] text-[var(--mk-ink-2)]">
            <Roles c={c} small />
            <span className="min-w-0 truncate">
              No. {id}
              {c?.space ? ` · in ${c.space}` : !c ? (outside.get(id) === null ? " · not available to you" : " · in another space") : ""}
              {c?.phase && getPhaseById(c.phase) ? ` · ${getPhaseById(c.phase)!.name}` : ""}
              {c?.username ? ` · @${c.username}` : ""}
            </span>
          </span>
        </span>
        {c && onward(id) > 0 && (
          <span className="mt-[1px] shrink-0 rounded-[3px] bg-[var(--mk-paper)] px-1 text-[10.5px] tabular-nums text-[var(--mk-ink-2)]" title={`${onward(id)} more link${onward(id) === 1 ? "" : "s"} from there`}>
            {onward(id)}→
          </span>
        )}
      </button>
    );
  };

  return (
    // Bottom left, beside the AI chat button. On a phone, collapsed it's a
    // compact bar between that and "Add a card"; opened, it rises above them.
    <div
      className={`fixed z-30 ${
        open
          ? "bottom-[8.75rem] left-[var(--dock-x)] w-[calc(100vw-2rem)] sm:bottom-6 sm:left-[calc(var(--dock-x)+3.75rem)] sm:w-[22rem]"
          : "bottom-6 left-[calc(var(--dock-x)+3.75rem)] w-[min(12.5rem,calc(100vw-16rem))] sm:w-[15rem]"
      }`}
    >
      <div className="mk-hard overflow-hidden rounded-[6px] bg-white">
        {/* Click anywhere on the bar but its buttons to open or close it. */}
        <div
          onClick={() => setOpen((o) => !o)}
          className={`flex cursor-pointer select-none items-center gap-1 px-2 py-1.5 hover:bg-[var(--mk-paper)] ${open ? "border-b border-[var(--mk-ink)]" : ""}`}
          title={open ? "Collapse the trace" : "Expand the trace"}
        >
          <Route className="ml-1 h-4 w-4 text-[var(--mk-indigo)]" aria-hidden />
          <span className={`${tag} ml-1 mr-auto truncate`}>
            Trace<span className="hidden sm:inline">{steps.length > 1 ? ` · ${steps.length} steps` : ""}</span>
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              move(at - 1);
            }}
            disabled={!onTrail || at <= 0}
            className="grid h-7 w-7 place-items-center rounded-[3px] text-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)] disabled:opacity-30"
            aria-label="Back along the trace"
            title="Back  ["
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              move(at + 1);
            }}
            disabled={!onTrail || at >= steps.length - 1}
            className="grid h-7 w-7 place-items-center rounded-[3px] text-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)] disabled:opacity-30"
            aria-label="Forward along the trace"
            title="Forward  ]"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setOpen((o) => !o);
            }}
            className="grid h-7 w-7 place-items-center rounded-[3px] text-[var(--mk-ink-2)] hover:bg-[var(--mk-indigo-soft)]"
            aria-expanded={open}
            aria-label={open ? "Collapse the trace" : "Expand the trace"}
          >
            {open ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>

        {open && (
          <>
            {steps.length > 1 && (
              // The way taken: click any step to jump back (or ahead) to it.
              <ol
                ref={strip}
                // A mouse wheel scrolls the steps sideways.
                onWheel={(e) => {
                  const el = e.currentTarget;
                  if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) el.scrollLeft += e.deltaY;
                }}
                className="mk-noscrollbar flex items-center gap-1 overflow-x-auto overscroll-x-contain border-b border-[var(--mk-rule)] bg-[var(--mk-paper)] px-2 py-1.5" aria-label="Trail">
                {steps.map((s, i) => (
                  <li key={`${i}-${s.id}`} className="flex shrink-0 items-center gap-1">
                    {i > 0 && <span className="text-[11px] text-[var(--mk-ink-2)]" aria-hidden>→</span>}
                    <button
                      onClick={() => move(i)}
                      aria-current={onTrail && i === at ? "step" : undefined}
                      title={[label(s), ...rolesOf(byId.get(s.id))].join(" · ")}
                      className={`max-w-[9rem] truncate rounded-[3px] border px-1.5 py-[1px] text-[11.5px] tabular-nums ${
                        onTrail && i === at
                          ? "border-[var(--mk-indigo)] bg-[var(--mk-indigo)] font-semibold text-white"
                          : "border-[var(--mk-rule)] bg-white text-[var(--mk-ink)] hover:border-[var(--mk-ink)]"
                      }`}
                    >
                      No. {s.id}
                      {rolesOf(byId.get(s.id))[0] && <span> · {rolesOf(byId.get(s.id))[0]}</span>}
                      <span className="hidden sm:inline"> · {label(s)}</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
            <div className="max-h-[min(18rem,45vh)] space-y-3 overflow-y-auto overscroll-contain p-2.5">
              <p className="flex flex-wrap items-center gap-1 text-[12px] text-[var(--mk-ink-2)]">
                <span>
                  At <span className="font-semibold text-[var(--mk-ink)]">No. {current.id}</span>
                  {current.title ? ` · ${current.title}` : ""}
                </span>
                <Roles c={current} />
              </p>
              {linksTo.length > 0 && (
                <div>
                  <p className={tag}>Links to · {linksTo.length}</p>
                  <div className="mt-1.5 space-y-1">{linksTo.map((id) => chip(id, "to"))}</div>
                </div>
              )}
              {citedBy.length > 0 && (
                <div>
                  <p className={tag}>Cited by · {citedBy.length}</p>
                  <div className="mt-1.5 space-y-1">{citedBy.map((id) => chip(id, "from"))}</div>
                </div>
              )}
              {!linksTo.length && !citedBy.length && <p className="text-[12px] text-[var(--mk-ink-2)]">No links to or from this card.</p>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
