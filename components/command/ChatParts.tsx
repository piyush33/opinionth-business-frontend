"use client";

// Pieces shared by the AI chat window and the command bar: an AI message
// with its cited cards, the draft card and edit views, the inline diff, the
// conversation list, and handing a draft to the create page.
import { useMemo, useState } from "react";
import { Check, Clock, PenLine, Plus, Sparkles, Trash2 } from "lucide-react";
import { mdToHtml } from "@/lib/blocks";
import { PHASES, getPhaseById } from "@/lib/phases";
import { addDraftedCard, saveDraftedEdit, type AddDraft, type CmdConvergence, type CmdMsg, type EditDraft, type ThreadSummary } from "@/lib/ai/command";

export const ago = (iso: string) => {
  const d = (Date.now() - new Date(iso).getTime()) / 60000;
  if (!Number.isFinite(d)) return "";
  if (d < 1) return "just now";
  if (d < 60) return `${Math.round(d)}m`;
  if (d < 1440) return `${Math.round(d / 60)}h`;
  if (d < 43200) return `${Math.round(d / 1440)}d`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

/** Hand a draft to the create page, linked into its space (as the event page does). */
export function openEditor(d: AddDraft) {
  const space = d.spaces.find((s) => s.layerId === d.layerId);
  try {
    if (space)
      localStorage.setItem(
        "selectedCard",
        JSON.stringify({
          title: space.label,
          category: space.category,
          phase: d.phase,
          roleTypes: d.roleTypes,
          privacy: false,
          layer: { id: space.layerId, key: space.key, isLocked: space.locked, topic: space.label },
        }),
      );
    else localStorage.removeItem("selectedCard");
    localStorage.setItem("aiDraftCard", JSON.stringify({ title: d.title, description: d.description, text: d.text, at: Date.now() }));
  } catch {
    /* storage blocked: the editor opens empty */
  }
}


export function History({ threads, current, onOpen, onRemove }: { threads: ThreadSummary[] | null; current: string | null; onOpen: (id: string) => void; onRemove: (id: string) => void }) {
  if (!threads) return <p className="px-4 py-6 text-[13px] text-[var(--mk-ink-2)]">Loading…</p>;
  if (!threads.length) return <p className="px-4 py-6 text-[13px] text-[var(--mk-ink-2)]">No conversations yet. Ask something and it will be saved here.</p>;
  return (
    <ul className="py-1.5">
      <li className="px-4 pb-1 pt-2.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#8a8ea0]">Your conversations</li>
      {threads.map((t) => (
        <li key={t.id} className={`group flex items-center gap-2 px-4 hover:bg-[var(--mk-indigo-soft)] ${t.id === current ? "bg-[var(--mk-indigo-soft)]" : ""}`}>
          <button type="button" onClick={() => onOpen(t.id)} className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--mk-ink-2)]" />
            <span className="min-w-0 flex-1 truncate text-[14px] tracking-tight">{t.title}</span>
            <span className="shrink-0 text-[12px] text-[#8a8ea0]">{ago(t.updatedAt)}</span>
          </button>
          <button
            type="button"
            onClick={() => onRemove(t.id)}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-[4px] text-[var(--mk-ink-2)] opacity-0 hover:bg-white hover:text-[var(--mk-ink)] focus:opacity-100 group-hover:opacity-100"
            aria-label={`Delete “${t.title}”`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function AiMessage({ m, onOpenCard, onApplied, onOpenEditor }: { m: CmdMsg; onOpenCard: (id: number, layer?: number | null) => void; onApplied: (cardId: number) => void; onOpenEditor: (d: AddDraft) => void }) {
  const html = useMemo(() => mdToHtml(m.text || "", "link"), [m.text]);
  const label = m.intent === "add" ? "Draft card" : m.intent === "update" ? "Change" : "Across all spaces";
  return (
    <div className="mr-2">
      <p className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-indigo)]">
        <Sparkles className="h-3 w-3" />
        {label}
      </p>
      <div
        className="card-md text-[14px] leading-relaxed tracking-tight text-[var(--mk-ink)] [&_li]:ml-4 [&_ol]:list-decimal [&_p+p]:mt-2 [&_ul]:list-disc"
        onClick={(e) => {
          const ref = (e.target as HTMLElement).closest<HTMLElement>("[data-ref]");
          if (ref) onOpenCard(Number(ref.dataset.ref));
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {m.convergence?.map((c) => <ConvergeList key={c.layerId} c={c} onOpenCard={onOpenCard} />)}
      {m.draft?.kind === "add" && <AddDraftView draft={m.draft} applied={m.applied} onApplied={onApplied} onOpenCard={onOpenCard} onOpenEditor={onOpenEditor} />}
      {m.draft?.kind === "edit" && <EditDraftView draft={m.draft} applied={m.applied} onApplied={onApplied} onOpenCard={onOpenCard} />}
      {!!m.cards?.length && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {m.cards.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onOpenCard(c.id, c.layerId)}
              title={c.space ? `In “${c.space}”` : undefined}
              className="inline-flex max-w-full items-center gap-1.5 rounded-[3px] border border-[var(--mk-rule)] px-2 py-1 text-left text-[12px] tracking-tight hover:border-[var(--mk-indigo)] hover:bg-[var(--mk-indigo-soft)]"
            >
              <span className="font-semibold text-[var(--mk-indigo)]">@{c.id}</span>
              <span className="max-w-[260px] truncate">{c.title}</span>
              {c.space && <span className="hidden max-w-[160px] truncate text-[var(--mk-ink-2)] sm:inline">· {c.space}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const STATUS: Record<string, { label: string; cls: string }> = {
  decided: { label: "Decided", cls: "bg-[var(--mk-ink)] text-white" },
  converged: { label: "Converged", cls: "bg-[var(--mk-indigo)] text-white" },
  deferred: { label: "Deferred", cls: "border border-[var(--mk-rule)] text-[var(--mk-ink-2)]" },
  open: { label: "Open", cls: "border border-[var(--mk-ink)] text-[var(--mk-ink)]" },
};

/** A space's Converge points as stored, the same as its Converge panel. */
function ConvergeList({ c, onOpenCard }: { c: CmdConvergence; onOpenCard: (id: number, layer?: number | null) => void }) {
  const [all, setAll] = useState(false);
  const shown = all ? c.points : c.points.slice(0, 5);
  return (
    <div className="mt-3 rounded-[5px] border border-[var(--mk-rule)] bg-white">
      <div className="flex items-center gap-2 border-b border-[var(--mk-rule)] px-3 py-2">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-ink-2)]">Converge</span>
        <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold tracking-tight">{c.space}</span>
        <button type="button" onClick={() => onOpenCard(c.openCardId, c.layerId)} className="shrink-0 text-[12px] font-semibold text-[var(--mk-indigo)] hover:underline">
          Open space
        </button>
      </div>
      {!c.readAt ? (
        <p className="px-3 py-2.5 text-[12.5px] text-[var(--mk-ink-2)]">Converge hasn&apos;t been run in this space yet.</p>
      ) : !c.points.length ? (
        <p className="px-3 py-2.5 text-[12.5px] text-[var(--mk-ink-2)]">Converge found no open points here.</p>
      ) : (
        <ul className="divide-y divide-[var(--mk-rule)]">
          {shown.map((p) => {
            const st = STATUS[p.status];
            const voted = p.positions.reduce((n, x) => n + x.votes, 0);
            return (
              <li key={p.id} className="px-3 py-2">
                <div className="flex items-start gap-2">
                  <span className={`mt-[1px] shrink-0 rounded-[3px] px-1.5 py-[1px] text-[10.5px] font-semibold tracking-tight ${st.cls}`}>{st.label}</span>
                  <span className="min-w-0 flex-1 text-[13px] leading-snug tracking-tight">{p.question}</span>
                </div>
                <p className="mt-1 pl-[1px] text-[12px] leading-snug text-[var(--mk-ink-2)]">
                  {p.stance ? (
                    <>
                      <span className="font-semibold text-[var(--mk-ink)]">→ {p.stance}</span>
                      {p.status === "decided" && p.decidedBy ? ` · decided by @${p.decidedBy}` : ""}
                      {p.status === "converged" ? ` · ${p.positions.find((x) => x.stance === p.stance)?.votes ?? 0} of ${p.eligible} back it` : ""}
                    </>
                  ) : p.status === "deferred" ? (
                    <>Deferred{p.decidedBy ? ` by @${p.decidedBy}` : ""}</>
                  ) : (
                    <>
                      {p.positions.map((x) => `${x.stance} (${x.votes})`).join(" · ")}
                      {` · ${voted} of ${p.eligible} voted, ${p.need} needed`}
                    </>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {c.points.length > 5 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="w-full border-t border-[var(--mk-rule)] px-3 py-1.5 text-left text-[12px] font-semibold text-[var(--mk-indigo)] hover:bg-[var(--mk-indigo-soft)]">
          {all ? "Show fewer" : `Show all ${c.points.length} points`}
        </button>
      )}
    </div>
  );
}

const field = "w-full rounded-[4px] border border-[var(--mk-rule)] bg-white px-2.5 py-1.5 text-[13.5px] tracking-tight focus:border-[var(--mk-ink)] focus:outline-none";
const lbl = "mb-1 block text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-ink-2)]";

function AddDraftView({
  draft,
  applied,
  onApplied,
  onOpenCard,
  onOpenEditor,
}: {
  draft: AddDraft;
  applied?: CmdMsg["applied"];
  onApplied: (cardId: number) => void;
  onOpenCard: (id: number, layer?: number | null) => void;
  onOpenEditor: (d: AddDraft) => void;
}) {
  const [d, setD] = useState<AddDraft>(draft);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof AddDraft>(k: K, v: AddDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const space = d.spaces.find((s) => s.layerId === d.layerId);

  if (applied)
    return (
      <div className="mt-3 flex items-center gap-2 rounded-[5px] border border-[var(--mk-rule)] bg-[var(--mk-paper)] px-3 py-2 text-[13px]">
        <Check className="h-4 w-4 text-[var(--mk-indigo)]" />
        <span className="min-w-0 flex-1 truncate">
          Added <span className="font-semibold">“{draft.title}”</span>
          {space ? ` to ${space.label}` : ""}
        </span>
        <button type="button" onClick={() => onOpenCard(applied.cardId, d.layerId)} className="shrink-0 font-semibold text-[var(--mk-indigo)] hover:underline">
          Open @{applied.cardId}
        </button>
      </div>
    );

  const add = async () => {
    if (!d.layerId || !d.title.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const id = await addDraftedCard({ ...d, layerId: d.layerId });
      onApplied(id);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't add the card.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 rounded-[5px] border border-[var(--mk-ink)] bg-white p-3 shadow-[3px_3px_0_var(--mk-indigo)]">
      <div className="grid gap-2.5 sm:grid-cols-[1fr_190px]">
        <label className="block">
          <span className={lbl}>Space</span>
          <select className={field} value={d.layerId ?? ""} onChange={(e) => set("layerId", e.target.value ? Number(e.target.value) : null)}>
            {!d.spaces.length && <option value="">No space found</option>}
            {d.spaces.map((s) => (
              <option key={s.layerId} value={s.layerId}>
                {s.label} ({s.cardCount})
              </option>
            ))}
            {!!d.spaces.length && <option value="">None of these (open the editor)</option>}
          </select>
        </label>
        <label className="block">
          <span className={lbl}>Phase</span>
          <select className={field} value={d.phase} onChange={(e) => set("phase", e.target.value)}>
            {PHASES.filter((p) => p.id !== "documentation-narrative").map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-2.5 block">
        <span className={lbl}>Title</span>
        <input className={`${field} font-semibold`} value={d.title} onChange={(e) => set("title", e.target.value)} />
      </label>
      <label className="mt-2.5 block">
        <span className={lbl}>Description</span>
        <input className={field} value={d.description} onChange={(e) => set("description", e.target.value)} />
      </label>
      <label className="mt-2.5 block">
        <span className={lbl}>Card</span>
        <textarea className={`${field} min-h-[84px] resize-y leading-snug`} value={d.text} onChange={(e) => set("text", e.target.value)} />
      </label>
      {d.rationale && <p className="mt-2 text-[12px] leading-snug text-[var(--mk-ink-2)]">{d.rationale}</p>}
      {err && <p className="mt-2 text-[12.5px] text-[var(--mk-amber,#b45309)]">{err}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={add}
          disabled={busy || !d.layerId || !d.title.trim()}
          className="inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--mk-ink)] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          {busy ? "Adding…" : space ? "Add to space" : "Pick a space"}
        </button>
        <button
          type="button"
          onClick={() => onOpenEditor(d)}
          className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--mk-ink)] px-3 py-1.5 text-[13px] font-semibold hover:bg-[var(--mk-indigo-soft)]"
        >
          <PenLine className="h-3.5 w-3.5" />
          {d.layerId ? "Open in editor" : "Start a new space"}
        </button>
        <span className="ml-auto text-[11.5px] text-[#8a8ea0]">Nothing is posted until you add it.</span>
      </div>
    </div>
  );
}

function EditDraftView({
  draft,
  applied,
  onApplied,
  onOpenCard,
}: {
  draft: EditDraft;
  applied?: CmdMsg["applied"];
  onApplied: (cardId: number) => void;
  onOpenCard: (id: number, layer?: number | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { before, after } = draft;
  const phaseName = (id: string | null) => getPhaseById(id)?.name ?? id ?? "";
  const rows = [
    before.title !== after.title && { k: "Title", a: before.title, b: after.title },
    before.description !== after.description && { k: "Description", a: before.description, b: after.description },
    before.phase !== after.phase && { k: "Phase", a: phaseName(before.phase), b: phaseName(after.phase), whole: true },
    before.text !== after.text && { k: "Card", a: before.text, b: after.text },
  ].filter(Boolean) as { k: string; a: string; b: string; whole?: boolean }[];

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      await saveDraftedEdit(draft);
      onApplied(draft.cardId);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't save the change.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`mt-3 rounded-[5px] border bg-white p-3 ${applied ? "border-[var(--mk-rule)]" : "border-[var(--mk-ink)] shadow-[3px_3px_0_var(--mk-indigo)]"}`}>
      <div className="flex items-center gap-2 text-[12.5px]">
        <button type="button" onClick={() => onOpenCard(draft.cardId, draft.layerId)} className="font-semibold text-[var(--mk-indigo)] hover:underline">
          @{draft.cardId}
        </button>
        <span className="min-w-0 flex-1 truncate font-semibold">{after.title}</span>
        {draft.space && <span className="hidden max-w-[200px] truncate text-[var(--mk-ink-2)] sm:inline">{draft.space}</span>}
      </div>
      <div className="mt-2.5 space-y-2">
        {rows.map((r) => (
          <div key={r.k}>
            <span className={lbl}>{r.k}</span>
            <InlineDiff a={r.a} b={r.b} whole={r.whole} />
          </div>
        ))}
      </div>
      {err && <p className="mt-2 text-[12.5px] text-[var(--mk-amber,#b45309)]">{err}</p>}
      <div className="mt-3 flex items-center gap-2">
        {applied ? (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
            <Check className="h-4 w-4 text-[var(--mk-indigo)]" /> Saved
          </span>
        ) : (
          <>
            <button type="button" onClick={save} disabled={busy} className="inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--mk-ink)] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-40">
              <Check className="h-3.5 w-3.5" />
              {busy ? "Saving…" : "Save change"}
            </button>
            <span className="ml-auto text-[11.5px] text-[#8a8ea0]">Nothing changes until you save.</span>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * What changed, in place: the unchanged text around it in grey (shortened
 * when long), removed words struck through in red, new words in green.
 */
function InlineDiff({ a, b, whole = false }: { a: string; b: string; whole?: boolean }) {
  let s = 0;
  let e = 0;
  if (!whole) {
    while (s < a.length && s < b.length && a[s] === b[s]) s++;
    // Start at a word: never split "15" into "1" + "5".
    while (s > 0 && /\S/.test(a[s - 1]) && (/\S/.test(a[s] ?? " ") || /\S/.test(b[s] ?? " "))) s--;
    while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
    // End at a word, the same way.
    while (e > 0 && /\S/.test(a[a.length - e]) && (/\S/.test(a[a.length - e - 1] ?? " ") || /\S/.test(b[b.length - e - 1] ?? " "))) e--;
  }
  const pre = a.slice(0, s);
  const del = a.slice(s, a.length - e);
  const ins = b.slice(s, b.length - e);
  const post = a.slice(a.length - e);
  const CTX = 140;
  return (
    <p className="whitespace-pre-line rounded-[3px] border border-[var(--mk-rule)] px-2 py-1.5 text-[13px] leading-snug text-[var(--mk-ink-2)]">
      {pre.length > CTX ? `…${pre.slice(-CTX)}` : pre}
      {del && <del className="rounded-[2px] bg-[#fdecec] px-0.5 text-[#8a2a2a] decoration-[#c46060]/70">{del}</del>}
      {ins && <ins className="rounded-[2px] bg-[#e3f4e8] px-0.5 text-[#1f5c33] no-underline">{ins}</ins>}
      {post.length > CTX ? `${post.slice(0, CTX)}…` : post}
      {!a && !b && "(empty)"}
    </p>
  );
}

