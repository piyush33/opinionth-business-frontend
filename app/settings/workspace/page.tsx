"use client";

// Workspace settings: who's in it and with what role, inviting people (with
// a role), pending invites, how people can join, and leaving. Owners and
// admins manage; everyone sees members and can leave.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, MailPlus, RotateCw, Trash2, UserMinus } from "lucide-react";
import { toast } from "sonner";
import StandardNav from "@/components/app/StandardNav";
import { PixelLabel, Window, btn, field, tag } from "@/components/app/ui";
import { InviteApi, MembersApi, apiError, type Member, type OrgSettings, type Role } from "@/utils/api";
import { readAuth } from "@/lib/ai/client";
import CategoriesSettings from "@/components/categories/CategoriesSettings";

type Invite = { id: number; email: string; role?: string | null; status: string; expiresAt: string; scope: string };
const ROLE_LABEL: Record<Role, string> = { owner: "Owner", admin: "Admin", member: "Member", guest: "Guest" };
const RANK: Record<Role, number> = { owner: 3, admin: 2, member: 1, guest: 0 };

export default function WorkspaceSettingsPage() {
  const router = useRouter();
  const [orgId, setOrgId] = useState<number | null>(null);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [settings, setSettings] = useState<OrgSettings | null>(null);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("member");
  const [name, setName] = useState("");
  const [policy, setPolicy] = useState<"invite" | "domain" | "open">("invite");
  const [domains, setDomains] = useState("");

  const me = useMemo(() => members?.find((m) => m.isMe), [members]);
  const canManage = !!me && RANK[me.role] >= RANK.admin;
  const isOwner = me?.role === "owner";

  const load = useCallback(async (id: number) => {
    try {
      const [m, st] = await Promise.all([MembersApi.list(id), MembersApi.settings(id)]);
      setMembers(m.data);
      setSettings(st.data);
      setName(st.data.name);
      setPolicy(st.data.joinPolicy as "invite" | "domain" | "open");
      setDomains((st.data.allowedDomains ?? []).join(", "));
      const mine = m.data.find((x) => x.isMe);
      if (mine && RANK[mine.role] >= RANK.admin) {
        const inv = await InviteApi.listOrg(id).catch(() => ({ data: [] }));
        setInvites((inv.data as Invite[]).filter((i) => i.status === "pending"));
      }
    } catch (e) {
      toast.error(apiError(e, "Couldn't load the workspace."));
    }
  }, []);

  useEffect(() => {
    const { orgId: id } = readAuth();
    if (!id) return void router.replace("/select-org");
    setOrgId(id);
    load(id);
  }, [load, router]);

  const run = async (key: string, fn: () => Promise<unknown>, ok?: string) => {
    if (busy || !orgId) return;
    setBusy(key);
    try {
      await fn();
      if (ok) toast.success(ok);
      await load(orgId);
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(null);
    }
  };

  const roleChoices = (m: Member): Role[] =>
    isOwner ? ["owner", "admin", "member", "guest"] : RANK[m.role] >= RANK.admin ? [m.role] : ["member", "guest"];

  const section = "px-4 py-4 sm:px-6";
  return (
    <div className="min-h-screen bg-[var(--mk-paper)]">
      <StandardNav active={null} />
      <main className="pt-[7.25rem] md:pt-16">
        <div className="mk-grid border-b border-[var(--mk-ink)] px-4 pb-6 pt-7 md:px-10">
          <PixelLabel>Workspace</PixelLabel>
          <h1 className="mk-display mt-3 text-[2rem] md:text-[2.6rem]">{settings?.name ?? "Workspace"}</h1>
          <p className="mt-1 text-[13.5px] tracking-tight text-[var(--mk-ink-2)]">
            {members ? `${members.length} member${members.length === 1 ? "" : "s"}` : "…"}
            {me ? ` · you're ${ROLE_LABEL[me.role].toLowerCase()}` : ""}
          </p>
        </div>

        <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
          {canManage && (
            <Window title="workspace://invite">
              <form
                className={`${section} flex flex-wrap items-end gap-2`}
                onSubmit={(e) => {
                  e.preventDefault();
                  const email = inviteEmail.trim();
                  if (!/^\S+@\S+\.\S+$/.test(email)) return void toast.error("Enter an email address");
                  run("invite", () => InviteApi.createOrg(orgId!, email, inviteRole), `Invite sent to ${email}`).then(() => setInviteEmail(""));
                }}
              >
                <label className="min-w-[14rem] flex-1">
                  <span className={tag}>Invite by email</span>
                  <input value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} type="email" placeholder="name@company.com" className={`${field} mt-1.5`} />
                </label>
                <label className="flex flex-col">
                  <span className={tag}>As</span>
                  <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as Role)} className={`${field} mt-1.5 !w-36 pr-8`}>
                    {(isOwner ? (["member", "admin", "owner", "guest"] as Role[]) : (["member", "guest"] as Role[])).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="submit" disabled={!!busy} className={`${btn.primary} px-4 py-2 text-[14px]`}>
                  <MailPlus className="h-4 w-4" /> Send invite
                </button>
              </form>
              {invites.length > 0 && (
                <ul className="border-t border-[var(--mk-rule)]">
                  {invites.map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center gap-2 border-b border-[var(--mk-rule)] px-4 py-2.5 text-[13.5px] last:border-0 sm:px-6">
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-semibold">{i.email}</span>
                        <span className="text-[var(--mk-ink-2)]"> · {i.scope === "layer" ? "space guest" : ROLE_LABEL[(i.role as Role) || "member"]} · expires {new Date(i.expiresAt).toLocaleDateString()}</span>
                      </span>
                      <button type="button" disabled={!!busy} onClick={() => run(`resend:${i.id}`, () => InviteApi.resend(i.id), "Invite sent again")} className={`${btn.plain} px-2.5 py-1 text-[12.5px]`}>
                        <RotateCw className="h-3.5 w-3.5" /> Resend
                      </button>
                      <button type="button" disabled={!!busy} onClick={() => run(`revoke:${i.id}`, () => InviteApi.revoke(i.id), "Invite cancelled")} className={`${btn.plain} px-2.5 py-1 text-[12.5px]`}>
                        <Trash2 className="h-3.5 w-3.5" /> Cancel
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Window>
          )}

          <Window title="workspace://members">
            {!members ? (
              <div className="space-y-2 p-4">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-11 animate-pulse rounded-[4px] bg-[var(--mk-paper)]" />
                ))}
              </div>
            ) : (
              <ul>
                {members.map((m) => {
                  const choices = roleChoices(m);
                  const editable = canManage && !m.isMe && choices.length > 1;
                  const removable = canManage && !m.isMe && (isOwner || RANK[m.role] < RANK.admin);
                  return (
                    <li key={m.username} className="flex flex-wrap items-center gap-3 border-b border-[var(--mk-rule)] px-4 py-3 last:border-0 sm:px-6">
                      <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo)] text-[13px] font-bold text-white">
                        {m.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.image} alt="" className="h-full w-full object-cover" />
                        ) : (
                          (m.name || m.username).charAt(0).toUpperCase()
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold tracking-tight">
                          {m.name || m.username} {m.isMe && <span className="font-normal text-[var(--mk-ink-2)]">(you)</span>}
                        </span>
                        <span className="block truncate text-[12.5px] text-[var(--mk-ink-2)]">@{m.username}</span>
                      </span>
                      {editable ? (
                        <select
                          value={m.role}
                          disabled={!!busy}
                          onChange={(e) => run(`role:${m.username}`, () => MembersApi.setRole(orgId!, m.username, e.target.value as Role), `@${m.username} is now ${ROLE_LABEL[e.target.value as Role].toLowerCase()}`)}
                          className={`${field} !w-32 py-1 pr-8 text-[13px]`}
                          aria-label={`Role for @${m.username}`}
                        >
                          {choices.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABEL[r]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={`${tag} rounded-[3px] border border-[var(--mk-rule)] px-2 py-1`}>{ROLE_LABEL[m.role]}</span>
                      )}
                      {removable && (
                        <button
                          type="button"
                          disabled={!!busy}
                          onClick={() => {
                            if (window.confirm(`Remove @${m.username} from ${settings?.name}? Their cards stay.`))
                              run(`rm:${m.username}`, () => MembersApi.remove(orgId!, m.username), `Removed @${m.username}`);
                          }}
                          className="grid h-8 w-8 place-items-center rounded-[4px] text-[var(--mk-ink-2)] hover:bg-[var(--mk-indigo-soft)] hover:text-[var(--mk-ink)]"
                          aria-label={`Remove @${m.username} from the workspace`}
                        >
                          <UserMinus className="h-4 w-4" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Window>

          {settings && (
            <Window title="workspace://general">
              <form
                className={`${section} space-y-4`}
                onSubmit={(e) => {
                  e.preventDefault();
                  run(
                    "settings",
                    () => MembersApi.updateSettings(orgId!, { name: name.trim(), joinPolicy: policy, allowedDomains: domains.split(/[\s,]+/).filter(Boolean) }),
                    "Workspace saved",
                  );
                }}
              >
                <label className="block">
                  <span className={tag}>Name</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} disabled={!canManage} className={`${field} mt-1.5`} maxLength={80} />
                </label>
                <fieldset disabled={!canManage}>
                  <span className={tag}>Who can join</span>
                  <div className="mt-1.5 space-y-1.5 text-[14px]">
                    {[
                      ["invite", "Only people who are invited"],
                      ["domain", "Anyone with a confirmed email at these company domains"],
                      ["open", "Anyone with a Collabrr account and the workspace link"],
                    ].map(([v, label]) => (
                      <label key={v} className="flex items-center gap-2">
                        <input type="radio" name="policy" checked={policy === v} onChange={() => setPolicy(v as typeof policy)} /> {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {policy === "domain" && (
                  <label className="block">
                    <span className={tag}>Company domains</span>
                    <input value={domains} onChange={(e) => setDomains(e.target.value)} disabled={!canManage} placeholder="acme.com, acme.co.uk" className={`${field} mt-1.5`} />
                  </label>
                )}
                {canManage && (
                  <button type="submit" disabled={!!busy} className={`${btn.primary} px-4 py-2 text-[14px]`}>
                    Save
                  </button>
                )}
              </form>
            </Window>
          )}

          {me && orgId && <CategoriesSettings orgId={orgId} me={{ username: me.username, role: me.role }} />}

          {me && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-dashed border-[#b6b8c2] bg-white px-4 py-3">
              <p className="text-[13.5px] tracking-tight text-[var(--mk-ink-2)]">Leaving removes you from {settings?.name} and its spaces. Your cards stay.</p>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => {
                  if (!window.confirm(`Leave ${settings?.name}?`)) return;
                  setBusy("leave");
                  MembersApi.leave(orgId!)
                    .then(() => {
                      toast.success("You left the workspace");
                      localStorage.removeItem("activeOrg");
                      router.replace("/select-org");
                    })
                    .catch((e) => toast.error(apiError(e)))
                    .finally(() => setBusy(null));
                }}
                className={`${btn.plain} px-3 py-1.5 text-[13px]`}
              >
                <LogOut className="h-3.5 w-3.5" /> Leave workspace
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
