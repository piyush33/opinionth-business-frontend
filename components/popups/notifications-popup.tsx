"use client";

// Updates: likes, reposts, comments, replies, mentions, new followers and
// being added to a space. Opening marks them read (new ones stay
// highlighted until you close it). Each one links to what it's about.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AtSign, Bell, Gavel, Heart, Layers, MessageCircle, Repeat2, Reply, UserPlus, X } from "lucide-react";
import { Window, btn, tag } from "@/components/app/ui";
import { NotificationsApi, apiError, type NotificationItem } from "@/utils/api";
import { currentOrgId, currentUser, timeAgo } from "@/lib/session";

interface NotificationsPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onAllRead?: () => void;
}

const KIND: Record<string, { icon: typeof Bell; tone: string; verb: (n: NotificationItem) => string }> = {
  liked: { icon: Heart, tone: "bg-[var(--mk-amber-soft)]", verb: () => "liked your card" },
  reposted: { icon: Repeat2, tone: "bg-[var(--mk-cyan-soft)]", verb: () => "reposted your card" },
  commented: { icon: MessageCircle, tone: "bg-[var(--mk-indigo-soft)]", verb: () => "commented on your card" },
  replied: { icon: Reply, tone: "bg-[var(--mk-indigo-soft)]", verb: () => "replied to your comment" },
  mentioned: { icon: AtSign, tone: "bg-[var(--mk-indigo-soft)]", verb: () => "mentioned you" },
  followed: { icon: UserPlus, tone: "bg-[var(--mk-green-soft)]", verb: () => "started following you" },
  space_added: {
    icon: Layers,
    tone: "bg-[var(--mk-green-soft)]",
    verb: (n) => (n.space?.topic ? `added you to “${n.space.topic}”` : "added you to a space"),
  },
  converge_decided: {
    icon: Gavel,
    tone: "bg-[var(--mk-indigo-soft)]",
    verb: (n) => (n.space?.topic ? `made the call in “${n.space.topic}”` : "made the call on a point you weighed in on"),
  },
};

const hrefFor = (n: NotificationItem) => {
  if (n.type === "followed" && n.actor) return `/profile/user?u=${encodeURIComponent(n.actor.username)}`;
  if ((n.type === "space_added" || n.type === "converge_decided") && n.space?.cardId) return `/event/${n.space.cardId}`;
  if (n.card) return `/card/${n.card.id}`;
  if (n.actor) return `/profile/user?u=${encodeURIComponent(n.actor.username)}`;
  return "#";
};

export default function NotificationsPopup({ isOpen, onClose, onAllRead }: NotificationsPopupProps) {
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const allRead = useRef(onAllRead);
  allRead.current = onAllRead;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const load = useCallback(async () => {
    const orgId = currentOrgId();
    const me = currentUser();
    if (!orgId || !me) return setErr("Sign in and pick a workspace to see updates.");
    setErr(null);
    try {
      const r = await NotificationsApi.list(orgId, me.username);
      setItems(r.data);
      setMore(r.data.length === 30);
      if (r.data.some((n) => !n.read)) {
        await NotificationsApi.markAllRead(orgId, me.username).catch(() => undefined);
      }
      allRead.current?.();
    } catch (e) {
      setErr(apiError(e, "Couldn't load your updates."));
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setItems(null);
    load();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [isOpen, load]);

  const loadMore = async () => {
    const orgId = currentOrgId();
    const me = currentUser();
    if (!orgId || !me || !items?.length) return;
    setLoadingMore(true);
    try {
      const r = await NotificationsApi.list(orgId, me.username, items[items.length - 1].id);
      setItems((prev) => [...(prev ?? []), ...r.data]);
      setMore(r.data.length === 30);
    } catch {
      /* keep what we have */
    } finally {
      setLoadingMore(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true" aria-label="Updates">
      <div className="absolute inset-0 bg-[var(--mk-ink)]/40" onClick={onClose} />
      <Window title="notifications://all" className="absolute inset-x-2 top-16 flex max-h-[calc(100vh-5rem)] flex-col sm:inset-x-auto sm:right-4 sm:top-20 sm:max-h-[600px] sm:w-[380px]">
        <div className="flex items-center justify-between border-b border-[var(--mk-rule)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4" />
            <h3 className="font-bold tracking-[-0.03em]">Updates</h3>
          </div>
          <button onClick={onClose} aria-label="Close notifications" className="grid h-8 w-8 place-items-center rounded-[4px] border border-[var(--mk-ink)] bg-white hover:bg-[var(--mk-indigo-soft)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {err ? (
            <div className="space-y-3 px-4 py-8 text-center">
              <p className="text-[13.5px] text-[var(--mk-ink-2)]">{err}</p>
              <button onClick={load} className={`${btn.plain} px-3 py-1.5 text-[13px]`}>
                Try again
              </button>
            </div>
          ) : !items ? (
            [0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 border-b border-[var(--mk-rule)] px-4 py-3">
                <div className="h-10 w-10 animate-pulse rounded-[4px] bg-[var(--mk-paper)]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-3/4 animate-pulse rounded-[2px] bg-[var(--mk-paper)]" />
                  <div className="h-3 w-1/2 animate-pulse rounded-[2px] bg-[var(--mk-paper)]" />
                </div>
              </div>
            ))
          ) : items.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <Bell className="mx-auto mb-3 h-9 w-9 text-[var(--mk-rule)]" />
              <p className="text-[14px] font-semibold tracking-tight">No updates yet</p>
              <p className="mt-1 text-[12.5px] tracking-tight text-[var(--mk-ink-2)]">Likes, comments, mentions and new followers show up here.</p>
            </div>
          ) : (
            <>
              {items.map((n) => {
                const k = KIND[n.type] ?? { icon: Bell, tone: "bg-white", verb: () => "sent you an update" };
                const Icon = k.icon;
                const who = n.actor?.name || n.actor?.username || "Someone";
                return (
                  <Link
                    key={n.id}
                    href={hrefFor(n)}
                    onClick={onClose}
                    className={`flex items-start gap-3 border-b border-[var(--mk-rule)] px-4 py-3 transition-colors hover:bg-[var(--mk-indigo-soft)] ${n.read ? "" : "bg-[var(--mk-indigo-soft)]/50"}`}
                  >
                    <span className="relative shrink-0">
                      <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo)] text-[13px] font-bold text-white">
                        {n.actor?.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={n.actor.image} alt="" className="h-full w-full object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />
                        ) : (
                          who.charAt(0).toUpperCase()
                        )}
                      </span>
                      <span className={`absolute -bottom-1 -right-1 rounded-[3px] border border-[var(--mk-ink)] p-0.5 ${k.tone}`}>
                        <Icon className="h-3 w-3" />
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] leading-snug tracking-tight">
                        <span className="font-semibold">{who}</span> {k.verb(n)}
                      </span>
                      {n.card?.title && n.type !== "space_added" && n.type !== "converge_decided" && <span className="mt-0.5 block truncate text-[12.5px] text-[var(--mk-ink-2)]">{n.card.title}</span>}
                      {n.snippet && n.type !== "mentioned" && <span className="mt-0.5 line-clamp-2 block text-[12.5px] italic text-[var(--mk-ink-2)]">“{n.snippet}”</span>}
                      {n.snippet && n.type === "mentioned" && !n.card?.title && <span className="mt-0.5 line-clamp-2 block text-[12.5px] text-[var(--mk-ink-2)]">{n.snippet}</span>}
                    </span>
                    <span className={`${tag} shrink-0`}>{timeAgo(n.createdAt)}</span>
                  </Link>
                );
              })}
              {more && (
                <div className="p-3 text-center">
                  <button onClick={loadMore} disabled={loadingMore} className={`${btn.plain} px-3 py-1.5 text-[13px]`}>
                    {loadingMore ? "Loading…" : "Older updates"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </Window>
    </div>
  );
}
