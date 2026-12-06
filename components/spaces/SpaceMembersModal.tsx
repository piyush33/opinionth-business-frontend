"use client";

// A space's people and its lock. Anyone in the space can add someone from
// the workspace or invite by email; the space's creator and workspace
// admins can lock or unlock it and remove people; anyone can leave.
import { useEffect, useMemo, useState } from "react";
import { Gavel, Lock, LogOut, Mail, Search, Unlock, UserMinus, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { btn, field, tag } from "@/components/app/ui";
import { InviteApi, MembersApi, SpaceApi, apiError, type Member, type SpaceAccess, type SpaceMember } from "@/utils/api";

const Avatar = ({ name, image }: { name: string; image: string | null }) => (
  <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo)] text-[13px] font-bold text-white">
    {image ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={image} alt="" className="h-full w-full object-cover" />
    ) : (
      name.charAt(0).toUpperCase()
    )}
  </span>
);

export default function SpaceMembersModal({
  orgId,
  layerId,
  spaceName,
  onClose,
  onChanged,
  onLeft,
}: {
  orgId: number;
  layerId: number;
  spaceName?: string;
  onClose: () => void;
  /** Lock state or members changed. */
  onChanged?: (access: SpaceAccess) => void;
  /** You left (and it's locked): leave the page. */
  onLeft?: () => void;
}) {
  const [access, setAccess] = useState<SpaceAccess | null>(null);
  const [members, setMembers] = useState<SpaceMember[] | null>(null);
  const [workspace, setWorkspace] = useState<Member[]>([]);
  const [q, setQ] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    try {
      const [a, m] = await Promise.all([SpaceApi.access(orgId, layerId), SpaceApi.members(orgId, layerId)]);
      setAccess(a.data);
      setMembers(m.data);
      onChanged?.(a.data);
    } catch (e) {
      setErr(apiError(e, "Couldn't load this space's members."));
    }
  };

  useEffect(() => {
    load();
    MembersApi.list(orgId).then((r) => setWorkspace(r.data)).catch(() => undefined);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, layerId]);

  const inSpace = useMemo(() => new Set((members ?? []).map((m) => m.username)), [members]);
  const candidates = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return workspace
      .filter((m) => !inSpace.has(m.username) && m.role !== "guest")
      .filter((m) => m.username.toLowerCase().includes(t) || (m.name ?? "").toLowerCase().includes(t))
      .slice(0, 6);
  }, [q, workspace, inSpace]);

  const run = async (key: string, fn: () => Promise<unknown>, done?: string) => {
    if (busy) return;
    setBusy(key);
    try {
      await fn();
      if (done) toast.success(done);
      await load();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(null);
    }
  };

  const me = (members ?? []).find((m) => m.isMe);

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto p-3 pt-20 sm:p-6 sm:pt-24" role="dialog" aria-modal="true" aria-label="Space members">
      <div className="fixed inset-0 bg-[var(--mk-ink)]/40" onClick={onClose} />
      <div className="mk-hard relative w-full max-w-lg rounded-[6px] bg-white">
        <div className="flex items-center gap-2 border-b border-[var(--mk-ink)] px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[16px] font-bold tracking-tight">Space members</h2>
            {spaceName && <p className="truncate text-[12.5px] text-[var(--mk-ink-2)]">{spaceName}</p>}
          </div>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-[4px] hover:bg-[var(--mk-indigo-soft)]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        {err ? (
          <p className="px-4 py-6 text-[13.5px] text-[var(--mk-amber)]">{err}</p>
        ) : !access || !members ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded-[4px] bg-[var(--mk-paper)]" />
            ))}
          </div>
        ) : (
          <>
            {/* Lock */}
            <div className="flex items-start gap-3 border-b border-[var(--mk-rule)] px-4 py-3">
              {access.isLocked ? <Lock className="mt-0.5 h-4 w-4 text-[var(--mk-amber)]" /> : <Unlock className="mt-0.5 h-4 w-4 text-[var(--mk-ink-2)]" />}
              <div className="min-w-0 flex-1 text-[13.5px] tracking-tight">
                <p className="font-semibold">{access.isLocked ? "Locked: only the people below can see it" : "Open to everyone in the workspace"}</p>
                <p className="text-[12.5px] text-[var(--mk-ink-2)]">
                  {access.isLocked ? "Cards here are hidden from feeds, search and profiles for everyone else." : "Lock it to keep it to its members. Everyone who has posted here stays in."}
                </p>
              </div>
              {access.canManage && (
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() =>
                    run("lock", () => SpaceApi.setLocked(orgId, layerId, !access.isLocked), access.isLocked ? "Space unlocked" : "Space locked")
                  }
                  className={`${btn.plain} shrink-0 px-3 py-1 text-[12.5px]`}
                >
                  {access.isLocked ? "Unlock" : "Lock"}
                </button>
              )}
            </div>

            {/* Add */}
            {access.canInvite && (
              <div className="space-y-2 border-b border-[var(--mk-rule)] px-4 py-3">
                <label className="relative block">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mk-ink-2)]" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add someone from the workspace…" className={`${field} py-2 pl-9 text-[13.5px]`} aria-label="Find someone in the workspace" />
                </label>
                {candidates.length > 0 && (
                  <ul className="rounded-[4px] border border-[var(--mk-rule)]">
                    {candidates.map((c) => (
                      <li key={c.username} className="flex items-center gap-2 border-b border-[var(--mk-rule)] px-2.5 py-2 last:border-0">
                        <Avatar name={c.name || c.username} image={c.image} />
                        <span className="min-w-0 flex-1 truncate text-[13.5px]">
                          <span className="font-semibold">{c.name || c.username}</span> <span className="text-[var(--mk-ink-2)]">@{c.username}</span>
                        </span>
                        <button type="button" disabled={!!busy} onClick={() => run(`add:${c.username}`, () => SpaceApi.add(orgId, layerId, c.username), `Added @${c.username}`).then(() => setQ(""))} className={`${btn.primary} px-2.5 py-1 text-[12.5px]`}>
                          <UserPlus className="h-3.5 w-3.5" /> Add
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const to = email.trim();
                    if (!/^\S+@\S+\.\S+$/.test(to)) return toast.error("Enter an email address");
                    run("email", () => InviteApi.createLayer(layerId, to), `Invite sent to ${to}`).then(() => setEmail(""));
                  }}
                  className="flex gap-2"
                >
                  <label className="relative block flex-1">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mk-ink-2)]" />
                    <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Or invite by email (joins as a guest)" className={`${field} py-2 pl-9 text-[13.5px]`} aria-label="Invite by email" />
                  </label>
                  <button type="submit" disabled={!!busy} className={`${btn.plain} px-3 text-[13px]`}>
                    Invite
                  </button>
                </form>
              </div>
            )}

            {/* Members */}
            <p className={`${tag} px-4 pt-3`}>{members.length} in this space</p>
            <ul className="max-h-[45vh] overflow-y-auto">
              {members.map((m) => (
                <li key={m.username} className="flex items-center gap-3 border-b border-[var(--mk-rule)] px-4 py-2.5 last:border-0">
                  <Avatar name={m.name || m.username} image={m.image} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold tracking-tight">
                      {m.name || m.username} {m.isMe && <span className="font-normal text-[var(--mk-ink-2)]">(you)</span>}
                    </span>
                    <span className="block truncate text-[12.5px] text-[var(--mk-ink-2)]">
                      @{m.username}
                      {m.isCreator ? " · created this space" : ""}
                      {m.orgRole === "guest" ? " · guest" : ""}
                    </span>
                  </span>
                  {(() => {
                    // The creator and workspace owners/admins always decide; others when named.
                    const always = m.isCreator || m.orgRole === "owner" || m.orgRole === "admin";
                    const decides = always || !!m.canDecide;
                    if (access.canManage && !always && m.orgRole !== "guest")
                      return (
                        <button
                          type="button"
                          disabled={!!busy}
                          aria-pressed={decides}
                          onClick={() =>
                            run(
                              `dec:${m.username}`,
                              () => SpaceApi.setDecider(orgId, layerId, m.username, !decides),
                              decides ? `@${m.username} no longer makes calls here` : `@${m.username} can now make the call on convergence points`,
                            )
                          }
                          title="Can close convergence points with a call, giving a reason"
                          className={`inline-flex shrink-0 items-center gap-1 rounded-[3px] border px-2 py-1 text-[11.5px] font-semibold tracking-tight transition-colors ${
                            decides ? "border-[var(--mk-ink)] bg-[var(--mk-ink)] text-white" : "border-[var(--mk-rule)] text-[var(--mk-ink-2)] hover:border-[var(--mk-ink)] hover:text-[var(--mk-ink)]"
                          }`}
                        >
                          <Gavel className="h-3 w-3" /> {decides ? "Decides" : "Can decide"}
                        </button>
                      );
                    return decides ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-[3px] border border-[var(--mk-rule)] px-2 py-1 text-[11.5px] font-semibold tracking-tight text-[var(--mk-ink-2)]" title={always ? "Space creators and workspace admins can always make the call" : "Can make the call on convergence points"}>
                        <Gavel className="h-3 w-3" /> Decides
                      </span>
                    ) : null;
                  })()}
                  {access.canManage && !m.isMe && (
                    <button type="button" disabled={!!busy} onClick={() => run(`rm:${m.username}`, () => SpaceApi.remove(orgId, layerId, m.username), `Removed @${m.username}`)} className="grid h-8 w-8 place-items-center rounded-[4px] text-[var(--mk-ink-2)] hover:bg-[var(--mk-indigo-soft)] hover:text-[var(--mk-ink)]" aria-label={`Remove @${m.username} from this space`} title="Remove from this space">
                      <UserMinus className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {me && (
              <div className="border-t border-[var(--mk-ink)] px-4 py-3">
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() =>
                    run("leave", () => SpaceApi.remove(orgId, layerId, me.username), "You left this space").then(() => {
                      if (access.isLocked) onLeft?.();
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--mk-ink-2)] hover:text-[var(--mk-amber)]"
                >
                  <LogOut className="h-3.5 w-3.5" /> Leave this space
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
