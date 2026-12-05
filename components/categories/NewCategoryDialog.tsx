"use client";
// "New category" as a dialog (Explore's sidebar): adds it for the whole
// workspace, refreshes the shared list and hands back the new category.
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Window } from "@/components/app/ui";
import CategoryForm, { type CategoryDraft } from "@/components/categories/CategoryForm";
import { CategoriesApi, categoryError, useCategories, type OrgCategory } from "@/lib/categories";

export default function NewCategoryDialog({ orgId, onClose, onCreated }: { orgId: number | null; onClose: () => void; onCreated: (c: OrgCategory) => void }) {
  const cats = useCategories();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const isAdmin = cats.role === "owner" || cats.role === "admin";

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const submit = async (d: CategoryDraft) => {
    if (!orgId) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await CategoriesApi.create(orgId, { name: d.name, description: d.description, icon: d.icon, color: d.color, ...(isAdmin ? { phaseModel: d.phaseModel } : {}) });
      await cats.refresh();
      toast.success(`Added "${r.data.name}" for everyone in this workspace`);
      onCreated(r.data);
    } catch (e) {
      setErr(categoryError(e, "Couldn't add the category. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto p-4 pt-[10vh]" role="dialog" aria-modal="true" aria-label="New category">
      <div className="absolute inset-0 bg-[var(--mk-ink)]/40" onClick={onClose} />
      <Window title="new://category" className="relative w-full max-w-lg">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div>
            <p className="text-[16px] font-bold tracking-tight">New category</p>
            <p className="mt-0.5 text-[13px] text-[var(--mk-ink-2)]">Everyone in this workspace will see it on Explore and when creating a card.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-[4px] border border-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">
          <CategoryForm canSetPhaseModel={isAdmin} submitLabel="Add category" busy={busy} error={err} onSubmit={submit} onCancel={onClose} />
        </div>
      </Window>
    </div>
  );
}
