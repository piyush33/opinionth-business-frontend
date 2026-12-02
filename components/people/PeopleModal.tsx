"use client";

// Followers or following of a profile, from the server. Each person shows
// how they relate to you (Follows you) with Follow / Follow back / Following
// (hover: Unfollow). On your own Followers list you can also remove someone.
// Counts on the profile update through onChange.
import { useEffect, useState } from "react";
import { UserMinus, X } from "lucide-react";
import { toast } from "sonner";
import { btn, tag } from "@/components/app/ui";
import { follow, listPeople, removeFollower, unfollow, type Person } from "@/lib/follow";

export default function PeopleModal({
  open,
  onClose,
  username,
  which,
  own,
  onOpenProfile,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  /** Whose list. */
  username: string;
  which: "followers" | "following";
  /** It's your own profile (allows removing followers). */
  own: boolean;
  onOpenProfile: (username: string) => void;
  /** Something changed: refresh counts. */
  onChange?: () => void;
}) {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPeople(null);
    setErr(null);
    listPeople(username, which).then(setPeople).catch((e) => setErr(e.message));
  }, [open, username, which]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);

  if (!open) return null;

  const act = async (p: Person, kind: "follow" | "unfollow" | "remove") => {
    if (busy) return;
    setBusy(p.username);
    try {
      if (kind === "follow") await follow(p.username);
      else if (kind === "unfollow") await unfollow(p.username);
      else await removeFollower(username, p.username);
      setPeople((list) =>
        kind === "remove"
          ? (list ?? []).filter((x) => x.username !== p.username)
          : (list ?? []).map((x) => (x.username === p.username ? { ...x, iFollow: kind === "follow" } : x)),
      );
      // Unfollowing from your own Following list takes them off it.
      if (kind === "unfollow" && own && which === "following")
        setPeople((list) => (list ?? []).filter((x) => x.username !== p.username));
      onChange?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const title = which === "followers" ? "Followers" : "Following";
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto p-3 pt-20 sm:p-6 sm:pt-24" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-[var(--mk-ink)]/40" onClick={onClose} />
      <div className="mk-hard relative w-full max-w-md rounded-[6px] bg-white">
        <div className="flex items-center gap-2 border-b border-[var(--mk-ink)] px-4 py-3">
          <h2 className="flex-1 text-[16px] font-bold tracking-tight">
            {title} {people && <span className="tabular-nums text-[var(--mk-ink-2)]">{people.length}</span>}
          </h2>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-[4px] hover:bg-[var(--mk-indigo-soft)]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[65vh] overflow-y-auto">
          {err ? (
            <p className="px-4 py-6 text-[13.5px] text-[var(--mk-amber)]">{err}</p>
          ) : !people ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-[4px] bg-[var(--mk-paper)]" />
              ))}
            </div>
          ) : people.length === 0 ? (
            <p className="px-4 py-8 text-center text-[14px] text-[var(--mk-ink-2)]">
              {which === "followers" ? (own ? "No one follows you yet." : "No followers yet.") : own ? "You don't follow anyone yet." : "Not following anyone yet."}
            </p>
          ) : (
            <ul>
              {people.map((p) => (
                <li key={p.username} className="flex items-center gap-3 border-b border-[var(--mk-rule)] px-4 py-3 last:border-0">
                  <button type="button" onClick={() => onOpenProfile(p.username)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo)] text-[14px] font-bold text-white">
                      {p.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.image} alt="" className="h-full w-full object-cover" />
                      ) : (
                        (p.name || p.username).charAt(0).toUpperCase()
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold tracking-tight hover:text-[var(--mk-indigo)]">{p.name || p.username}</span>
                      <span className="flex items-center gap-1.5 truncate text-[12.5px] text-[var(--mk-ink-2)]">
                        @{p.username}
                        {p.followsMe && !p.isMe && <span className={`${tag} rounded-[3px] bg-[var(--mk-paper)] px-1.5 py-0.5`}>Follows you</span>}
                      </span>
                    </span>
                  </button>
                  {p.isMe ? (
                    <span className={tag}>You</span>
                  ) : (
                    <div className="flex shrink-0 items-center gap-1.5">
                      {p.iFollow ? (
                        <button
                          type="button"
                          disabled={busy === p.username}
                          onClick={() => act(p, "unfollow")}
                          className={`${btn.plain} group/f px-3 py-1 text-[12.5px]`}
                          aria-label={`Unfollow @${p.username}`}
                        >
                          <span className="group-hover/f:hidden">Following</span>
                          <span className="hidden group-hover/f:inline">Unfollow</span>
                        </button>
                      ) : (
                        <button type="button" disabled={busy === p.username} onClick={() => act(p, "follow")} className={`${btn.primary} px-3 py-1 text-[12.5px]`}>
                          {p.followsMe ? "Follow back" : "Follow"}
                        </button>
                      )}
                      {own && which === "followers" && (
                        <button
                          type="button"
                          disabled={busy === p.username}
                          onClick={() => act(p, "remove")}
                          title={`Remove @${p.username} from your followers`}
                          aria-label={`Remove @${p.username} from your followers`}
                          className="grid h-8 w-8 place-items-center rounded-[4px] text-[var(--mk-ink-2)] hover:bg-[var(--mk-indigo-soft)] hover:text-[var(--mk-ink)]"
                        >
                          <UserMinus className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
