"use client";
// Workspace settings → Categories: the shared list of shelves for spaces.
// Members add categories; the person who added one (or an admin) edits it;
// owners and admins reorder, archive, merge, delete and set how its cards
// are staged. Every change refreshes the list app-wide.
import { useState } from "react";
import { Archive, ArrowDown, ArrowUp, GitMerge, GripVertical, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Window, btn, field, tag } from "@/components/app/ui";
import CategoryForm, { type CategoryDraft } from "@/components/categories/CategoryForm";
import { CategoriesApi, categoryError, toUiCategory, useCategories, type OrgCategory } from "@/lib/categories";

type Role = "owner" | "admin" | "member" | "guest";

export default function CategoriesSettings({ orgId, me }: { orgId: number; me: { username: string; role: Role } }) {
  const cats = useCategories();
  const isAdmin = me.role === "owner" || me.role === "admin";
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<string | null>(null); // slug, or "new"
  const [merging, setMerging] = useState<string | null>(null);
  const [mergeInto, setMergeInto] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);

  const active = cats.all.filter((c) => !c.archived);
  const archived = cats.all.filter((c) => c.archived);
  const canEdit = (c: OrgCategory) => isAdmin || c.createdBy === me.username;

  const run = async (key: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(key);
    setErr(null);
    try {
      await fn();
      await cats.refresh();
      toast.success(done);
      return true;
    } catch (e) {
      const m = categoryError(e, "That didn't work. Try again.");
      setErr(m);
      toast.error(m);
      return false;
    } finally {
      setBusy(null);
    }
  };

  const save = async (c: OrgCategory | null, d: CategoryDraft) => {
    const body = { name: d.name, description: d.description, icon: d.icon, color: d.color, ...(isAdmin ? { phaseModel: d.phaseModel } : {}) };
    const ok = c
      ? await run(`edit:${c.id}`, () => CategoriesApi.update(orgId, c.id, body), `Saved ${d.name}`)
      : await run("new", () => CategoriesApi.create(orgId, body), `Added ${d.name} for everyone`);
    if (ok) setEditing(null);
  };

  const reorder = (from: number, to: number) => {
    if (from === to || to < 0 || to >= active.length) return;
    const next = [...active];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    void run("order", () => CategoriesApi.reorder(orgId, next.map((c) => c.id)), "Order saved");
  };

  const row = (c: OrgCategory, i: number) => {
    const u = toUiCategory(c);
    const Icon = u.icon;
    if (editing === c.id)
      return (
        <li key={c.id} className="border-b border-[var(--mk-rule)] bg-[var(--mk-paper)] px-4 py-4 last:border-b-0">
          <CategoryForm
            initial={c}
            canSetPhaseModel={isAdmin}
            submitLabel="Save"
            busy={busy === `edit:${c.id}`}
            error={err}
            onSubmit={(d) => save(c, d)}
            onCancel={() => setEditing(null)}
          />
        </li>
      );
    const empty = !c.cards && !c.spaces;
    return (
      <li
        key={c.id}
        draggable={isAdmin && !c.archived && !busy}
        onDragStart={() => setDragFrom(i)}
        onDragOver={(e) => isAdmin && !c.archived && dragFrom !== null && e.preventDefault()}
        onDrop={() => {
          if (dragFrom !== null) reorder(dragFrom, i);
          setDragFrom(null);
        }}
        onDragEnd={() => setDragFrom(null)}
        className={`border-b border-[var(--mk-rule)] px-4 py-3 last:border-b-0 ${dragFrom === i ? "opacity-50" : ""}`}
      >
        <div className="flex items-start gap-3">
          {isAdmin && !c.archived && <GripVertical className="mt-2 h-4 w-4 shrink-0 cursor-grab text-[var(--mk-ink-2)]" aria-hidden />}
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[4px] ${u.bgColor}`}>
            <Icon className={`h-4 w-4 ${u.color}`} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14.5px] font-semibold tracking-tight">
              {c.name}
              {c.phaseModel === "roadmap" && <span className={`${tag} rounded-[3px] border border-[var(--mk-rule)] px-1.5`}>Roadmap stages</span>}
              {c.archived && <span className={`${tag} rounded-[3px] border border-[var(--mk-rule)] px-1.5`}>Archived</span>}
            </p>
            {c.description && <p className="mt-0.5 text-[13px] leading-snug text-[var(--mk-ink-2)]">{c.description}</p>}
            <p className="mt-1 text-[12px] tabular-nums text-[var(--mk-ink-2)]">
              {c.spaces ?? 0} space{c.spaces === 1 ? "" : "s"} · {c.cards ?? 0} card{c.cards === 1 ? "" : "s"}
              {c.createdBy ? ` · added by @${c.createdBy}` : ""}
            </p>

            {merging === c.id && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-paper)] p-2.5">
                <span className="text-[13px] tracking-tight">Move its spaces and cards into</span>
                <select
                  id={`merge-into-${c.id}`}
                  value={mergeInto}
                  onChange={(e) => setMergeInto(e.target.value)}
                  aria-label="Merge into"
                  className={`${field} w-auto py-1 text-[13px]`}
                >
                  <option value="">Choose a category</option>
                  {active.filter((o) => o.id !== c.id).map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!mergeInto || !!busy}
                  onClick={async () => {
                    const into = active.find((o) => o.id === mergeInto);
                    if (await run(`merge:${c.id}`, () => CategoriesApi.merge(orgId, c.id, mergeInto), `Merged ${c.name} into ${into?.name}`)) setMerging(null);
                  }}
                  className={`${btn.primary} px-3 py-1 text-[13px] disabled:opacity-50`}
                >
                  {busy === `merge:${c.id}` ? "Merging…" : `Merge and remove ${c.name}`}
                </button>
                <button type="button" onClick={() => setMerging(null)} className={`${btn.plain} px-3 py-1 text-[13px]`}>
                  Cancel
                </button>
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
            {isAdmin && !c.archived && (
              <>
                <button type="button" onClick={() => reorder(i, i - 1)} disabled={i === 0 || !!busy} className={iconBtn} aria-label={`Move ${c.name} up`} title="Move up">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => reorder(i, i + 1)} disabled={i === active.length - 1 || !!busy} className={iconBtn} aria-label={`Move ${c.name} down`} title="Move down">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </>
            )}
            {canEdit(c) && !c.archived && (
              <button type="button" onClick={() => { setEditing(c.id); setErr(null); }} className={iconBtn} aria-label={`Edit ${c.name}`} title="Edit">
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
            {isAdmin && !c.archived && active.length > 1 && (
              <button type="button" onClick={() => { setMerging(c.id); setMergeInto(""); }} className={iconBtn} aria-label={`Merge ${c.name} into another category`} title="Merge into another">
                <GitMerge className="h-3.5 w-3.5" />
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                disabled={!!busy}
                onClick={() =>
                  run(`arch:${c.id}`, () => CategoriesApi.update(orgId, c.id, { archived: !c.archived }), c.archived ? `Restored ${c.name}` : `Archived ${c.name}`)
                }
                className={iconBtn}
                aria-label={c.archived ? `Restore ${c.name}` : `Archive ${c.name}`}
                title={c.archived ? "Restore" : "Archive: hide from pickers, keep its spaces"}
              >
                {c.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
              </button>
            )}
            {isAdmin && empty && (
              <button
                type="button"
                disabled={!!busy}
                onClick={() => run(`del:${c.id}`, () => CategoriesApi.remove(orgId, c.id), `Deleted ${c.name}`)}
                className={iconBtn}
                aria-label={`Delete ${c.name}`}
                title="Delete (nothing uses it)"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </li>
    );
  };

  return (
    <Window title="workspace://categories">
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-[60ch]">
            <p className="text-[15px] font-bold tracking-tight">Categories</p>
            <p className="mt-0.5 text-[13px] leading-snug text-[var(--mk-ink-2)]">
              Shelves for spaces. Everyone in the workspace sees the same list, in this order, on Explore and when creating a card. A space and its cards always sit in one category.
              {isAdmin ? " Drag or use the arrows to reorder." : ""}
            </p>
          </div>
          {me.role !== "guest" && editing !== "new" && !cats.fallback && (
            <button type="button" onClick={() => { setEditing("new"); setErr(null); }} className={`${btn.primary} px-3 py-1.5 text-[13.5px]`}>
              <Plus className="h-3.5 w-3.5" /> New category
            </button>
          )}
        </div>

        {cats.fallback && (
          <p className="rounded-[4px] border border-dashed border-[var(--mk-rule)] px-3 py-2 text-[13px] text-[var(--mk-ink-2)]">
            Categories can't be edited until the server is updated. Showing the built-in list.
          </p>
        )}

        {editing === "new" && (
          <div className="rounded-[5px] border border-[var(--mk-ink)] bg-[var(--mk-paper)] p-4">
            <CategoryForm canSetPhaseModel={isAdmin} submitLabel="Add category" busy={busy === "new"} error={err} onSubmit={(d) => save(null, d)} onCancel={() => setEditing(null)} />
          </div>
        )}

        <ul className="overflow-hidden rounded-[5px] border border-[var(--mk-ink)] bg-white">{active.map((c, i) => row(c, i))}</ul>

        {archived.length > 0 && (
          <div>
            <button type="button" onClick={() => setShowArchived((v) => !v)} className={`${tag} hover:text-[var(--mk-ink)]`} aria-expanded={showArchived}>
              {showArchived ? "Hide" : "Show"} archived ({archived.length})
            </button>
            {showArchived && <ul className="mt-2 overflow-hidden rounded-[5px] border border-dashed border-[var(--mk-ink-2)] bg-white">{archived.map((c, i) => row(c, i))}</ul>}
          </div>
        )}
      </div>
    </Window>
  );
}

const iconBtn =
  "grid h-7 w-7 place-items-center rounded-[4px] border border-[var(--mk-ink)] bg-white text-[var(--mk-ink)] transition-colors hover:bg-[var(--mk-indigo-soft)] disabled:cursor-not-allowed disabled:opacity-40";
