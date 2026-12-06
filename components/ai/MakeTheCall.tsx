"use client";
// A decider closes a convergence point: pick a position (or defer) and say
// why. If fewer than half the space has voted, it asks once before calling
// it, so evidence gets a chance first without blocking the call.
import { useState } from "react";
import { Gavel } from "lucide-react";
import { btn, tag } from "@/components/app/ui";
import type { ConvergePoint } from "@/lib/ai/useConvergence";

export default function MakeTheCall({
  point,
  voted,
  eligible,
  counts,
  onSubmit,
  onCancel,
}: {
  point: ConvergePoint;
  voted: number;
  eligible: number;
  counts: number[];
  /** Resolves to an error message, or null when the call is made. */
  onSubmit: (position: number | null, reason: string) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [choice, setChoice] = useState<number | "defer" | null>(null);
  const [reason, setReason] = useState("");
  const [nudge, setNudge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const lowTurnout = eligible > 0 && voted * 2 < eligible;
  const ready = choice !== null && reason.trim().length >= 3;

  const submit = async () => {
    setBusy(true);
    setErr(null);
    const e = await onSubmit(choice === "defer" ? null : (choice as number), reason.trim());
    setBusy(false);
    if (e) {
      setErr(e);
      setNudge(false);
    }
  };

  return (
    <div className="mt-4 rounded-[5px] border border-[var(--mk-ink)] bg-[var(--mk-paper)] p-3.5 sm:p-4" role="group" aria-label="Make the call">
      <p className="flex items-center gap-1.5 text-[14px] font-bold tracking-tight">
        <Gavel className="h-4 w-4 text-[var(--mk-indigo)]" /> Make the call
      </p>
      <p className="mt-0.5 text-[12.5px] leading-snug text-[var(--mk-ink-2)]">
        You answer for this decision. It closes the point now; the vote stays on the record and everyone in it is told.
      </p>

      <div className="mt-3 grid gap-2" role="radiogroup" aria-label="Your call">
        {point.positions.map((p, k) => (
          <label
            key={k}
            className={`flex cursor-pointer items-start gap-2.5 rounded-[4px] border bg-white px-3 py-2 transition-colors ${
              choice === k ? "border-[var(--mk-indigo)] shadow-[2px_2px_0_var(--mk-indigo)]" : "border-[var(--mk-rule)] hover:border-[var(--mk-ink-2)]"
            }`}
          >
            <input type="radio" name={`call-${point.id}`} checked={choice === k} onChange={() => setChoice(k)} className="mt-1 accent-[var(--mk-indigo)]" />
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold leading-snug tracking-tight">{p.stance}</span>
              <span className="block text-[12px] text-[var(--mk-ink-2)]">
                {counts[k] ?? 0} vote{(counts[k] ?? 0) === 1 ? "" : "s"}
              </span>
            </span>
          </label>
        ))}
        <label
          className={`flex cursor-pointer items-center gap-2.5 rounded-[4px] border border-dashed bg-white px-3 py-2 transition-colors ${
            choice === "defer" ? "border-[var(--mk-amber)] shadow-[2px_2px_0_var(--mk-amber)]" : "border-[var(--mk-rule)] hover:border-[var(--mk-ink-2)]"
          }`}
        >
          <input type="radio" name={`call-${point.id}`} checked={choice === "defer"} onChange={() => setChoice("defer")} className="accent-[var(--mk-amber)]" />
          <span className="text-[13.5px] font-semibold tracking-tight">None of these / defer</span>
        </label>
      </div>

      <label className="mt-3 block">
        <span className={tag}>Why (required)</span>
        <textarea
          id={`call-reason-${point.id}`}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={500}
          rows={2}
          placeholder="One line on why, e.g. the pilot date is fixed, so returns can wait a sprint."
          className="mt-1 w-full resize-none rounded-[4px] border border-[var(--mk-ink)] bg-white px-3 py-2 text-[13.5px] tracking-tight focus:shadow-[2px_2px_0_var(--mk-indigo)] focus:outline-none"
        />
      </label>

      {nudge ? (
        <div className="mt-3 rounded-[4px] border border-[var(--mk-amber)] bg-[var(--mk-amber-soft)] p-3" role="alertdialog" aria-label="Few votes so far">
          <p className="text-[13.5px] font-semibold tracking-tight">
            Only {voted} of {eligible} {voted === 1 ? "has" : "have"} weighed in. Call it now?
          </p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-[var(--mk-ink-2)]">
            The people closest to the evidence haven&rsquo;t all been heard. Waiting costs a little time; a wrong call costs more.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button type="button" onClick={submit} disabled={busy} className={`${btn.primary} px-3 py-1.5 text-[13px]`}>
              {busy ? "Calling it…" : "Call it now"}
            </button>
            <button type="button" onClick={() => setNudge(false)} className={`${btn.plain} px-3 py-1.5 text-[13px]`}>
              Wait for votes
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!ready || busy}
            onClick={() => (lowTurnout ? setNudge(true) : submit())}
            className={`${btn.primary} px-3.5 py-2 text-[13.5px] disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <Gavel className="h-4 w-4" /> {busy ? "Calling it…" : "Make the call"}
          </button>
          <button type="button" onClick={onCancel} className={`${btn.plain} px-3 py-2 text-[13.5px]`}>
            Cancel
          </button>
          <span className="text-[12px] text-[var(--mk-ink-2)]">
            {voted} of {eligible} have voted
          </span>
        </div>
      )}
      {err && <p className="mt-2 text-[12.5px] text-[var(--mk-amber)]" role="alert">{err}</p>}
    </div>
  );
}
