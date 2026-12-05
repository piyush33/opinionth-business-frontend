"use client";

// Messages: your conversations in this workspace (unread first-class), a
// conversation view that refreshes while open, and "New message" to start
// one with anyone in the workspace. `startWith` opens straight into a
// conversation (the Message button on a profile).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, MessageCircle, PenSquare, Search, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Window, btn, field, tag } from "@/components/app/ui";
import { MembersApi, MessagesApi, apiError, type DirectMessage, type InboxItem, type Member, type Person } from "@/utils/api";
import LinkifiedText from "@/components/LinkifiedText";
import { MESSAGES_READ, currentOrgId, currentUser, timeAgo } from "@/lib/session";

const Avatar = ({ p, size = 40 }: { p: Person; size?: number }) => (
  <span
    className="grid shrink-0 place-items-center overflow-hidden rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo)] text-[13px] font-bold text-white"
    style={{ width: size, height: size }}
  >
    {p.image ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={p.image} alt="" className="h-full w-full object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />
    ) : (
      (p.name || p.username).charAt(0).toUpperCase()
    )}
  </span>
);

const display = (p: Person) => p.name || p.username;

export default function InboxPopup({
  isOpen,
  onClose,
  startWith,
}: {
  isOpen: boolean;
  onClose: () => void;
  startWith?: Person | null;
}) {
  const [view, setView] = useState<"list" | "new" | "thread">("list");
  const [other, setOther] = useState<Person | null>(null);
  const [inbox, setInbox] = useState<InboxItem[] | null>(null);
  const [listErr, setListErr] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  const orgId = typeof window === "undefined" ? null : currentOrgId();

  const loadInbox = useCallback(async () => {
    if (!orgId) return;
    try {
      const r = await MessagesApi.inbox(orgId);
      setInbox(r.data);
      setListErr(null);
    } catch (e) {
      setListErr(apiError(e, "Couldn't load your messages."));
    }
  }, [orgId]);

  // Props from the parent are often new objects each render; only react to
  // opening and to who we start with.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const startRef = useRef(startWith);
  startRef.current = startWith;
  const startKey = startWith?.username ?? "";
  useEffect(() => {
    if (!isOpen) return;
    if (startRef.current) {
      setOther(startRef.current);
      setView("thread");
    } else {
      setView("list");
      setOther(null);
    }
    loadInbox();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [isOpen, startKey, loadInbox]);

  // Keep the list fresh while it's showing.
  useEffect(() => {
    if (!isOpen || view !== "list") return;
    const id = setInterval(loadInbox, 15000);
    return () => clearInterval(id);
  }, [isOpen, view, loadInbox]);

  const open = (p: Person) => {
    setOther(p);
    setView("thread");
  };

  // On phones the keyboard covers the bottom of the page without resizing it.
  // Pin the dialog to the visible area so the message box sits above the
  // keyboard and nothing has to scroll the page to show it.
  const [vv, setVv] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const v = typeof window !== "undefined" ? window.visualViewport : null;
    if (!isOpen || !v) return;
    const update = () => setVv({ top: v.offsetTop, height: v.height });
    update();
    v.addEventListener("resize", update);
    v.addEventListener("scroll", update);
    return () => {
      v.removeEventListener("resize", update);
      v.removeEventListener("scroll", update);
    };
  }, [isOpen]);

  const shown = useMemo(() => {
    const t = filter.trim().toLowerCase();
    if (!inbox) return [];
    return t ? inbox.filter((c) => c.with.username.toLowerCase().includes(t) || (c.with.name ?? "").toLowerCase().includes(t)) : inbox;
  }, [inbox, filter]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-x-0 top-0 z-50 h-full overflow-hidden"
      style={vv ? { top: vv.top, height: vv.height } : undefined}
      role="dialog"
      aria-modal="true"
      aria-label="Messages"
    >
      <div className="absolute inset-0 bg-[var(--mk-ink)]/40" onClick={onClose} />
      <Window title="inbox://messages" className="absolute inset-x-2 bottom-2 top-16 flex flex-col sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-20 sm:h-[600px] sm:w-[420px]">
        {view === "thread" && other && orgId ? (
          <Thread
            orgId={orgId}
            other={other}
            onBack={() => {
              setView("list");
              loadInbox();
            }}
            onClose={onClose}
          />
        ) : view === "new" && orgId ? (
          <NewMessage orgId={orgId} onBack={() => setView("list")} onPick={open} />
        ) : (
          <>
            <div className="flex items-center gap-2 border-b border-[var(--mk-rule)] px-4 py-3">
              <MessageCircle className="h-4 w-4" />
              <h3 className="flex-1 font-bold tracking-[-0.03em]">Messages</h3>
              <button onClick={() => setView("new")} className={`${btn.primary} px-3 py-1.5 text-[13px]`}>
                <PenSquare className="h-3.5 w-3.5" /> New
              </button>
              <button onClick={onClose} aria-label="Close messages" className="grid h-8 w-8 place-items-center rounded-[4px] border border-[var(--mk-ink)] bg-white hover:bg-[var(--mk-indigo-soft)]">
                <X className="h-4 w-4" />
              </button>
            </div>
            {inbox && inbox.length > 4 && (
              <div className="border-b border-[var(--mk-rule)] p-3">
                <label className="relative block">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mk-ink-2)]" />
                  <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search conversations" className={`${field} py-2 pl-9 text-[14px]`} aria-label="Search conversations" />
                </label>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto">
              {listErr ? (
                <div className="space-y-3 px-4 py-8 text-center">
                  <p className="text-[13.5px] text-[var(--mk-ink-2)]">{listErr}</p>
                  <button onClick={loadInbox} className={`${btn.plain} px-3 py-1.5 text-[13px]`}>
                    Try again
                  </button>
                </div>
              ) : !inbox ? (
                [0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3 border-b border-[var(--mk-rule)] px-4 py-3">
                    <div className="h-10 w-10 animate-pulse rounded-[4px] bg-[var(--mk-paper)]" />
                    <div className="h-3.5 flex-1 animate-pulse rounded-[2px] bg-[var(--mk-paper)]" />
                  </div>
                ))
              ) : inbox.length === 0 ? (
                <div className="px-6 py-10 text-center">
                  <MessageCircle className="mx-auto mb-3 h-9 w-9 text-[var(--mk-rule)]" />
                  <p className="text-[14px] font-semibold tracking-tight">No messages yet</p>
                  <p className="mt-1 text-[12.5px] tracking-tight text-[var(--mk-ink-2)]">Message anyone in your workspace.</p>
                  <button onClick={() => setView("new")} className={`${btn.primary} mt-4 px-4 py-2 text-[13.5px]`}>
                    New message
                  </button>
                </div>
              ) : (
                shown.map((c) => (
                  <button
                    key={c.with.username}
                    onClick={() => open(c.with)}
                    className={`flex w-full items-center gap-3 border-b border-[var(--mk-rule)] px-4 py-3 text-left transition-colors hover:bg-[var(--mk-indigo-soft)] ${c.unread ? "bg-[var(--mk-indigo-soft)]/50" : ""}`}
                  >
                    <Avatar p={c.with} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={`truncate text-[14px] tracking-tight ${c.unread ? "font-bold" : "font-semibold"}`}>{display(c.with)}</span>
                        <span className={`${tag} ml-auto shrink-0`}>{timeAgo(c.lastMessage.at)}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className={`truncate text-[13px] tracking-tight ${c.unread ? "font-semibold text-[var(--mk-ink)]" : "text-[var(--mk-ink-2)]"}`}>
                          {c.lastMessage.fromMe ? "You: " : ""}
                          {c.lastMessage.content}
                        </span>
                        {c.unread > 0 && (
                          <span className="ml-auto grid h-5 min-w-5 shrink-0 place-items-center rounded-[3px] bg-[var(--mk-amber)] px-1 text-[11px] font-bold text-[var(--mk-ink)]" aria-label={`${c.unread} unread`}>
                            {c.unread}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </>
        )}
      </Window>
    </div>
  );
}

function Header({ title, onBack, onClose, person }: { title?: string; onBack: () => void; onClose?: () => void; person?: Person }) {
  return (
    <div className="flex items-center gap-2.5 border-b border-[var(--mk-rule)] px-3 py-2.5">
      <button onClick={onBack} aria-label="Back to conversations" className="grid h-8 w-8 place-items-center rounded-[4px] border border-[var(--mk-ink)] bg-white hover:bg-[var(--mk-indigo-soft)]">
        <ArrowLeft className="h-4 w-4" />
      </button>
      {person ? (
        <a href={`/profile/user?u=${encodeURIComponent(person.username)}`} className="flex min-w-0 flex-1 items-center gap-2.5 hover:underline">
          <Avatar p={person} size={32} />
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-bold tracking-tight">{display(person)}</span>
            <span className="block truncate text-[12px] text-[var(--mk-ink-2)]">@{person.username}</span>
          </span>
        </a>
      ) : (
        <h3 className="flex-1 font-bold tracking-[-0.03em]">{title}</h3>
      )}
      {onClose && (
        <button onClick={onClose} aria-label="Close messages" className="grid h-8 w-8 place-items-center rounded-[4px] border border-[var(--mk-ink)] bg-white hover:bg-[var(--mk-indigo-soft)]">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function NewMessage({ orgId, onBack, onPick }: { orgId: number; onBack: () => void; onPick: (p: Person) => void }) {
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<Member[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    MembersApi.list(orgId)
      .then((r) => setPeople(r.data.filter((m) => !m.isMe)))
      .catch((e) => setErr(apiError(e, "Couldn't load people.")));
  }, [orgId]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (people ?? []).filter((m) => !t || m.username.toLowerCase().includes(t) || (m.name ?? "").toLowerCase().includes(t)).slice(0, 50);
  }, [people, q]);
  return (
    <>
      <Header title="New message" onBack={onBack} />
      <div className="border-b border-[var(--mk-rule)] p-3">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mk-ink-2)]" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people in this workspace" className={`${field} py-2 pl-9 text-[14px]`} aria-label="Search people" />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {err ? (
          <p className="px-4 py-6 text-[13.5px] text-[var(--mk-ink-2)]">{err}</p>
        ) : !people ? (
          <p className="px-4 py-6 text-[13.5px] text-[var(--mk-ink-2)]">Loading…</p>
        ) : shown.length === 0 ? (
          <p className="px-4 py-6 text-[13.5px] text-[var(--mk-ink-2)]">{q ? `No one matches “${q}”.` : "No one else is in this workspace yet."}</p>
        ) : (
          shown.map((m) => (
            <button key={m.username} onClick={() => onPick(m)} className="flex w-full items-center gap-3 border-b border-[var(--mk-rule)] px-4 py-2.5 text-left hover:bg-[var(--mk-indigo-soft)]">
              <Avatar p={m} size={36} />
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold tracking-tight">{display(m)}</span>
                <span className="block truncate text-[12.5px] text-[var(--mk-ink-2)]">
                  @{m.username}
                  {m.role === "guest" ? " · guest" : ""}
                </span>
              </span>
            </button>
          ))
        )}
      </div>
    </>
  );
}

function Thread({ orgId, other, onBack, onClose }: { orgId: number; other: Person; onBack: () => void; onClose: () => void }) {
  const [person, setPerson] = useState<Person>(other);
  const [messages, setMessages] = useState<DirectMessage[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const atBottom = useRef(true);
  const scroller = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await MessagesApi.thread(orgId, other.username);
      setPerson(r.data.with);
      setMessages((prev) => {
        // keep older pages already loaded
        const older = (prev ?? []).filter((m) => !m.pending && r.data.messages.length && m.id < r.data.messages[0].id);
        const next = [...older, ...r.data.messages];
        // Polling every few seconds: keep the same list when nothing is new.
        const same =
          prev != null &&
          prev.length === next.length &&
          prev.every((m, i) => m.id === next[i].id && m.content === next[i].content && !m.pending);
        return same ? prev : next;
      });
      setHasMore((h) => h || r.data.hasMore);
      setErr(null);
      window.dispatchEvent(new Event(MESSAGES_READ));
    } catch (e) {
      setErr(apiError(e, "Couldn't load this conversation."));
    }
  }, [orgId, other.username]);

  useEffect(() => {
    setMessages(null);
    setHasMore(false);
    refresh();
    const id = setInterval(refresh, 5000);
    return () => clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    // Scroll only the message list. scrollIntoView also scrolls the page,
    // which on phones pushes the message box under the keyboard.
    const el = scroller.current;
    if (atBottom.current && el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  // When the keyboard opens the list gets shorter; stay on the newest message.
  useEffect(() => {
    const el = scroller.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (atBottom.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const older = async () => {
    if (!messages?.length) return;
    const r = await MessagesApi.thread(orgId, other.username, messages[0].id).catch(() => null);
    if (!r) return;
    atBottom.current = false;
    setMessages((prev) => [...r.data.messages, ...(prev ?? [])]);
    setHasMore(r.data.hasMore);
  };

  const send = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    const temp: DirectMessage = { id: -Date.now(), content, createdAt: new Date().toISOString(), fromMe: true, pending: true };
    atBottom.current = true;
    setMessages((prev) => [...(prev ?? []), temp]);
    setText("");
    try {
      const r = await MessagesApi.send(orgId, other.username, content);
      setMessages((prev) => (prev ?? []).map((m) => (m.id === temp.id ? r.data : m)));
    } catch (e) {
      setMessages((prev) => (prev ?? []).filter((m) => m.id !== temp.id));
      setText(content);
      toast.error(apiError(e, "Message not sent."));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Header person={person} onBack={onBack} onClose={onClose} />
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
        className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-[var(--mk-paper)] p-4"
      >
        {hasMore && (
          <div className="text-center">
            <button onClick={older} className={`${btn.plain} px-3 py-1 text-[12.5px]`}>
              Earlier messages
            </button>
          </div>
        )}
        {err && !messages ? (
          <div className="space-y-3 py-8 text-center">
            <p className="text-[13.5px] text-[var(--mk-ink-2)]">{err}</p>
            <button onClick={refresh} className={`${btn.plain} px-3 py-1.5 text-[13px]`}>
              Try again
            </button>
          </div>
        ) : !messages ? (
          <p className="py-8 text-center text-[13px] text-[var(--mk-ink-2)]">Loading…</p>
        ) : messages.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-[var(--mk-ink-2)]">Say hello to {display(person)}.</p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`flex ${m.fromMe ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-[5px] border border-[var(--mk-ink)] px-3 py-2 ${m.fromMe ? "bg-[var(--mk-indigo)] text-white" : "bg-white"} ${m.pending ? "opacity-60" : ""}`}>
                <p className="whitespace-pre-wrap break-words text-[14px] tracking-tight"><LinkifiedText text={m.content} onNavigate={onClose} /></p>
                <span className={`mt-0.5 block text-right text-[11px] ${m.fromMe ? "text-white/75" : "text-[var(--mk-ink-2)]"}`} title={new Date(m.createdAt).toLocaleString()}>
                  {m.pending ? "Sending…" : timeAgo(m.createdAt)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex items-end gap-2 border-t border-[var(--mk-ink)] p-3"
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          maxLength={4000}
          placeholder={`Message ${display(person)}`}
          aria-label="Message"
          className={`${field} max-h-32 min-h-[40px] flex-1 resize-none py-2 text-[14px]`}
        />
        <button type="submit" disabled={!text.trim() || sending} aria-label="Send message" className={`${btn.primary} h-10 w-10 shrink-0 disabled:cursor-not-allowed disabled:opacity-50`}>
          <Send className="h-4 w-4" />
        </button>
      </form>
    </>
  );
}
