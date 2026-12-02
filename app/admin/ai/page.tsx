"use client";

// Platform admins: every org's AI cost to us, what we bill, the margin, and
// each org's plan (markup, monthly allowance, hard cap), editable in place.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check } from "lucide-react";
import AppNav from "@/components/app/AppNav";
import MonthPicker from "@/components/ai/MonthPicker";
import { PixelLabel, Window, btn, field, tag } from "@/components/app/ui";
import { exactMoney, money, platformUsage, savePlan, thisMonth, UsageError, type PlatformUsage, type Plan } from "@/lib/ai/usage";

type Row = PlatformUsage["orgs"][number];

function PlanEditor({ row, onSaved }: { row: Row; onSaved: (p: Plan) => void }) {
  const [markup, setMarkup] = useState(String(row.plan.markup));
  const [allowance, setAllowance] = useState(row.plan.monthlyAllowanceUsd == null ? "" : String(row.plan.monthlyAllowanceUsd));
  const [hardCap, setHardCap] = useState(row.plan.hardCap);
  const [state, setState] = useState<"idle" | "saving" | "saved" | string>("idle");
  if (row.orgId == null) return <span className="text-[12px] text-[var(--mk-ink-2)]">Calls with no workspace. Check the logs.</span>;
  const save = async () => {
    const m = Number(markup);
    if (!(m > 0)) return setState("Markup must be above 0");
    if (allowance !== "" && !(Number(allowance) >= 0)) return setState("Allowance must be 0 or more");
    setState("saving");
    try {
      const p = await savePlan(row.orgId!, { markup: m, monthlyAllowanceUsd: allowance === "" ? null : Number(allowance), hardCap });
      onSaved(p);
      setState("saved");
    } catch (e) {
      setState(e instanceof Error ? e.message : "Couldn't save");
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1 text-[12px]">
        ×<input value={markup} onChange={(e) => (setMarkup(e.target.value), setState("idle"))} inputMode="decimal" className={`${field} !w-16 py-1 text-[13px]`} aria-label="Markup" />
      </label>
      <label className="flex items-center gap-1 text-[12px]">
        $<input value={allowance} onChange={(e) => (setAllowance(e.target.value), setState("idle"))} inputMode="decimal" placeholder="none" className={`${field} !w-20 py-1 text-[13px]`} aria-label="Monthly allowance (USD)" />
        /mo
      </label>
      <label className="flex items-center gap-1 text-[12px]">
        <input type="checkbox" checked={hardCap} onChange={(e) => (setHardCap(e.target.checked), setState("idle"))} /> stop at allowance
      </label>
      <button type="button" onClick={save} disabled={state === "saving"} className={`${btn.plain} px-2.5 py-1 text-[12.5px]`}>
        {state === "saved" ? <Check className="h-3.5 w-3.5" /> : null}
        {state === "saving" ? "Saving…" : state === "saved" ? "Saved" : "Save"}
      </button>
      {state !== "idle" && state !== "saving" && state !== "saved" && <span className="text-[12px] text-[var(--mk-amber)]">{state}</span>}
    </div>
  );
}

export default function AdminAiPage() {
  const router = useRouter();
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState<PlatformUsage | null>(null);
  const [err, setErr] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    platformUsage(month)
      .then((d) => live && (setData(d), setErr(null)))
      .catch((e) => {
        if (!live) return;
        if (e instanceof UsageError && e.status === 401) return router.replace("/login");
        setErr(e instanceof UsageError ? e.status : 0);
      });
    return () => {
      live = false;
    };
  }, [month, router]);

  const margin = data ? data.billedUsd - data.costUsd : 0;
  return (
    <div className="min-h-screen bg-[var(--mk-paper)]">
      <AppNav active={null} />
      <main className="pt-16">
        <div className="mk-grid border-b border-[var(--mk-ink)]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4 px-4 py-8">
            <div>
              <PixelLabel>PLATFORM</PixelLabel>
              <h1 className="mk-display mt-2 text-[34px] md:text-[42px]">AI cost and billing</h1>
              <p className="mt-1 max-w-2xl text-[14.5px] tracking-tight text-[var(--mk-ink-2)]">
                Our cost at Google&apos;s list prices, what each workspace is billed (cost × markup, for work people asked for), and each workspace&apos;s plan.
              </p>
            </div>
            <MonthPicker month={month} onChange={setMonth} />
          </div>
        </div>
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
          {err != null ? (
            <p className="rounded-[5px] border border-dashed border-[#b6b8c2] bg-white px-5 py-8 text-center text-[15px] font-semibold">
              {err === 403 ? "This page is for platform admins." : "Couldn't load AI cost."}
            </p>
          ) : !data ? (
            <div className="h-24 animate-pulse rounded-[5px] border border-[var(--mk-rule)] bg-white" />
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  ["Our cost", data.costUsd],
                  ["Billed", data.billedUsd],
                  ["Margin", margin],
                ].map(([l, v]) => (
                  <div key={l as string} className="rounded-[5px] border border-[var(--mk-ink)] bg-white p-4 shadow-[2px_2px_0_var(--mk-ink)]">
                    <p className={tag}>{l}</p>
                    <p className="mt-1 text-[26px] font-bold tabular-nums tracking-[-0.03em]">{money(v as number)}</p>
                    <p className="text-[12px] tabular-nums text-[var(--mk-ink-2)]">{exactMoney(v as number)}</p>
                  </div>
                ))}
              </div>
              <Window title="billing://workspaces">
                {data.orgs.length === 0 ? (
                  <p className="px-4 py-6 text-[13.5px] text-[var(--mk-ink-2)]">No AI usage this month.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] text-[13.5px] tracking-tight">
                      <thead>
                        <tr className="border-b border-[var(--mk-rule)] text-left">
                          {["Workspace", "Calls", "Cost", "Billed", "Margin", "Plan"].map((h, i) => (
                            <th key={h} className={`${tag} px-4 py-2 font-semibold ${i > 0 && i < 5 ? "text-right" : ""}`}>
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.orgs.map((o) => (
                          <tr key={o.orgId ?? "none"} className="border-b border-[var(--mk-rule)] align-top last:border-0">
                            <td className="px-4 py-3">
                              <span className="font-semibold">{o.name}</span>
                              {o.orgId != null && <span className="ml-1 text-[12px] text-[var(--mk-ink-2)]">#{o.orgId}</span>}
                              {o.unpricedCalls > 0 && (
                                <span className="mt-1 flex items-center gap-1 text-[11.5px] text-[var(--mk-amber)]" title="These calls used a model whose price is an estimate. Set AI_PRICES_JSON to fix.">
                                  <AlertTriangle className="h-3 w-3" /> {o.unpricedCalls} at estimated prices
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">{o.calls}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{exactMoney(o.costUsd)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{exactMoney(o.billedUsd)}</td>
                            <td className={`px-4 py-3 text-right tabular-nums ${o.marginUsd < 0 ? "text-[var(--mk-amber)]" : ""}`}>{exactMoney(o.marginUsd)}</td>
                            <td className="px-4 py-3">
                              <PlanEditor
                                row={o}
                                onSaved={(p) =>
                                  setData((d) => d && { ...d, orgs: d.orgs.map((x) => (x.orgId === o.orgId ? { ...x, plan: p } : x)) })
                                }
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Window>
              <p className="text-[12px] text-[var(--mk-ink-2)]">
                Billed amounts use each workspace&apos;s current markup. Background upkeep (space topics) is cost only. Free tiers (e.g. Google Search grounding) aren&apos;t deducted, so cost is an upper bound.
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
