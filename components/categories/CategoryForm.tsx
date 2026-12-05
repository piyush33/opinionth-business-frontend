"use client";
// Add or edit a workspace category: name, description, icon, colour and (for
// owners and admins) how its cards are staged. Used by the create page's
// picker and by workspace settings.
import { useState } from "react";
import { Check } from "lucide-react";
import { btn, field, tag } from "@/components/app/ui";
import { CATEGORY_COLORS, CATEGORY_ICONS, type OrgCategory, type PhaseModel } from "@/lib/categories";

export type CategoryDraft = { name: string; description: string; icon: string; color: string; phaseModel: PhaseModel };

export default function CategoryForm({
  initial,
  canSetPhaseModel,
  submitLabel,
  busy,
  error,
  onSubmit,
  onCancel,
}: {
  initial?: Partial<OrgCategory>;
  canSetPhaseModel: boolean;
  submitLabel: string;
  busy?: boolean;
  error?: string | null;
  onSubmit: (d: CategoryDraft) => void;
  onCancel: () => void;
}) {
  const [d, setD] = useState<CategoryDraft>({
    name: initial?.name ?? "",
    description: initial?.description ?? "",
    icon: initial?.icon ?? "folder",
    color: initial?.color ?? "indigo",
    phaseModel: initial?.phaseModel ?? "phases",
  });
  const set = <K extends keyof CategoryDraft>(k: K, v: CategoryDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const Icon = CATEGORY_ICONS[d.icon] ?? CATEGORY_ICONS.folder;
  const color = CATEGORY_COLORS[d.color] ?? CATEGORY_COLORS.slate;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (d.name.trim() && !busy) onSubmit({ ...d, name: d.name.trim(), description: d.description.trim() });
      }}
    >
      <div className="flex items-center gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[4px] border border-[var(--mk-ink)] ${color.bg}`} aria-hidden>
          <Icon className={`h-5 w-5 ${color.text}`} />
        </span>
        <input
          id="category-name"
          value={d.name}
          onChange={(e) => set("name", e.target.value)}
          maxLength={40}
          placeholder="Category name, e.g. Q3 OKRs"
          aria-label="Category name"
          className={`${field} flex-1`}
          autoFocus
        />
      </div>
      <input
        id="category-description"
        value={d.description}
        onChange={(e) => set("description", e.target.value)}
        maxLength={200}
        placeholder="What belongs here (optional)"
        aria-label="Description"
        className={field}
      />

      <div>
        <p className={`${tag} mb-1.5`}>Icon</p>
        <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-10" role="radiogroup" aria-label="Icon">
          {Object.entries(CATEGORY_ICONS).map(([name, I]) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={d.icon === name}
              aria-label={name.replace(/-/g, " ")}
              title={name.replace(/-/g, " ")}
              onClick={() => set("icon", name)}
              className={`grid h-8 w-full place-items-center rounded-[4px] border transition-colors ${
                d.icon === name ? "border-[var(--mk-ink)] bg-[var(--mk-indigo-soft)]" : "border-[var(--mk-rule)] bg-white hover:bg-[var(--mk-paper)]"
              }`}
            >
              <I className="h-4 w-4 text-[var(--mk-ink)]" />
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className={`${tag} mb-1.5`}>Colour</p>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Colour">
          {Object.entries(CATEGORY_COLORS).map(([name, c]) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={d.color === name}
              aria-label={c.label}
              title={c.label}
              onClick={() => set("color", name)}
              className={`grid h-7 w-7 place-items-center rounded-full ${c.swatch} ${d.color === name ? "ring-2 ring-[var(--mk-ink)] ring-offset-2" : ""}`}
            >
              {d.color === name && <Check className="h-3.5 w-3.5 text-white" />}
            </button>
          ))}
        </div>
      </div>

      {canSetPhaseModel && (
        <div>
          <p className={`${tag} mb-1.5`}>Stages for cards</p>
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Stages for cards">
            {(
              [
                ["phases", "Thinking phases", "Seed, discovery, hypothesis, decision, specs, artifact…"],
                ["roadmap", "Roadmap buckets", "Backlog, planned, in progress, completed, artifacts"],
              ] as const
            ).map(([v, label, hint]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={d.phaseModel === v}
                onClick={() => set("phaseModel", v)}
                className={`rounded-[4px] border px-3 py-2 text-left transition-colors ${
                  d.phaseModel === v ? "border-[var(--mk-ink)] bg-[var(--mk-indigo-soft)]" : "border-[var(--mk-rule)] bg-white hover:bg-[var(--mk-paper)]"
                }`}
              >
                <span className="block text-[13.5px] font-semibold tracking-tight">{label}</span>
                <span className="block text-[12px] leading-snug text-[var(--mk-ink-2)]">{hint}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {error && <p className="text-[13px] text-[var(--mk-amber)]" role="alert">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={!d.name.trim() || busy} className={`${btn.primary} flex-1 px-4 py-2 text-[14px] disabled:cursor-not-allowed disabled:opacity-50`}>
          {busy ? "Saving…" : submitLabel}
        </button>
        <button type="button" onClick={onCancel} className={`${btn.plain} px-4 py-2 text-[14px]`}>
          Cancel
        </button>
      </div>
    </form>
  );
}
