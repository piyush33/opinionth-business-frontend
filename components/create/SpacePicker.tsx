"use client";

// Choose where a card goes: any space you can see, or a new one.
import { useEffect, useMemo, useState } from "react";
import { Layers, Lock, Plus, Search, X } from "lucide-react";
import type { PostableSpace } from "@/lib/feed";
import { ago } from "@/lib/createDraft";

export default function SpacePicker({
  open,
  onClose,
  spaces,
  currentLayerId,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  /** null while loading. */
  spaces: PostableSpace[] | null;
  currentLayerId: number | null;
  /** A space, or null to start a new space. */
  onPick: (s: PostableSpace | null) => void;
}) {
  const [q, setQ] = useState("");
  useEffect(() => {
    if (!open) return;
    setQ("");
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return (spaces ?? []).filter((s) => words.every((w) => s.label.toLowerCase().includes(w)));
  }, [spaces, q]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-start justify-center bg-black/30 px-4 pt-[12vh]" onClick={onClose} role="dialog" aria-modal aria-label="Choose a space">
      <div className="flex max-h-[70vh] w-full max-w-lg flex-col overflow-hidden rounded-[6px] border border-[var(--mk-ink)] bg-white shadow-[4px_4px_0_var(--mk-ink)]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-[var(--mk-ink)] px-3 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--mk-ink-2)]" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find a space…"
            className="min-w-0 flex-1 bg-transparent text-[14.5px] tracking-tight outline-none placeholder:text-[#8a8ea0]"
            style={{ outline: "none" }}
          />
          <button type="button" onClick={onClose} className="grid h-7 w-7 place-items-center rounded-[4px] hover:bg-[var(--mk-indigo-soft)]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <button
            type="button"
            onClick={() => onPick(null)}
            className={`flex w-full items-center gap-3 border-b border-[var(--mk-rule)] px-4 py-3 text-left hover:bg-[var(--mk-indigo-soft)] ${currentLayerId == null ? "bg-[var(--mk-indigo-soft)]" : ""}`}
          >
            <Plus className="h-4 w-4 shrink-0 text-[var(--mk-indigo)]" />
            <span className="flex-1">
              <span className="block text-[14px] font-semibold tracking-tight">Start a new space</span>
              <span className="block text-[12px] text-[var(--mk-ink-2)]">This card opens it.</span>
            </span>
          </button>
          {spaces === null ? (
            <p className="px-4 py-5 text-[13px] text-[var(--mk-ink-2)]">Loading spaces…</p>
          ) : !shown.length ? (
            <p className="px-4 py-5 text-[13px] text-[var(--mk-ink-2)]">{spaces.length ? "No space matches." : "No spaces to show yet."}</p>
          ) : (
            <ul className="divide-y divide-[var(--mk-rule)]">
              {shown.map((s) => (
                <li key={s.layerId}>
                  <button
                    type="button"
                    onClick={() => onPick(s)}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-[var(--mk-indigo-soft)] ${s.layerId === currentLayerId ? "bg-[var(--mk-indigo-soft)]" : ""}`}
                  >
                    <Layers className="h-4 w-4 shrink-0 text-[var(--mk-indigo)]" />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1 text-[14px] font-semibold tracking-tight">{s.label}</span>
                      <span className="block text-[12px] text-[var(--mk-ink-2)]">
                        {s.cardCount} card{s.cardCount === 1 ? "" : "s"} · active {ago(s.lastActivity)}
                        {s.layerId === currentLayerId ? " · current" : ""}
                      </span>
                    </span>
                    {s.locked && <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--mk-ink-2)]" aria-label="Locked space" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
