"use client";

// The command bar (Cmd/Ctrl+K): search everything as you type, ask the AI
// across every space you can see, add a card to the right space, or change
// one of your cards. The AI only drafts; adding or saving is the person's
// click. Conversations are saved and listed under History.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUp, Check, Clock, CornerDownLeft, Hash, Layers, PenLine, Plus, Search, Sparkles, SquarePen, Trash2, User, X } from "lucide-react";
import AiWorking, { type AiStage } from "@/components/ai/AiWorking";
import { mdToHtml } from "@/lib/blocks";
import { PHASES, getPhaseById } from "@/lib/phases";
import { searchQuick, type SearchResult } from "@/lib/feed";
import { addDraftedCard, commandApi, saveDraftedEdit, type AddDraft, type CmdMsg, type EditDraft, type ThreadSummary } from "@/lib/ai/command";

/** Open the command bar from anywhere, optionally with text in it. */
export const openCommandBar = (q?: string) => window.dispatchEvent(new CustomEvent("collabrr:command", { detail: { q } }));

const STAGES: AiStage[] = [
  { label: "Reading your question…", secs: 1 },
  { label: "Searching every space you can see…", secs: 2 },
  { label: "Reading the cards that match…", secs: 3 },
  { label: "Writing…", secs: 60 },
];

const STARTERS = [
  { icon: Sparkles, text: "What did we decide about " },
  { icon: Plus, text: "Add a card: " },
  { icon: PenLine, text: "Update my card about " },
];

// Card numbers and short lookups are searches; questions and requests are for the AI.
const looksLikeSearch = (q: string) => {
  const t = q.trim();
  if (/^(?:#|@|no\.?\s*|card\s*#?\s*)?\d{1,9}$/i.test(t)) return true;
  if (/\?$/.test(t) || /^(add|post|note|log|capture|update|edit|change|what|why|how|who|when|where|which|did|does|is|are|can|should|summari[sz]e|find|show|list)\b/i.test(t)) return false;
  return t.split(/\s+/).length <= 3;
};

const ago = (iso: string) => {
  const d = (Date.now() - new Date(iso).getTime()) / 60000;
  if (!Number.isFinite(d)) return "";
  if (d < 1) return "just now";
  if (d < 60) return `${Math.round(d)}m`;
  if (d < 1440) return `${Math.round(d / 60)}h`;
  if (d < 43200) return `${Math.round(d / 1440)}d`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

type Row =
  | { kind: "ai"; text: string }
  | { kind: "card"; id: number; title: string; sub: string }
  | { kind: "space"; layerId: number; openCardId: number; title: string; sub: string }
  | { kind: "person"; username: string; title: string; sub: string }
  | { kind: "all"; q: string }
  | { kind: "thread"; id: string; title: string; sub: string }
  | { kind: "starter"; text: string };

type Props = {
  /** The space the person is in, so "add a card here" works. */
  layerId?: number | null;
  spaceName?: string | null;
};

export default function CommandBar({ layerId = null, spaceName = null }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [found, setFound] = useState<SearchResult | null>(null);
  const [searching, setSearching] = useState(false);

  const [threadId, setThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<CmdMsg[] | null>(null); // null: home view
  const [pending, setPending] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [useHere, setUseHere] = useState(true);
  const [threads, setThreads] = useState<ThreadSummary[] | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const here = useHere && layerId ? layerId : null;

  // ---- open / close -------------------------------------------------------

  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = (e: Event) => {
      const text = (e as CustomEvent<{ q?: string }>).detail?.q;
      setOpen(true);
      setMessages(null);
      setThreadId(null);
      setShowHistory(false);
      if (typeof text === "string") setQ(text);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("collabrr:command", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("collabrr:command", onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setTimeout(() => (messages ? composerRef.current : inputRef.current)?.focus(), 0);
    commandApi
      .threads()
      .then(setThreads)
      .catch(() => setThreads([]));
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // ---- search while typing --------------------------------------------------

  useEffect(() => {
    const t = q.trim();
    if (!open || messages || !t) {
      setFound(null);
      return;
    }
    const ctl = new AbortController();
    setSearching(true);
    const timer = setTimeout(() => {
      searchQuick(t, ctl.signal)
        .then((r) => setFound(r))
        .catch(() => undefined)
        .finally(() => !ctl.signal.aborted && setSearching(false));
    }, 160);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [q, open, messages]);

  const rows: Row[] = useMemo(() => {
    const t = q.trim();
    if (!t) {
      return [
        ...STARTERS.map((s) => ({ kind: "starter" as const, text: s.text })),
        ...(threads ?? []).slice(0, 5).map((th) => ({ kind: "thread" as const, id: th.id, title: th.title, sub: ago(th.updatedAt) })),
      ];
    }
    const out: Row[] = [{ kind: "ai", text: t }];
    if (found) {
      const cards = [...(found.card ? [found.card] : []), ...found.cards].slice(0, 5);
      for (const c of cards) out.push({ kind: "card", id: c.id, title: c.title || "Untitled card", sub: [c.topic, `@${c.username}`].filter(Boolean).join(" · ") });
      for (const s of found.spaces.slice(0, 3)) out.push({ kind: "space", layerId: s.layerId, openCardId: s.openCardId, title: s.topic, sub: `${s.cardCount} cards` });
      for (const p of (found.people ?? []).slice(0, 3)) out.push({ kind: "person", username: p.username, title: p.name || p.username, sub: `@${p.username}` });
      out.push({ kind: "all", q: t });
    }
    return out;
  }, [q, found, threads]);

  // Default selection: the first search hit for lookups, else the AI.
  useEffect(() => {
    setSel(q.trim() && looksLikeSearch(q) && rows.length > 2 ? 1 : 0);
  }, [rows, q]);

  // ---- navigation ----------------------------------------------------------

  const go = (href: string) => {
    close();
    router.push(href);
  };
  const openCard = (id: number, layer?: number | null) => {
    try {
      if (layer != null) localStorage.setItem("lastVisitedCardLayerid", String(layer));
    } catch {
      /* storage blocked */
    }
    go(`/event/${id}`);
  };
  const openPerson = (username: string) => {
    let mine: string | undefined;
    try {
      mine = JSON.parse(localStorage.getItem("profileUser") || "null")?.username;
    } catch {
      /* unreadable */
    }
    if (username === mine) return go("/profile");
    localStorage.setItem("profileUsername", username);
    go("/profile/user");
  };

  const pick = (r: Row | undefined) => {
    if (!r) return;
    switch (r.kind) {
      case "ai":
        return void send(r.text, true);
      case "card":
        return openCard(r.id);
      case "space":
        return openCard(r.openCardId, r.layerId);
      case "person":
        return openPerson(r.username);
      case "all":
        return go(`/search?q=${encodeURIComponent(r.q)}`);
      case "thread":
        return void loadThread(r.id);
      case "starter":
        setQ(r.text);
        inputRef.current?.focus();
        return;
    }
  };

  // ---- threads -------------------------------------------------------------

  const loadThread = async (id: string) => {
    setErr(null);
    setShowHistory(false);
    setThreadId(id);
    setMessages([]);
    try {
      const t = await commandApi.thread(id);
      setMessages(t.messages);
      setTimeout(() => composerRef.current?.focus(), 0);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't open that conversation.");
    }
  };

  const newThread = () => {
    abortRef.current?.abort();
    setThreadId(null);
    setMessages(null);
    setPending(null);
    setErr(null);
    setShowHistory(false);
    setQ("");
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const removeThread = async (id: string) => {
    setThreads((all) => (all ?? []).filter((t) => t.id !== id));
    if (id === threadId) newThread();
    await commandApi.remove(id).catch(() => undefined);
  };

  // ---- send ------------------------------------------------------------------

  const send = async (raw: string, fresh = false) => {
    const text = raw.trim();
    if (!text || pending) return;
    setErr(null);
    setPending(text);
    setDraftText("");
    const tid = fresh ? null : threadId;
    if (fresh) {
      setThreadId(null);
      setMessages([]);
    }
    const ctl = new AbortController();
    abortRef.current = ctl;
    try {
      const r = await commandApi.send({ text, threadId: tid, layerId: here }, ctl.signal, (id) => setThreadId(id));
      setMessages((m) => [...(m ?? []), r.user, r.message]);
      setThreads((all) => {
        const rest = (all ?? []).filter((t) => t.id !== r.threadId);
        const title = (all ?? []).find((t) => t.id === r.threadId)?.title ?? text.slice(0, 110);
        return [{ id: r.threadId, title, updatedAt: new Date().toISOString() }, ...rest];
      });
    } catch (e) {
      if ((e as { name?: string })?.name === "AbortError") setErr("Stopped.");
      else setErr(e instanceof Error ? e.message : "The AI couldn't reply.");
      setDraftText(text);
    } finally {
      setPending(null);
      abortRef.current = null;
      setTimeout(() => composerRef.current?.focus(), 0);
    }
  };

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages?.length, pending]);

  const markApplied = async (index: number, cardId: number) => {
    setMessages((all) => (all ?? []).map((m, i) => (i === index ? { ...m, applied: { cardId, at: new Date().toISOString() } } : m)));
    if (threadId) await commandApi.applied(threadId, index, cardId).catch(() => undefined);
  };

  // ---- keys ----------------------------------------------------------------

  const onHomeKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((s) => Math.min(s + 1, rows.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((s) => Math.max(s - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (e.metaKey || e.ctrlKey) return void send(q, true);
      pick(rows[sel]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (q) setQ("");
      else close();
    }
  };

  if (!open) return null;

  const inThread = messages !== null;
  const hereChip =
    layerId && spaceName ? (
      <button
        type="button"
        onClick={() => setUseHere((v) => !v)}
        title={useHere ? "The AI prefers this space when adding cards. Click to ask across everything." : "Click to prefer this space when adding cards."}
        className={`inline-flex max-w-[220px] items-center gap-1 rounded-[3px] border px-1.5 py-0.5 text-[11.5px] font-semibold tracking-tight ${
          useHere ? "border-[var(--mk-indigo)] bg-[var(--mk-indigo-soft)] text-[var(--mk-indigo-deep)]" : "border-[var(--mk-rule)] text-[var(--mk-ink-2)] line-through"
        }`}
      >
        <Layers className="h-3 w-3 shrink-0" />
        <span className="truncate">{spaceName}</span>
      </button>
    ) : null;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-start justify-center p-2 pt-[8vh] sm:p-6 sm:pt-[10vh]" role="dialog" aria-modal="true" aria-label="Search and ask AI">
      <div className="fixed inset-0 bg-[var(--mk-ink)]/40" onClick={close} />
      <div className="relative flex max-h-[84vh] border border-[var(--mk-ink)] shadow-[4px_4px_0_var(--mk-ink)] w-full max-w-[760px] flex-col overflow-hidden rounded-[6px] bg-white">
        {/* Header */}
        {inThread ? (
          <div className="flex items-center gap-2 border-b border-[var(--mk-ink)] px-3 py-2.5">
            <button type="button" onClick={newThread} className="grid h-8 w-8 shrink-0 place-items-center rounded-[4px] hover:bg-[var(--mk-indigo-soft)]" aria-label="Back to search">
              <ArrowLeft className="h-4 w-4" />
            </button>
            <p className="min-w-0 flex-1 truncate text-[14px] font-semibold tracking-tight">
              {(threadId && threads?.find((t) => t.id === threadId)?.title) || pending || "Ask AI"}
            </p>
            <HeaderButtons showHistory={showHistory} onHistory={() => setShowHistory((v) => !v)} onNew={newThread} onClose={close} />
          </div>
        ) : (
          <div className="flex items-center gap-2 border-b border-[var(--mk-ink)] px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-[var(--mk-ink-2)]" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onHomeKey}
              placeholder="Search, ask across all spaces, or add a card…"
              aria-label="Search or ask AI"
              style={{ outline: "none" }}
              className="min-w-0 flex-1 bg-transparent py-1.5 text-[16px] tracking-tight text-[var(--mk-ink)] placeholder:text-[#8a8ea0] focus:outline-none"
            />
            {searching && <span className="ai-px h-[3px] w-6 shrink-0" aria-hidden />}
            <HeaderButtons showHistory={showHistory} onHistory={() => setShowHistory((v) => !v)} onClose={close} />
          </div>
        )}

        {/* Body */}
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
          {showHistory ? (
            <History threads={threads} current={threadId} onOpen={loadThread} onRemove={removeThread} />
          ) : inThread ? (
            <div className="space-y-5 px-4 py-4">
              {messages.map((m, i) =>
                m.role === "user" ? (
                  <p key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-line rounded-[5px] bg-[var(--mk-indigo-soft)] px-3 py-2 text-[14px] leading-snug tracking-tight">
                    {m.text}
                  </p>
                ) : (
                  <AiMessage
                    key={i}
                    m={m}
                    onOpenCard={openCard}
                    onApplied={(cardId) => markApplied(i, cardId)}
                    onOpenEditor={(d) => {
                      openEditor(d);
                      close();
                      router.push("/create");
                    }}
                  />
                ),
              )}
              {pending && (
                <>
                  {!messages.some((m) => m.text === pending && m.role === "user") && (
                    <p className="ml-auto w-fit max-w-[85%] whitespace-pre-line rounded-[5px] bg-[var(--mk-indigo-soft)] px-3 py-2 text-[14px] leading-snug tracking-tight">{pending}</p>
                  )}
                  <AiWorking stages={STAGES} onStop={() => abortRef.current?.abort()} />
                </>
              )}
              {err && <p className="text-[13px] text-[var(--mk-amber,#b45309)]">{err}</p>}
            </div>
          ) : (
            <Results rows={rows} sel={sel} setSel={setSel} onPick={pick} q={q} searching={searching} />
          )}
        </div>

        {/* Composer (in a conversation) or key hints (home) */}
        {inThread && !showHistory ? (
          <div className="border-t border-[var(--mk-rule)] px-3 py-2.5">
            <div className="flex items-end gap-2 rounded-[5px] border border-[var(--mk-ink)] px-2.5 py-1.5 focus-within:shadow-[3px_3px_0_var(--mk-indigo)]">
              <textarea
                ref={composerRef}
                value={draftText}
                rows={1}
                onChange={(e) => setDraftText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send(draftText);
                  } else if (e.key === "Escape") close();
                }}
                placeholder="Ask a follow-up, or say what to add or change…"
                style={{ outline: "none" }}
                className="max-h-36 min-h-[28px] flex-1 resize-none bg-transparent py-1 text-[14px] tracking-tight focus:outline-none"
              />
              <button
                type="button"
                onClick={() => send(draftText)}
                disabled={!draftText.trim() || !!pending}
                className="grid h-7 w-7 shrink-0 place-items-center rounded-[4px] bg-[var(--mk-ink)] text-white disabled:opacity-30"
                aria-label="Send"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
            {hereChip && <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-[var(--mk-ink-2)]">Space: {hereChip}</div>}
          </div>
        ) : (
          !showHistory && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--mk-rule)] px-3 py-2 text-[11.5px] text-[var(--mk-ink-2)]">
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded-[3px] border border-[var(--mk-rule)] px-1">↑↓</kbd> move
              </span>
              <span className="inline-flex items-center gap-1">
                <CornerDownLeft className="h-3 w-3" /> open
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded-[3px] border border-[var(--mk-rule)] px-1">⌘</kbd>
                <CornerDownLeft className="h-3 w-3" /> ask AI
              </span>
              {hereChip && <span className="ml-auto inline-flex items-center gap-1.5">Space: {hereChip}</span>}
            </div>
          )
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Hand a draft to the create page, linked into its space (as the event page does). */
function openEditor(d: AddDraft) {
  const space = d.spaces.find((s) => s.layerId === d.layerId);
  try {
    if (space)
      localStorage.setItem(
        "selectedCard",
        JSON.stringify({
          title: space.label,
          category: space.category,
          phase: d.phase,
          roleTypes: d.roleTypes,
          privacy: false,
          layer: { id: space.layerId, key: space.key, isLocked: space.locked, topic: space.label },
        }),
      );
    else localStorage.removeItem("selectedCard");
    localStorage.setItem("aiDraftCard", JSON.stringify({ title: d.title, description: d.description, text: d.text, at: Date.now() }));
  } catch {
    /* storage blocked: the editor opens empty */
  }
}

function HeaderButtons({ showHistory, onHistory, onNew, onClose }: { showHistory: boolean; onHistory: () => void; onNew?: () => void; onClose: () => void }) {
  const btn = "grid h-8 w-8 shrink-0 place-items-center rounded-[4px] hover:bg-[var(--mk-indigo-soft)]";
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {onNew && (
        <button type="button" onClick={onNew} className={btn} aria-label="New conversation" title="New conversation">
          <SquarePen className="h-4 w-4" />
        </button>
      )}
      <button
        type="button"
        onClick={onHistory}
        className={`${btn} ${showHistory ? "bg-[var(--mk-ink)] text-white hover:bg-[var(--mk-ink)]" : ""}`}
        aria-label="History"
        aria-pressed={showHistory}
        title="History"
      >
        <Clock className="h-4 w-4" />
      </button>
      <button type="button" onClick={onClose} className={btn} aria-label="Close">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function Results({ rows, sel, setSel, onPick, q, searching }: { rows: Row[]; sel: number; setSel: (i: number) => void; onPick: (r: Row) => void; q: string; searching: boolean }) {
  const t = q.trim();
  let lastGroup = "";
  const group = (r: Row) =>
    r.kind === "card" ? "Cards" : r.kind === "space" ? "Spaces" : r.kind === "person" ? "People" : r.kind === "thread" ? "Recent conversations" : r.kind === "starter" ? "Ask AI" : "";
  return (
    <ul className="py-1.5" role="listbox" aria-label="Results">
      {rows.map((r, i) => {
        const g = group(r);
        const heading = g && g !== lastGroup ? g : "";
        lastGroup = g || lastGroup;
        const active = i === sel;
        return (
          <li key={i} role="option" aria-selected={active}>
            {heading && <p className="px-4 pb-1 pt-2.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#8a8ea0]">{heading}</p>}
            <button
              type="button"
              onMouseMove={() => setSel(i)}
              onClick={() => onPick(r)}
              className={`flex w-full items-center gap-3 px-4 py-2 text-left ${active ? "bg-[var(--mk-indigo-soft)]" : ""}`}
            >
              <RowIcon r={r} />
              <span className="min-w-0 flex-1">
                <RowText r={r} />
              </span>
              {active && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-[var(--mk-ink-2)]" />}
            </button>
          </li>
        );
      })}
      {t && !searching && rows.length === 1 && <li className="px-4 py-2 text-[13px] text-[var(--mk-ink-2)]">No cards, spaces or people match. Ask the AI instead.</li>}
    </ul>
  );
}

function RowIcon({ r }: { r: Row }) {
  const box = "grid h-7 w-7 shrink-0 place-items-center rounded-[4px]";
  switch (r.kind) {
    case "ai":
      return (
        <span className={`${box} bg-[var(--mk-indigo)] text-white`}>
          <Sparkles className="h-3.5 w-3.5" />
        </span>
      );
    case "card":
      return (
        <span className={`${box} border border-[var(--mk-rule)]`}>
          <Hash className="h-3.5 w-3.5" />
        </span>
      );
    case "space":
      return (
        <span className={`${box} border border-[var(--mk-rule)]`}>
          <Layers className="h-3.5 w-3.5" />
        </span>
      );
    case "person":
      return (
        <span className={`${box} border border-[var(--mk-rule)]`}>
          <User className="h-3.5 w-3.5" />
        </span>
      );
    case "all":
      return (
        <span className={box}>
          <Search className="h-3.5 w-3.5" />
        </span>
      );
    case "thread":
      return (
        <span className={box}>
          <Clock className="h-3.5 w-3.5 text-[var(--mk-ink-2)]" />
        </span>
      );
    case "starter": {
      const Icon = STARTERS.find((s) => s.text === r.text)?.icon ?? Sparkles;
      return (
        <span className={box}>
          <Icon className="h-3.5 w-3.5 text-[var(--mk-indigo)]" />
        </span>
      );
    }
  }
}

function RowText({ r }: { r: Row }) {
  const title = "block truncate text-[14px] font-semibold tracking-tight";
  const sub = "block truncate text-[12px] text-[var(--mk-ink-2)]";
  switch (r.kind) {
    case "ai":
      return (
        <>
          <span className={title}>
            Ask AI: <span className="font-normal">“{r.text}”</span>
          </span>
          <span className={sub}>Answers from every space you can see, or drafts the card or change you ask for</span>
        </>
      );
    case "all":
      return <span className={title}>See all results for “{r.q}”</span>;
    case "starter":
      return (
        <span className={`${title} font-normal`}>
          {r.text}
          <span className="text-[#8a8ea0]">…</span>
        </span>
      );
    default:
      return (
        <>
          <span className={title}>{r.title}</span>
          {r.sub && <span className={sub}>{r.sub}</span>}
        </>
      );
  }
}

function History({ threads, current, onOpen, onRemove }: { threads: ThreadSummary[] | null; current: string | null; onOpen: (id: string) => void; onRemove: (id: string) => void }) {
  if (!threads) return <p className="px-4 py-6 text-[13px] text-[var(--mk-ink-2)]">Loading…</p>;
  if (!threads.length) return <p className="px-4 py-6 text-[13px] text-[var(--mk-ink-2)]">No conversations yet. Ask something and it will be saved here.</p>;
  return (
    <ul className="py-1.5">
      <li className="px-4 pb-1 pt-2.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#8a8ea0]">Your conversations</li>
      {threads.map((t) => (
        <li key={t.id} className={`group flex items-center gap-2 px-4 hover:bg-[var(--mk-indigo-soft)] ${t.id === current ? "bg-[var(--mk-indigo-soft)]" : ""}`}>
          <button type="button" onClick={() => onOpen(t.id)} className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--mk-ink-2)]" />
            <span className="min-w-0 flex-1 truncate text-[14px] tracking-tight">{t.title}</span>
            <span className="shrink-0 text-[12px] text-[#8a8ea0]">{ago(t.updatedAt)}</span>
          </button>
          <button
            type="button"
            onClick={() => onRemove(t.id)}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-[4px] text-[var(--mk-ink-2)] opacity-0 hover:bg-white hover:text-[var(--mk-ink)] focus:opacity-100 group-hover:opacity-100"
            aria-label={`Delete “${t.title}”`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function AiMessage({ m, onOpenCard, onApplied, onOpenEditor }: { m: CmdMsg; onOpenCard: (id: number, layer?: number | null) => void; onApplied: (cardId: number) => void; onOpenEditor: (d: AddDraft) => void }) {
  const html = useMemo(() => mdToHtml(m.text || "", "link"), [m.text]);
  const label = m.intent === "add" ? "Draft card" : m.intent === "update" ? "Change" : "Across all spaces";
  return (
    <div className="mr-2">
      <p className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-indigo)]">
        <Sparkles className="h-3 w-3" />
        {label}
      </p>
      <div
        className="card-md text-[14px] leading-relaxed tracking-tight text-[var(--mk-ink)] [&_li]:ml-4 [&_ol]:list-decimal [&_p+p]:mt-2 [&_ul]:list-disc"
        onClick={(e) => {
          const ref = (e.target as HTMLElement).closest<HTMLElement>("[data-ref]");
          if (ref) onOpenCard(Number(ref.dataset.ref));
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {m.draft?.kind === "add" && <AddDraftView draft={m.draft} applied={m.applied} onApplied={onApplied} onOpenCard={onOpenCard} onOpenEditor={onOpenEditor} />}
      {m.draft?.kind === "edit" && <EditDraftView draft={m.draft} applied={m.applied} onApplied={onApplied} onOpenCard={onOpenCard} />}
      {!!m.cards?.length && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {m.cards.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onOpenCard(c.id, c.layerId)}
              title={c.space ? `In “${c.space}”` : undefined}
              className="inline-flex max-w-full items-center gap-1.5 rounded-[3px] border border-[var(--mk-rule)] px-2 py-1 text-left text-[12px] tracking-tight hover:border-[var(--mk-indigo)] hover:bg-[var(--mk-indigo-soft)]"
            >
              <span className="font-semibold text-[var(--mk-indigo)]">@{c.id}</span>
              <span className="max-w-[260px] truncate">{c.title}</span>
              {c.space && <span className="hidden max-w-[160px] truncate text-[var(--mk-ink-2)] sm:inline">· {c.space}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const field = "w-full rounded-[4px] border border-[var(--mk-rule)] bg-white px-2.5 py-1.5 text-[13.5px] tracking-tight focus:border-[var(--mk-ink)] focus:outline-none";
const lbl = "mb-1 block text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-ink-2)]";

function AddDraftView({
  draft,
  applied,
  onApplied,
  onOpenCard,
  onOpenEditor,
}: {
  draft: AddDraft;
  applied?: CmdMsg["applied"];
  onApplied: (cardId: number) => void;
  onOpenCard: (id: number, layer?: number | null) => void;
  onOpenEditor: (d: AddDraft) => void;
}) {
  const [d, setD] = useState<AddDraft>(draft);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof AddDraft>(k: K, v: AddDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const space = d.spaces.find((s) => s.layerId === d.layerId);

  if (applied)
    return (
      <div className="mt-3 flex items-center gap-2 rounded-[5px] border border-[var(--mk-rule)] bg-[var(--mk-paper)] px-3 py-2 text-[13px]">
        <Check className="h-4 w-4 text-[var(--mk-indigo)]" />
        <span className="min-w-0 flex-1 truncate">
          Added <span className="font-semibold">“{draft.title}”</span>
          {space ? ` to ${space.label}` : ""}
        </span>
        <button type="button" onClick={() => onOpenCard(applied.cardId, d.layerId)} className="shrink-0 font-semibold text-[var(--mk-indigo)] hover:underline">
          Open @{applied.cardId}
        </button>
      </div>
    );

  const add = async () => {
    if (!d.layerId || !d.title.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const id = await addDraftedCard({ ...d, layerId: d.layerId });
      onApplied(id);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't add the card.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 rounded-[5px] border border-[var(--mk-ink)] bg-white p-3 shadow-[3px_3px_0_var(--mk-indigo)]">
      <div className="grid gap-2.5 sm:grid-cols-[1fr_190px]">
        <label className="block">
          <span className={lbl}>Space</span>
          <select className={field} value={d.layerId ?? ""} onChange={(e) => set("layerId", e.target.value ? Number(e.target.value) : null)}>
            {!d.spaces.length && <option value="">No space found</option>}
            {d.spaces.map((s) => (
              <option key={s.layerId} value={s.layerId}>
                {s.label} ({s.cardCount})
              </option>
            ))}
            {!!d.spaces.length && <option value="">None of these (open the editor)</option>}
          </select>
        </label>
        <label className="block">
          <span className={lbl}>Phase</span>
          <select className={field} value={d.phase} onChange={(e) => set("phase", e.target.value)}>
            {PHASES.filter((p) => p.id !== "documentation-narrative").map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-2.5 block">
        <span className={lbl}>Title</span>
        <input className={`${field} font-semibold`} value={d.title} onChange={(e) => set("title", e.target.value)} />
      </label>
      <label className="mt-2.5 block">
        <span className={lbl}>Description</span>
        <input className={field} value={d.description} onChange={(e) => set("description", e.target.value)} />
      </label>
      <label className="mt-2.5 block">
        <span className={lbl}>Card</span>
        <textarea className={`${field} min-h-[84px] resize-y leading-snug`} value={d.text} onChange={(e) => set("text", e.target.value)} />
      </label>
      {d.rationale && <p className="mt-2 text-[12px] leading-snug text-[var(--mk-ink-2)]">{d.rationale}</p>}
      {err && <p className="mt-2 text-[12.5px] text-[var(--mk-amber,#b45309)]">{err}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={add}
          disabled={busy || !d.layerId || !d.title.trim()}
          className="inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--mk-ink)] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          {busy ? "Adding…" : space ? "Add to space" : "Pick a space"}
        </button>
        <button
          type="button"
          onClick={() => onOpenEditor(d)}
          className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--mk-ink)] px-3 py-1.5 text-[13px] font-semibold hover:bg-[var(--mk-indigo-soft)]"
        >
          <PenLine className="h-3.5 w-3.5" />
          {d.layerId ? "Open in editor" : "Start a new space"}
        </button>
        <span className="ml-auto text-[11.5px] text-[#8a8ea0]">Nothing is posted until you add it.</span>
      </div>
    </div>
  );
}

function EditDraftView({
  draft,
  applied,
  onApplied,
  onOpenCard,
}: {
  draft: EditDraft;
  applied?: CmdMsg["applied"];
  onApplied: (cardId: number) => void;
  onOpenCard: (id: number, layer?: number | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { before, after } = draft;
  const phaseName = (id: string | null) => getPhaseById(id)?.name ?? id ?? "";
  const rows = [
    before.title !== after.title && { k: "Title", a: before.title, b: after.title },
    before.description !== after.description && { k: "Description", a: before.description, b: after.description },
    before.phase !== after.phase && { k: "Phase", a: phaseName(before.phase), b: phaseName(after.phase), whole: true },
    before.text !== after.text && { k: "Card", a: before.text, b: after.text },
  ].filter(Boolean) as { k: string; a: string; b: string; whole?: boolean }[];

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      await saveDraftedEdit(draft);
      onApplied(draft.cardId);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't save the change.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`mt-3 rounded-[5px] border bg-white p-3 ${applied ? "border-[var(--mk-rule)]" : "border-[var(--mk-ink)] shadow-[3px_3px_0_var(--mk-indigo)]"}`}>
      <div className="flex items-center gap-2 text-[12.5px]">
        <button type="button" onClick={() => onOpenCard(draft.cardId, draft.layerId)} className="font-semibold text-[var(--mk-indigo)] hover:underline">
          @{draft.cardId}
        </button>
        <span className="min-w-0 flex-1 truncate font-semibold">{after.title}</span>
        {draft.space && <span className="hidden max-w-[200px] truncate text-[var(--mk-ink-2)] sm:inline">{draft.space}</span>}
      </div>
      <div className="mt-2.5 space-y-2">
        {rows.map((r) => (
          <div key={r.k}>
            <span className={lbl}>{r.k}</span>
            <InlineDiff a={r.a} b={r.b} whole={r.whole} />
          </div>
        ))}
      </div>
      {err && <p className="mt-2 text-[12.5px] text-[var(--mk-amber,#b45309)]">{err}</p>}
      <div className="mt-3 flex items-center gap-2">
        {applied ? (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
            <Check className="h-4 w-4 text-[var(--mk-indigo)]" /> Saved
          </span>
        ) : (
          <>
            <button type="button" onClick={save} disabled={busy} className="inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--mk-ink)] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-40">
              <Check className="h-3.5 w-3.5" />
              {busy ? "Saving…" : "Save change"}
            </button>
            <span className="ml-auto text-[11.5px] text-[#8a8ea0]">Nothing changes until you save.</span>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * What changed, in place: the unchanged text around it in grey (shortened
 * when long), removed words struck through in red, new words in green.
 */
function InlineDiff({ a, b, whole = false }: { a: string; b: string; whole?: boolean }) {
  let s = 0;
  let e = 0;
  if (!whole) {
    while (s < a.length && s < b.length && a[s] === b[s]) s++;
    while (s > 0 && /\S/.test(a[s - 1]) && /\S/.test(a[s] ?? " ")) s--; // start at a word
    while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
    while (e > 0 && /\S/.test(a[a.length - e]) && a.length - e - 1 >= s && /\S/.test(a[a.length - e - 1])) e--; // end at a word
  }
  const pre = a.slice(0, s);
  const del = a.slice(s, a.length - e);
  const ins = b.slice(s, b.length - e);
  const post = a.slice(a.length - e);
  const CTX = 140;
  return (
    <p className="whitespace-pre-line rounded-[3px] border border-[var(--mk-rule)] px-2 py-1.5 text-[13px] leading-snug text-[var(--mk-ink-2)]">
      {pre.length > CTX ? `…${pre.slice(-CTX)}` : pre}
      {del && <del className="rounded-[2px] bg-[#fdecec] px-0.5 text-[#8a2a2a] decoration-[#c46060]/70">{del}</del>}
      {ins && <ins className="rounded-[2px] bg-[#e3f4e8] px-0.5 text-[#1f5c33] no-underline">{ins}</ins>}
      {post.length > CTX ? `${post.slice(0, CTX)}…` : post}
      {!a && !b && "(empty)"}
    </p>
  );
}
