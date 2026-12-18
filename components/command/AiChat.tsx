"use client";

// The AI chat: a button in the bottom-left corner of every app page that
// opens a chat window. Ask across every space you can see, have it draft a
// card for the right space, or change one of your cards; nothing is posted
// or saved until you click. Conversations are saved (History). The window
// stays open, on the same conversation, as you move between pages.
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUp, Clock, Layers, Maximize2, Minimize2, PenLine, Plus, Sparkles, SquarePen, X } from "lucide-react";
import AiWorking, { type AiStage } from "@/components/ai/AiWorking";
import { AiMessage, History, ago, openEditor } from "@/components/command/ChatParts";
import { commandApi, type CmdMsg, type ThreadSummary } from "@/lib/ai/command";
import { readAuth } from "@/lib/ai/client";

/** Open the chat window, optionally sending `text` or opening a saved conversation. */
export const openAiChat = (detail: { text?: string; threadId?: string } = {}) => window.dispatchEvent(new CustomEvent("collabrr:ai-chat", { detail }));

const STAGES: AiStage[] = [
  { label: "Reading your question…", secs: 1 },
  { label: "Searching every space you can see…", secs: 2 },
  { label: "Reading the cards that match…", secs: 3 },
  { label: "Writing…", secs: 60 },
];

const STARTERS = [
  { icon: Sparkles, text: "What did we decide about " },
  { icon: Sparkles, text: "Where do we disagree on " },
  { icon: Plus, text: "Add a card: " },
  { icon: PenLine, text: "Update my card about " },
];

// Survives page changes (each page mounts its own nav), per tab.
const KEY = "aiChat";
type Saved = { open: boolean; threadId: string | null; wide: boolean };
const readSaved = (): Saved => {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (v && typeof v === "object") return { open: !!v.open, threadId: typeof v.threadId === "string" ? v.threadId : null, wide: !!v.wide };
  } catch {
    /* storage blocked */
  }
  return { open: false, threadId: null, wide: false };
};
const writeSaved = (s: Saved) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage blocked */
  }
};

export default function AiChat({ layerId = null, spaceName = null }: { layerId?: number | null; spaceName?: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<CmdMsg[]>([]);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [threads, setThreads] = useState<ThreadSummary[] | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [useHere, setUseHere] = useState(true);

  const composerRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const here = useHere && layerId ? layerId : null;

  // ---- restore across pages -------------------------------------------------

  const loadThread = useCallback(async (id: string) => {
    setErr(null);
    setShowHistory(false);
    setThreadId(id);
    setMessages([]);
    setLoading(true);
    try {
      const t = await commandApi.thread(id);
      setMessages(t.messages);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't open that conversation.");
      setThreadId(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Only for someone signed in to a workspace.
    const { token, orgId } = readAuth();
    if (!token || orgId == null) return;
    setMounted(true);
    const s = readSaved();
    setOpen(s.open);
    setWide(s.wide);
    if (s.threadId) void loadThread(s.threadId);
  }, [loadThread]);

  useEffect(() => {
    if (mounted) writeSaved({ open, threadId, wide });
  }, [mounted, open, threadId, wide]);

  useEffect(() => {
    if (!open) return;
    commandApi
      .threads()
      .then(setThreads)
      .catch(() => setThreads([]));
    setTimeout(() => composerRef.current?.focus(), 0);
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, pending, open]);

  // Grow the composer with its text, up to a few lines.
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text, open]);

  // ---- send ------------------------------------------------------------------

  const send = useCallback(
    async (raw: string, opts: { fresh?: boolean } = {}) => {
      const t = raw.trim();
      if (!t || pending) return;
      setErr(null);
      setShowHistory(false);
      setPending(t);
      setText("");
      const tid = opts.fresh ? null : threadId;
      if (opts.fresh) {
        setThreadId(null);
        setMessages([]);
      }
      const ctl = new AbortController();
      abortRef.current = ctl;
      try {
        const r = await commandApi.send({ text: t, threadId: tid, layerId: here }, ctl.signal, (id) => setThreadId(id));
        setMessages((m) => [...m, r.user, r.message]);
        setThreads((all) => {
          const rest = (all ?? []).filter((x) => x.id !== r.threadId);
          const title = (all ?? []).find((x) => x.id === r.threadId)?.title ?? t.slice(0, 110);
          return [{ id: r.threadId, title, updatedAt: new Date().toISOString() }, ...rest];
        });
      } catch (e) {
        if ((e as { name?: string })?.name === "AbortError") setErr("Stopped.");
        else setErr(e instanceof Error ? e.message : "The AI couldn't reply.");
        setText(t);
      } finally {
        setPending(null);
        abortRef.current = null;
        setTimeout(() => composerRef.current?.focus(), 0);
      }
    },
    [pending, threadId, here],
  );

  // Opened from elsewhere (the command bar's "Ask AI", a saved conversation).
  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => {
    const onOpen = (e: Event) => {
      const d = (e as CustomEvent<{ text?: string; threadId?: string; close?: boolean }>).detail ?? {};
      if (d.close) return setOpen(false);
      setOpen(true);
      if (d.threadId) void loadThread(d.threadId);
      else if (d.text) void sendRef.current(d.text, { fresh: true });
    };
    window.addEventListener("collabrr:ai-chat", onOpen);
    return () => window.removeEventListener("collabrr:ai-chat", onOpen);
  }, [loadThread]);

  const newChat = () => {
    abortRef.current?.abort();
    setThreadId(null);
    setMessages([]);
    setPending(null);
    setErr(null);
    setShowHistory(false);
    setText("");
    setTimeout(() => composerRef.current?.focus(), 0);
  };

  const removeThread = async (id: string) => {
    setThreads((all) => (all ?? []).filter((t) => t.id !== id));
    if (id === threadId) newChat();
    await commandApi.remove(id).catch(() => undefined);
  };

  const markApplied = async (index: number, cardId: number) => {
    setMessages((all) => all.map((m, i) => (i === index ? { ...m, applied: { cardId, at: new Date().toISOString() } } : m)));
    if (threadId) await commandApi.applied(threadId, index, cardId).catch(() => undefined);
  };

  const openCard = (id: number, layer?: number | null) => {
    try {
      if (layer != null) localStorage.setItem("lastVisitedCardLayerid", String(layer));
    } catch {
      /* storage blocked */
    }
    // On a phone the window covers the page: get out of the way.
    if (window.matchMedia("(max-width: 639px)").matches) setOpen(false);
    router.push(`/event/${id}`);
  };

  // Arriving in the editor (Open in editor, Create) closes the chat: the
  // editor has its own Write with AI. Cmd/Ctrl+K can still open it there.
  useEffect(() => {
    if (pathname?.startsWith("/create")) setOpen(false);
  }, [pathname]);

  if (!mounted) return null;

  // ---- closed: the button ------------------------------------------------------

  // The editor has its own Write with AI panel, so no floating button there
  // (Cmd/Ctrl+K can still open the chat).
  if (!open && pathname?.startsWith("/create")) return null;

  if (!open)
    return createPortal(
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Ask AI"
        title="Ask AI"
        className="group fixed bottom-6 left-[var(--dock-l,var(--dock-x))] z-40 grid place-items-center p-3 leading-none rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo)] text-white shadow-[3px_3px_0_var(--mk-ink)] transition-transform hover:-translate-y-0.5 active:translate-y-0"
      >
        <Sparkles className="h-5 w-5" />
        {pending && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-[var(--mk-cyan)]" aria-hidden />}
      </button>,
      document.body,
    );

  // ---- open: the window --------------------------------------------------------

  const title = (threadId && threads?.find((t) => t.id === threadId)?.title) || (messages[0]?.role === "user" ? messages[0].text : "") || pending || "";
  const btn = "grid h-8 w-8 shrink-0 place-items-center rounded-[4px] hover:bg-[var(--mk-indigo-soft)]";
  const empty = !messages.length && !pending && !loading;

  return createPortal(
    <section
      aria-label="AI chat"
      className={`fixed z-[80] flex flex-col overflow-hidden bg-white max-sm:inset-0 sm:bottom-6 sm:left-[var(--dock-l,var(--dock-x))] sm:rounded-[6px] sm:border sm:border-[var(--mk-ink)] sm:shadow-[4px_4px_0_var(--mk-ink)] ${
        wide ? "sm:h-[calc(100vh-6.5rem)] sm:w-[min(760px,calc(100vw-3rem))]" : "sm:h-[min(680px,calc(100vh-6.5rem))] sm:w-[420px]"
      }`}
    >
      {/* Header */}
      <header className="flex items-center gap-2 border-b border-[var(--mk-ink)] px-3 py-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[4px] bg-[var(--mk-indigo)] text-white">
          <Sparkles className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold leading-tight tracking-tight">Ask AI</p>
          <p className="truncate text-[11.5px] leading-tight text-[var(--mk-ink-2)]">{showHistory ? "Your conversations" : title || "Across every space you can see"}</p>
        </div>
        <button type="button" onClick={newChat} className={btn} aria-label="New chat" title="New chat">
          <SquarePen className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          className={`${btn} ${showHistory ? "bg-[var(--mk-ink)] text-white hover:bg-[var(--mk-ink)]" : ""}`}
          aria-label="History"
          aria-pressed={showHistory}
          title="History"
        >
          <Clock className="h-4 w-4" />
        </button>
        <button type="button" onClick={() => setWide((v) => !v)} className={`${btn} max-sm:hidden`} aria-label={wide ? "Smaller" : "Bigger"} title={wide ? "Smaller" : "Bigger"}>
          {wide ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={btn} aria-label="Close chat" title="Close (your chat is kept)">
          <X className="h-4 w-4" />
        </button>
      </header>

      {/* Body */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        {showHistory ? (
          <History threads={threads} current={threadId} onOpen={loadThread} onRemove={removeThread} />
        ) : empty ? (
          <div className="px-4 py-5">
            <p className="text-[19px] font-bold leading-snug tracking-[-0.02em]">What do you want to know or add?</p>
            <p className="mt-1 text-[13px] leading-snug text-[var(--mk-ink-2)]">
              I search every space you can see. I can also draft a card for the right space, or change one of yours. Nothing is posted until you click.
            </p>
            <div className="mt-4 grid gap-1.5">
              {STARTERS.map((s) => (
                <button
                  key={s.text}
                  type="button"
                  onClick={() => {
                    setText(s.text);
                    composerRef.current?.focus();
                  }}
                  className="flex items-center gap-2.5 rounded-[4px] border border-[var(--mk-rule)] px-3 py-2 text-left text-[13.5px] tracking-tight hover:border-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]"
                >
                  <s.icon className="h-3.5 w-3.5 shrink-0 text-[var(--mk-indigo)]" />
                  <span>
                    {s.text}
                    <span className="text-[#8a8ea0]">…</span>
                  </span>
                </button>
              ))}
            </div>
            {!!threads?.length && (
              <>
                <p className="mt-6 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#8a8ea0]">Recent</p>
                <ul className="mt-1">
                  {threads.slice(0, 4).map((t) => (
                    <li key={t.id}>
                      <button type="button" onClick={() => loadThread(t.id)} className="flex w-full items-center gap-2.5 rounded-[4px] px-1 py-1.5 text-left hover:bg-[var(--mk-indigo-soft)]">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--mk-ink-2)]" />
                        <span className="min-w-0 flex-1 truncate text-[13.5px] tracking-tight">{t.title}</span>
                        <span className="shrink-0 text-[11.5px] text-[#8a8ea0]">{ago(t.updatedAt)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-5 px-4 py-4">
            {loading && <p className="text-[13px] text-[var(--mk-ink-2)]">Loading…</p>}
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
                    setOpen(false);
                    router.push("/create");
                  }}
                />
              ),
            )}
            {pending && (
              <>
                <p className="ml-auto w-fit max-w-[85%] whitespace-pre-line rounded-[5px] bg-[var(--mk-indigo-soft)] px-3 py-2 text-[14px] leading-snug tracking-tight">{pending}</p>
                <AiWorking stages={STAGES} onStop={() => abortRef.current?.abort()} />
              </>
            )}
          </div>
        )}
        {err && !showHistory && <p className="px-4 pb-3 text-[13px] text-[var(--mk-amber,#b45309)]">{err}</p>}
      </div>

      {/* Composer */}
      {!showHistory && (
        <div className="border-t border-[var(--mk-rule)] px-3 pb-3 pt-2.5">
          <div className="flex items-end gap-2 rounded-[5px] border border-[var(--mk-ink)] px-2.5 py-1.5 focus-within:shadow-[3px_3px_0_var(--mk-indigo)]">
            <textarea
              ref={composerRef}
              value={text}
              rows={1}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(text);
                } else if (e.key === "Escape") setOpen(false);
              }}
              placeholder={messages.length ? "Ask a follow-up, or say what to add or change…" : "Ask, or say what to add or change…"}
              aria-label="Message"
              style={{ outline: "none" }}
              className="min-h-[28px] flex-1 resize-none bg-transparent py-1 text-[14px] leading-snug tracking-tight"
            />
            <button
              type="button"
              onClick={() => send(text)}
              disabled={!text.trim() || !!pending}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-[4px] bg-[var(--mk-ink)] text-white disabled:opacity-30"
              aria-label="Send"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
          {layerId && spaceName && (
            <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-[var(--mk-ink-2)]">
              <span>Space:</span>
              <button
                type="button"
                onClick={() => setUseHere((v) => !v)}
                title={useHere ? "New cards go here when they fit. Click to let the AI pick any space." : "Click to prefer this space for new cards."}
                className={`inline-flex max-w-[240px] items-center gap-1 rounded-[3px] border px-1.5 py-0.5 font-semibold tracking-tight ${
                  useHere ? "border-[var(--mk-indigo)] bg-[var(--mk-indigo-soft)] text-[var(--mk-indigo-deep)]" : "border-[var(--mk-rule)] line-through"
                }`}
              >
                <Layers className="h-3 w-3 shrink-0" />
                <span className="truncate">{spaceName}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>,
    document.body,
  );
}
