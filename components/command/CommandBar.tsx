"use client";

// The command bar (Cmd/Ctrl+K): search everything as you type and jump to a
// card, space or person. "Ask AI" (or Cmd+Enter) hands the question to the
// AI chat window, and recent conversations reopen there.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Clock, CornerDownLeft, Hash, Layers, PenLine, Plus, Search, Sparkles, User, X } from "lucide-react";
import { searchQuick, type SearchResult } from "@/lib/feed";
import { commandApi, type ThreadSummary } from "@/lib/ai/command";
import { ago } from "@/components/command/ChatParts";
import { openAiChat } from "@/components/command/AiChat";

/** Open the command bar from anywhere, optionally with text in it. */
export const openCommandBar = (q?: string) => window.dispatchEvent(new CustomEvent("collabrr:command", { detail: { q } }));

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

type Row =
  | { kind: "ai"; text: string }
  | { kind: "card"; id: number; title: string; sub: string }
  | { kind: "space"; layerId: number; openCardId: number; title: string; sub: string }
  | { kind: "person"; username: string; title: string; sub: string }
  | { kind: "all"; q: string }
  | { kind: "thread"; id: string; title: string; sub: string }
  | { kind: "starter"; text: string };

export default function CommandBar() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [found, setFound] = useState<SearchResult | null>(null);
  const [searching, setSearching] = useState(false);
  const [threads, setThreads] = useState<ThreadSummary[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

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
    setTimeout(() => inputRef.current?.focus(), 0);
    commandApi
      .threads()
      .then(setThreads)
      .catch(() => setThreads([]));
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    const t = q.trim();
    if (!open || !t) {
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
  }, [q, open]);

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

  const close = () => setOpen(false);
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
  const ask = (text: string) => {
    if (!text.trim()) return;
    close();
    setQ("");
    openAiChat({ text });
  };

  const pick = (r: Row | undefined) => {
    if (!r) return;
    switch (r.kind) {
      case "ai":
        return ask(r.text);
      case "card":
        return openCard(r.id);
      case "space":
        return openCard(r.openCardId, r.layerId);
      case "person":
        return openPerson(r.username);
      case "all":
        return go(`/search?q=${encodeURIComponent(r.q)}`);
      case "thread":
        close();
        return openAiChat({ threadId: r.id });
      case "starter":
        setQ(r.text);
        inputRef.current?.focus();
        return;
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((s) => Math.min(s + 1, rows.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((s) => Math.max(s - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (e.metaKey || e.ctrlKey) return ask(q);
      pick(rows[sel]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (q) setQ("");
      else close();
    }
  };

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-start justify-center p-2 pt-[8vh] sm:p-6 sm:pt-[12vh]" role="dialog" aria-modal="true" aria-label="Search">
      <div className="fixed inset-0 bg-[var(--mk-ink)]/40" onClick={close} />
      <div className="relative flex max-h-[76vh] w-full max-w-[680px] flex-col overflow-hidden rounded-[6px] border border-[var(--mk-ink)] bg-white shadow-[4px_4px_0_var(--mk-ink)]">
        <div className="flex items-center gap-2 border-b border-[var(--mk-ink)] px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-[var(--mk-ink-2)]" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder="Search cards, spaces and people, or ask AI…"
            aria-label="Search or ask AI"
            style={{ outline: "none" }}
            className="min-w-0 flex-1 bg-transparent py-1.5 text-[16px] tracking-tight text-[var(--mk-ink)] placeholder:text-[#8a8ea0]"
          />
          {searching && <span className="ai-px h-[3px] w-6 shrink-0" aria-hidden />}
          <button type="button" onClick={close} className="grid h-8 w-8 shrink-0 place-items-center rounded-[4px] hover:bg-[var(--mk-indigo-soft)]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Results rows={rows} sel={sel} setSel={setSel} onPick={pick} q={q} searching={searching} />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--mk-rule)] px-3 py-2 text-[11.5px] text-[var(--mk-ink-2)]">
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded-[3px] border border-[var(--mk-rule)] px-1">↑↓</kbd> move
          </span>
          <span className="inline-flex items-center gap-1">
            <CornerDownLeft className="h-3 w-3" /> open
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded-[3px] border border-[var(--mk-rule)] px-1">⌘</kbd>
            <CornerDownLeft className="h-3 w-3" /> ask AI in the chat
          </span>
        </div>
      </div>
    </div>,
    document.body,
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
          <span className={sub}>Opens the chat: answers from every space you can see, or drafts the card or change you ask for</span>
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
