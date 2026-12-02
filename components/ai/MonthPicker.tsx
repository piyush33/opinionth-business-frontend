"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { monthName, stepMonth, thisMonth } from "@/lib/ai/usage";

export default function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const atNow = month >= thisMonth();
  const arrow =
    "grid h-8 w-8 place-items-center rounded-[4px] border border-[var(--mk-ink)] bg-white hover:bg-[var(--mk-indigo-soft)] disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="flex items-center gap-2">
      <button type="button" className={arrow} onClick={() => onChange(stepMonth(month, -1))} aria-label="Previous month">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[9.5rem] text-center text-[14px] font-semibold tracking-tight">{monthName(month)}</span>
      <button type="button" className={arrow} disabled={atNow} onClick={() => onChange(stepMonth(month, 1))} aria-label="Next month">
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
