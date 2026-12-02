"use client";

// A workspace's AI usage for a month, in what it's billed: the allowance,
// spend by feature, by member and by day. Owners and admins only.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import StandardNav from "@/components/app/StandardNav";
import MonthPicker from "@/components/ai/MonthPicker";
import { PixelLabel, Window, tag } from "@/components/app/ui";
import { featureLabel, money, monthName, orgUsage, thisMonth, UsageError, type OrgUsage, type UsageRow } from "@/lib/ai/usage";

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-[5px] border border-[var(--mk-ink)] bg-white p-4 shadow-[2px_2px_0_var(--mk-ink)]">
      <p className={tag}>{label}</p>
      <p className="mt-1 text-[26px] font-bold tabular-nums tracking-[-0.03em]">{value}</p>
      {sub && <p className="mt-0.5 text-[12.5px] text-[var(--mk-ink-2)]">{sub}</p>}
    </div>
  );
}

function Table({ title, rows, name }: { title: string; rows: (UsageRow & { key: string })[]; name: (k: string) => string }) {
  const max = Math.max(...rows.map((r) => r.billedUsd), 0.000001);
  return (
    <Window title={title}>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-[13.5px] text-[var(--mk-ink-2)]">Nothing this month.</p>
      ) : (
        <table className="w-full text-[13.5px] tracking-tight">
          <thead>
            <tr className="border-b border-[var(--mk-rule)] text-left">
              <th className={`${tag} px-4 py-2 font-semibold`}>Name</th>
              <th className={`${tag} px-2 py-2 text-right font-semibold`}>Uses</th>
              <th className={`${tag} px-4 py-2 text-right font-semibold`}>Billed</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-b border-[var(--mk-rule)] last:border-0">
                <td className="px-4 py-2.5">
                  <span className="block">{name(r.key)}</span>
                  <span className="mt-1 block h-1.5 bg-[var(--mk-indigo)]" style={{ width: `${Math.max(2, (r.billedUsd / max) * 100)}%` }} />
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums text-[var(--mk-ink-2)]">
                  {r.calls}
                  {r.images ? ` · ${r.images} img` : ""}
                </td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{money(r.billedUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Window>
  );
}

export default function AiUsagePage() {
  const router = useRouter();
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState<OrgUsage | null>(null);
  const [err, setErr] = useState<{ status: number; msg: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    setLoading(true);
    orgUsage(month)
      .then((d) => live && (setData(d), setErr(null)))
      .catch((e) => {
        if (!live) return;
        if (e instanceof UsageError && e.status === 401) return router.replace("/login");
        setErr({ status: e instanceof UsageError ? e.status : 0, msg: e instanceof Error ? e.message : "Couldn't load usage." });
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [month, router]);

  const a = data?.allowance;
  const days = data?.byDay ?? [];
  const dayMax = Math.max(...days.map((d) => d.billedUsd), 0.000001);

  return (
    <div className="min-h-screen bg-[var(--mk-paper)]">
      <StandardNav active={null} />
      <main className="pt-16">
        <div className="mk-grid border-b border-[var(--mk-ink)]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-4 px-4 py-8">
            <div>
              <PixelLabel>WORKSPACE</PixelLabel>
              <h1 className="mk-display mt-2 text-[34px] md:text-[42px]">AI usage</h1>
              <p className="mt-1 max-w-xl text-[14.5px] tracking-tight text-[var(--mk-ink-2)]">
                What your workspace used this month across Write with AI, summaries, suggestions, Ask AI and more. Amounts are in USD, before tax.
              </p>
            </div>
            <MonthPicker month={month} onChange={setMonth} />
          </div>
        </div>

        <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
          {err ? (
            <div className="rounded-[5px] border border-dashed border-[#b6b8c2] bg-white px-5 py-8 text-center">
              <p className="text-[15px] font-semibold tracking-tight">
                {err.status === 403 ? "Only workspace owners and admins can see AI usage." : "Couldn't load AI usage."}
              </p>
              {err.status !== 403 && <p className="mt-1 text-[13.5px] text-[var(--mk-ink-2)]">{err.msg}</p>}
            </div>
          ) : loading && !data ? (
            <div className="grid gap-4 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-[5px] border border-[var(--mk-rule)] bg-white" />
              ))}
            </div>
          ) : data ? (
            <div className={`space-y-6 transition-opacity ${loading ? "opacity-60" : ""}`}>
              <div className="grid gap-4 sm:grid-cols-3">
                <Stat label={`Billed in ${monthName(data.month)}`} value={money(data.totals.billedUsd)} sub={a ? `of ${money(data.plan.monthlyAllowanceUsd ?? 0)} included` : undefined} />
                <Stat label="AI actions" value={data.totals.calls.toLocaleString()} sub={`${data.totals.tokens.toLocaleString()} tokens`} />
                <Stat label="Images made" value={data.totals.images.toLocaleString()} />
              </div>

              {a && (
                <div className="rounded-[5px] border border-[var(--mk-ink)] bg-white p-4 shadow-[2px_2px_0_var(--mk-ink)]">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[14px] font-semibold tracking-tight">
                      Monthly allowance · {money(a.usedUsd)} of {money(data.plan.monthlyAllowanceUsd ?? 0)} used
                    </p>
                    <p className="text-[12.5px] text-[var(--mk-ink-2)]">
                      {a.overageUsd > 0
                        ? data.plan.hardCap
                          ? "Used up: AI is paused until next month."
                          : `${money(a.overageUsd)} over, billed as overage.`
                        : `${money(a.remainingUsd)} left`}
                    </p>
                  </div>
                  <div className="mt-2 h-2.5 bg-[var(--mk-rule)]">
                    <div className={`h-full ${a.pct >= 100 ? "bg-[var(--mk-amber)]" : "bg-[var(--mk-indigo)]"}`} style={{ width: `${Math.min(100, a.pct)}%` }} />
                  </div>
                </div>
              )}

              <Window title="usage://by-day">
                {days.length === 0 ? (
                  <p className="px-4 py-6 text-[13.5px] text-[var(--mk-ink-2)]">
                    <Sparkles className="mr-1 inline h-3.5 w-3.5 text-[var(--mk-indigo)]" />
                    No AI usage in {monthName(data.month)}.
                  </p>
                ) : (
                  <div className="flex h-40 items-end gap-[3px] px-4 pb-3 pt-5" role="img" aria-label="Billed per day">
                    {days.map((d) => (
                      <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end">
                        <div className="bg-[var(--mk-indigo)] transition-colors group-hover:bg-[var(--mk-indigo-deep)]" style={{ height: `${Math.max(3, (d.billedUsd / dayMax) * 100)}%` }} />
                        <span className="pointer-events-none absolute -top-5 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-[3px] bg-[var(--mk-ink)] px-1.5 py-0.5 text-[11px] text-white group-hover:block">
                          {d.day.slice(5)} · {money(d.billedUsd)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Window>

              <div className="grid gap-6 md:grid-cols-2">
                <Table title="usage://by-feature" rows={data.byFeature.map((f) => ({ ...f, key: f.feature }))} name={featureLabel} />
                <Table title="usage://by-member" rows={data.byMember.map((m) => ({ ...m, key: m.username ?? "" }))} name={(k) => (k ? `@${k}` : "Workspace (automatic)")} />
              </div>
              <p className="text-[12px] text-[var(--mk-ink-2)]">
                Includes automatic work for your spaces, like keeping space topics up to date. Figures update within a minute of each use.
              </p>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
