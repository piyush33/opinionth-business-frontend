// app/select-org/page.tsx
"use client";

// Pick a workspace, join one at your company (with a confirmed email), or
// start a new one. Also reachable from Settings → Switch workspace.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { AccountApi, OrgApi, apiError, type Membership, type OrgSummary } from "@/utils/api";
import { PixelLabel, Window, btn, field, tag } from "@/components/app/ui";

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

export default function SelectOrgPage() {
  const [list, setList] = useState<Membership[]>([]);
  const [suggested, setSuggested] = useState<OrgSummary[]>([]);
  const [verified, setVerified] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const run = async () => {
      const raw = localStorage.getItem("profileUser");
      if (!raw) return router.push("/login");
      try {
        setActiveId(JSON.parse(localStorage.getItem("activeOrg") || "null")?.id ?? null);
      } catch {
        /* none */
      }
      const user = JSON.parse(raw);
      const [{ data }, me, disc] = await Promise.all([
        OrgApi.membershipsForUser(user.username),
        AccountApi.me().catch(() => null),
        OrgApi.discoverByEmail("").catch(() => ({ data: [] as OrgSummary[] })),
      ]);
      setList(data);
      setVerified(me ? me.data.emailVerified : null);
      const mine = new Set((data as Membership[]).map((m) => m.organization.id));
      setSuggested((disc.data as OrgSummary[]).filter((o) => !mine.has(o.id)));
      setCreating((data as Membership[]).length === 0);
      setLoading(false);
    };
    run().catch(() => setLoading(false));
  }, [router]);

  const go = (org: OrgSummary) => {
    localStorage.setItem("activeOrg", JSON.stringify(org));
    router.push(`/explore`);
  };

  const join = async (org: OrgSummary) => {
    setBusy(true);
    try {
      await OrgApi.join(org.id);
      go(org);
    } catch (e) {
      toast.error(apiError(e, "Couldn't join that workspace."));
    } finally {
      setBusy(false);
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    setBusy(true);
    try {
      const { data } = await OrgApi.createOrg({ name: n, slug: `${slugify(n) || "team"}-${Math.random().toString(36).slice(2, 6)}`, joinPolicy: "invite" });
      toast.success(`${n} is ready`);
      go({ id: data.id, name: data.name, slug: data.slug });
    } catch (err) {
      toast.error(apiError(err, "Couldn't create the workspace."));
    } finally {
      setBusy(false);
    }
  };

  if (loading)
    return (
      <div className="mk-grid min-h-screen bg-[var(--mk-paper)] p-6 tracking-tight text-[var(--mk-ink-2)]">
        Loading workspaces…
      </div>
    );

  return (
    <div className="mk-grid flex min-h-screen items-center justify-center bg-[var(--mk-paper)] p-6 text-[var(--mk-ink)]">
      <Window title="workspaces://select" className="w-full max-w-md">
        <div className="p-6">
          <PixelLabel className="mb-2">WORKSPACES</PixelLabel>
          <h1 className="mk-display mb-4 text-[1.6rem] text-[var(--mk-ink)]">
            {list.length ? "Choose a workspace" : "Get started"}
          </h1>
          <div className="space-y-2">
            {list.map((m) => (
              <button
                key={m.organization.id}
                onClick={() => go(m.organization)}
                className="mk-lift w-full rounded-[4px] border border-[var(--mk-ink)] bg-white px-4 py-3 text-left transition-colors hover:bg-[var(--mk-indigo-soft)]"
              >
                <div className="flex items-center gap-2 font-semibold tracking-tight text-[var(--mk-ink)]">
                  {m.organization.name}
                  {m.organization.id === activeId && <span className={`${tag} rounded-[3px] bg-[var(--mk-indigo-soft)] px-1.5 py-0.5`}>Current</span>}
                </div>
                <div className={`mt-0.5 ${tag}`}>
                  {m.organization.slug} • {m.role}
                </div>
              </button>
            ))}
          </div>

          {suggested.length > 0 && (
            <div className="mt-5">
              <p className={tag}>At your company</p>
              <div className="mt-2 space-y-2">
                {suggested.map((o) => (
                  <div key={o.id} className="flex items-center gap-3 rounded-[4px] border border-dashed border-[var(--mk-ink)] bg-white px-4 py-3">
                    <span className="min-w-0 flex-1 truncate font-semibold tracking-tight">{o.name}</span>
                    <button type="button" disabled={busy} onClick={() => join(o)} className={`${btn.primary} px-3 py-1 text-[13px]`}>
                      Join
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {verified === false && (
            <p className="mt-4 text-[12.5px] tracking-tight text-[var(--mk-ink-2)]">
              Confirm your email to see workspaces at your company.{" "}
              <button
                type="button"
                onClick={() =>
                  AccountApi.sendVerification()
                    .then(() => toast.success("Check your inbox for the confirmation link"))
                    .catch((e) => toast.error(apiError(e)))
                }
                className="font-semibold text-[var(--mk-indigo)] hover:underline"
              >
                Send the link again
              </button>
            </p>
          )}

          <div className="mt-5 border-t border-[var(--mk-rule)] pt-4">
            {creating ? (
              <form onSubmit={create} className="space-y-2">
                <label className="block">
                  <span className={tag}>New workspace</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your team or company name" className={`${field} mt-1.5`} maxLength={80} autoFocus />
                </label>
                <button type="submit" disabled={busy || !name.trim()} className={`${btn.primary} w-full px-4 py-2 text-[14px]`}>
                  {busy ? "Creating…" : "Create workspace"}
                </button>
                <p className="text-[12.5px] tracking-tight text-[var(--mk-ink-2)]">Or ask a colleague to invite you to theirs.</p>
              </form>
            ) : (
              <button type="button" onClick={() => setCreating(true)} className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--mk-indigo)] hover:underline">
                <Plus className="h-4 w-4" /> Create a new workspace
              </button>
            )}
          </div>
        </div>
      </Window>
    </div>
  );
}
