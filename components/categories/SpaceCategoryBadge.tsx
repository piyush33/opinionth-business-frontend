"use client";
// The space's category, as a badge that opens "Move to category": the space
// and all its cards go to the chosen category (server checks who may).
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, FolderInput } from "lucide-react";
import { toast } from "sonner";
import { tag } from "@/components/app/ui";
import { CategoriesApi, categoryError, toUiCategory, useCategories, type OrgCategory } from "@/lib/categories";

export default function SpaceCategoryBadge({
  orgId,
  layerId,
  current,
  onMoved,
}: {
  orgId: number | null;
  layerId: number | null;
  /** The category id the space shows under. */
  current: string;
  onMoved: (c: OrgCategory) => void;
}) {
  const cats = useCategories();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  // The menu is drawn over the page (the header box clips what overflows it):
  // under the badge, or above it when there isn't room below.
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; maxH: number } | null>(null)
  const info = toUiCategory(cats.info(current));
  const Icon = info.icon;

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = box.current?.getBoundingClientRect();
      if (!r) return;
      const W = 288, gap = 6, margin = 8;
      const left = Math.max(margin, Math.min(r.left, window.innerWidth - W - margin));
      const below = window.innerHeight - r.bottom - gap - margin;
      const above = r.top - gap - margin;
      if (below >= 260 || below >= above) setPos({ left, top: r.bottom + gap, maxH: below });
      else setPos({ left, bottom: window.innerHeight - r.top + gap, maxH: above });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && !menu.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const move = async (c: OrgCategory) => {
    if (!orgId || !layerId || c.id === current) return setOpen(false);
    setBusy(c.id);
    try {
      const r = await CategoriesApi.moveSpace(orgId, layerId, c.id);
      onMoved(r.data.category);
      void cats.refresh();
      toast.success(`Moved this space to ${r.data.category.name}`, { description: "Its cards moved with it." });
      setOpen(false);
    } catch (e) {
      toast.error(categoryError(e, "Couldn't move the space."));
    } finally {
      setBusy(null);
    }
  };

  const canMove = !!orgId && !!layerId && !cats.fallback;
  const shown = cats.categories.filter((c) => !q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => canMove && setOpen((o) => !o)}
        disabled={!canMove}
        aria-haspopup="menu"
        aria-expanded={open}
        title={canMove ? "Move this space to another category" : info.name}
        className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--mk-ink)] bg-white px-2 py-1 text-[13px] font-semibold tracking-tight transition-colors enabled:hover:bg-[var(--mk-indigo-soft)] disabled:cursor-default"
      >
        <span className={`grid h-4 w-4 place-items-center rounded-[3px] ${info.bgColor}`}>
          <Icon className={`h-3 w-3 ${info.color}`} />
        </span>
        {info.name}
        {canMove && <ChevronDown className="h-3.5 w-3.5 text-[var(--mk-ink-2)]" />}
      </button>
      {open && pos && createPortal(
        <div
          ref={menu}
          role="menu"
          className="mk-hard-sm fixed z-[70] flex w-72 flex-col overflow-hidden rounded-[5px] bg-white"
          style={{ left: pos.left, top: pos.top, bottom: pos.bottom, maxHeight: Math.max(180, pos.maxH) }}
        >
          <div className="border-b border-[var(--mk-rule)] px-3 py-2">
            <p className={`${tag} mb-1.5 flex items-center gap-1.5`}>
              <FolderInput className="h-3.5 w-3.5" /> Move this space to
            </p>
            <input
              id="move-space-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search categories"
              aria-label="Search categories"
              className="w-full rounded-[3px] border border-[var(--mk-rule)] px-2 py-1 text-[13px] outline-none focus:border-[var(--mk-ink)]"
              autoFocus
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto py-1">
            {shown.map((c) => {
              const u = toUiCategory(c);
              const I = u.icon;
              const here = c.id === current;
              return (
                <button
                  key={c.id}
                  role="menuitemradio"
                  aria-checked={here}
                  disabled={!!busy}
                  onClick={() => move(c)}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13.5px] tracking-tight transition-colors hover:bg-[var(--mk-indigo-soft)] disabled:opacity-60"
                >
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-[3px] ${u.bgColor}`}>
                    <I className={`h-3.5 w-3.5 ${u.color}`} />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  {busy === c.id ? <span className="text-[11px] text-[var(--mk-ink-2)]">Moving…</span> : here ? <Check className="h-4 w-4 text-[var(--mk-indigo)]" /> : null}
                </button>
              );
            })}
            {!shown.length && <p className="px-3 py-3 text-[13px] text-[var(--mk-ink-2)]">No category matches.</p>}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
