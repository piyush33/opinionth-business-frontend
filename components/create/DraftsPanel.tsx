"use client";

// The drafts folder on the create page: every card you started and haven't
// posted, newest first. Pick one to keep building it, or start a new card.
import { useEffect, useState } from "react";
import { FileText, Plus, Trash2, X } from "lucide-react";
import { ago, deleteDraft, listDrafts, placeLabel, type DraftSummary } from "@/lib/createDraft";

export default function DraftsPanel({
  open,
  onClose,
  currentId,
  onOpen,
  onNew,
  onCount,
}: {
  open: boolean;
  onClose: () => void;
  currentId: string | null;
  onOpen: (id: string) => void;
  onNew: () => void;
  onCount?: (n: number) => void;
}) {
  const [drafts, setDrafts] = useState<DraftSummary[] | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let live = true;
    setDrafts(null);
    listDrafts().then((d) => {
      if (!live) return;
      setDrafts(d);
      onCount?.(d.length);
    });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      live = false;
      window.removeEventListener("keydown", onKey);
    };
     
  }, [open]);

  if (!open) return null;

  const remove = async (id: string) => {
    setConfirming(null);
    const next = (drafts ?? []).filter((d) => d.id !== id);
    setDrafts(next);
    onCount?.(next.length);
    await deleteDraft(id);
  };

  return (
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/30" onClick={onClose} role="dialog" aria-modal aria-label="Drafts">
      <aside
        className="flex h-full w-full max-w-[26rem] flex-col border-l border-[var(--mk-ink)] bg-white shadow-[-4px_0_0_var(--mk-ink)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-[var(--mk-ink)] px-4 py-3">
          <FileText className="h-4 w-4 text-[var(--mk-indigo)]" />
          <span className="flex-1 text-[15px] font-bold tracking-tight">Drafts</span>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-[4px] hover:bg-[var(--mk-indigo-soft)]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="border-b border-[var(--mk-rule)] px-4 py-3">
          <button
            type="button"
            onClick={onNew}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[var(--mk-ink)] px-3 py-2 text-[13.5px] font-semibold shadow-[2px_2px_0_var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]"
          >
            <Plus className="h-4 w-4" /> New card
          </button>
          <p className="mt-2 text-[12px] leading-snug text-[var(--mk-ink-2)]">Everything you write here saves as you go. Pick a draft to keep building it.</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {drafts === null ? (
            <p className="px-4 py-6 text-[13px] text-[var(--mk-ink-2)]">Loading…</p>
          ) : drafts.length === 0 ? (
            <p className="px-4 py-6 text-[13px] text-[var(--mk-ink-2)]">No drafts yet. Start writing, or use Save as draft, and they show up here.</p>
          ) : (
            <ul className="divide-y divide-[var(--mk-rule)]">
              {drafts.map((d) => {
                const current = d.id === currentId;
                return (
                  <li key={d.id} className={`group relative ${current ? "bg-[var(--mk-indigo-soft)]" : "hover:bg-[var(--mk-paper)]"}`}>
                    <button type="button" onClick={() => (current ? onClose() : onOpen(d.id))} className="block w-full px-4 py-3 pr-12 text-left">
                      <span className="line-clamp-1 text-[14px] font-semibold tracking-tight">{d.title || "Untitled"}</span>
                      {d.snippet && <span className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-[var(--mk-ink-2)]">{d.snippet}</span>}
                      <span className="mt-1 block text-[11.5px] text-[#8a8ea0]">
                        {placeLabel(d.place)} · {ago(d.updatedAt)}
                        {current ? " · open now" : ""}
                      </span>
                    </button>
                    {confirming === d.id ? (
                      <span className="absolute right-3 top-3 flex items-center gap-2 rounded-[4px] border border-[var(--mk-ink)] bg-white px-2 py-1 text-[12px] font-semibold">
                        Delete?
                        <button type="button" onClick={() => remove(d.id)} className="text-[var(--mk-amber,#b45309)] hover:underline">
                          Yes
                        </button>
                        <button type="button" onClick={() => setConfirming(null)} className="text-[var(--mk-ink-2)] hover:underline">
                          No
                        </button>
                      </span>
                    ) : (
                      !current && (
                        <button
                          type="button"
                          onClick={() => setConfirming(d.id)}
                          className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-[4px] text-[var(--mk-ink-2)] opacity-60 hover:bg-white hover:text-[var(--mk-ink)] hover:opacity-100 group-hover:opacity-100"
                          aria-label={`Delete draft ${d.title || "Untitled"}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
