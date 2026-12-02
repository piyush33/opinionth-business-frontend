"use client";

// Artifacts: the documents a space has produced (cards in the Artifact
// phase), each with export and an opt-in public link, plus two ways to make
// a new one: write it by hand, or have the AI draft it from the space's cards
// for a person to edit and post.
import { useEffect, useRef, useState } from "react";
import { FileText, PenLine, Sparkles, X } from "lucide-react";
import BlockView from "@/components/blocks/BlockView";
import { ExportMenu, ShareControl } from "@/components/artifacts/ArtifactActions";
import { btn, field, tag } from "@/components/app/ui";
import { askAI } from "@/lib/ai/think";
import AiWorking from "@/components/ai/AiWorking";
import { blocksOf, type Block } from "@/lib/blocks";
import type { SummaryCardInput } from "@/components/modals/SpaceSummaryModal";

export type ArtifactCard = {
  id: number;
  title: string;
  description?: string;
  text?: string;
  image?: string;
  blocks?: Block[] | null;
  shareToken?: string | null;
  username: string;
  createdAt?: string;
};

export type ArtifactDraft = { title: string; description: string; blocks: Block[]; roleTypes?: string[]; relatedCardIds: number[] };

const SUGGESTED_BRIEFS = [
  "A one-page brief for leadership: the question, what we learned, what we decided, what's open",
  "A decision record with the options, the evidence and the vote",
  "A status update for people outside the space",
];

export default function ArtifactsModal({
  open,
  onClose,
  artifacts,
  cards,
  images,
  layerId,
  category,
  topic,
  username,
  onOpen,
  onWrite,
  onJumpToCard,
  onShareChange,
}: {
  open: boolean;
  onClose: () => void;
  artifacts: ArtifactCard[];
  cards: SummaryCardInput[];
  /** Cards that carry an image the AI may place. */
  images: { id: number; url: string; title?: string }[];
  layerId: number | null | undefined;
  category?: string;
  topic?: string;
  username?: string;
  onOpen: (id: number) => void;
  /** Open the create page in the Artifact phase, optionally prefilled. */
  onWrite: (draft?: ArtifactDraft) => void;
  onJumpToCard: (id: number) => void;
  onShareChange: (id: number, token: string | null) => void;
}) {
  const [mode, setMode] = useState<"list" | "draft">("list");
  const [brief, setBrief] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [draft, setDraft] = useState<ArtifactDraft | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  useEffect(() => {
    if (open) setMode(artifacts.length ? "list" : "draft");
     
  }, [open]);

  if (!open) return null;

  const generate = async () => {
    if (busy) return;
    setBusy(true);
    setErr(null);
    setDraft(null);
    try {
      abort.current = new AbortController();
      setDraft(await askAI<ArtifactDraft>("artifact-draft", { layerId, category, topic, cards, brief: brief.trim(), images }, abort.current.signal));
    } catch (e) {
      if ((e as { name?: string })?.name === "AbortError") return;
      setErr(e instanceof Error ? e.message : "Couldn't draft an artifact.");
    } finally {
      setBusy(false);
    }
  };
  const jump = (id: number) => {
    onClose();
    onJumpToCard(id);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto p-3 pt-20 sm:p-6 sm:pt-24" role="dialog" aria-modal="true" aria-label="Artifacts">
      <div className="fixed inset-0 bg-[var(--mk-ink)]/40" onClick={onClose} />
      <div className="mk-hard relative w-full max-w-3xl rounded-[6px] bg-white">
        <div className="flex items-center gap-2 border-b border-[var(--mk-ink)] px-3 py-1.5">
          <span className="flex gap-1" aria-hidden>
            <span className="h-2 w-2 bg-[var(--mk-ink)]" />
            <span className="h-2 w-2 bg-[#868896]" />
            <span className="h-2 w-2 bg-[#c2c4cc]" />
          </span>
          <span className="flex-1 truncate text-[10.5px] font-semibold uppercase tracking-[0.09em]">artifacts://{(topic || category || "space").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}</span>
          <button onClick={onClose} className="grid h-7 w-7 place-items-center rounded-[4px] hover:bg-[var(--mk-indigo-soft)]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[var(--mk-rule)] px-5 pb-4 pt-5">
          <h2 className="mk-display text-[1.6rem]">Artifacts</h2>
          <p className="mt-1 max-w-xl text-[14px] leading-relaxed tracking-tight text-[var(--mk-ink-2)]">
            Documents made from this space: text, images, charts and interactive blocks in one plane. Export them, or share a read-only public link.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => setMode("list")} className={`${mode === "list" ? btn.quiet : btn.plain} px-3 py-1.5 text-[13.5px]`}>
              <FileText className="h-3.5 w-3.5" /> In this space <span className="tabular-nums">{artifacts.length}</span>
            </button>
            <button onClick={() => setMode("draft")} className={`${mode === "draft" ? btn.quiet : btn.plain} px-3 py-1.5 text-[13.5px]`}>
              <Sparkles className="h-3.5 w-3.5" /> Draft with AI
            </button>
            <button onClick={() => onWrite()} className={`${btn.plain} px-3 py-1.5 text-[13.5px]`}>
              <PenLine className="h-3.5 w-3.5" /> Write one
            </button>
          </div>
        </div>

        {mode === "list" ? (
          <div className="divide-y divide-[var(--mk-rule)]">
            {artifacts.length === 0 && (
              <p className="px-5 py-8 text-[14px] text-[var(--mk-ink-2)]">
                No artifacts yet. Draft one from the space with AI, or write one yourself; it lands in the Artifact phase.
              </p>
            )}
            {artifacts.map((a) => {
              const doc = { title: a.title, description: a.description, username: a.username, createdAt: a.createdAt, blocks: blocksOf(a) };
              return (
                <div key={a.id} className="px-5 py-4">
                  <button onClick={() => onOpen(a.id)} className="block text-left">
                    <span className="block text-[16px] font-bold tracking-[-0.02em] hover:text-[var(--mk-indigo)]">{a.title || "Untitled artifact"}</span>
                    {a.description && <span className="mt-0.5 line-clamp-2 block text-[13.5px] tracking-tight text-[var(--mk-ink-2)]">{a.description}</span>}
                    <span className={`${tag} mt-1 block`}>
                      @{a.username}
                      {a.createdAt ? ` · ${new Date(a.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : ""}
                      {` · ${doc.blocks.length} block${doc.blocks.length === 1 ? "" : "s"}`}
                    </span>
                  </button>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <ExportMenu doc={doc} size="sm" align="left" />
                    <ShareControl
                      cardId={a.id}
                      shareToken={a.shareToken}
                      canShare={a.username === username}
                      size="sm"
                      onChange={(t) => onShareChange(a.id, t)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-4 px-5 py-5">
            <label className="block">
              <span className={tag}>What should it be?</span>
              <textarea
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                rows={2}
                placeholder="e.g. A one-page brief for leadership on where this stands"
                className={`${field} mt-1.5 resize-y text-[14px]`}
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_BRIEFS.map((s) => (
                <button key={s} type="button" onClick={() => setBrief(s)} className="rounded-[3px] border border-[var(--mk-rule)] px-2 py-1 text-left text-[12px] tracking-tight text-[var(--mk-ink-2)] hover:border-[var(--mk-indigo)] hover:text-[var(--mk-ink)]">
                  {s}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={generate} disabled={busy || cards.length < 3} className={`${btn.primary} px-4 py-2 text-[14px]`}>
                <Sparkles className="h-4 w-4" /> {busy ? "Drafting from the space…" : draft ? "Draft again" : "Draft from this space"}
              </button>
              {cards.length < 3 && <span className="text-[12.5px] text-[var(--mk-ink-2)]">Needs at least 3 cards in the space.</span>}
              {err && <span className="text-[12.5px] text-[var(--mk-amber)]">{err}</span>}
            </div>
            <p className="text-[12px] text-[var(--mk-ink-2)]">
              The AI writes from the cards you can see, cites them, and only charts numbers the cards contain. Nothing is posted until you edit and create it.
            </p>

            {busy && (
              <AiWorking
                ghost
                onStop={() => abort.current?.abort()}
                stages={[
                  { label: `Reading ${cards.length} card${cards.length === 1 ? "" : "s"} in the space`, secs: 3 },
                  { label: "Finding the thread", secs: 4 },
                  { label: "Outlining the sections", secs: 4 },
                  { label: "Writing, and citing the cards", secs: 8 },
                  { label: "Charting the numbers it found", secs: 5 },
                  { label: "Putting the draft together", secs: 0 },
                ]}
                note="Nothing is posted: you'll edit the draft before it goes up."
              />
            )}

            {draft && !busy && (
              <div className="rounded-[5px] border border-[var(--mk-ink)] shadow-[3px_3px_0_var(--mk-ink)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--mk-rule)] px-4 py-2.5">
                  <span className={tag}>Draft · not posted</span>
                  <div className="flex flex-wrap gap-2">
                    <ExportMenu doc={{ ...draft, username }} size="sm" />
                    <button onClick={() => onWrite(draft)} className={`${btn.primary} px-3 py-1 text-[13px]`}>
                      <PenLine className="h-3.5 w-3.5" /> Edit and post
                    </button>
                  </div>
                </div>
                <div className="max-h-[55vh] overflow-y-auto px-5 py-4 text-[15px] leading-relaxed">
                  <h3 className="text-[1.35rem] font-bold leading-tight tracking-[-0.03em]">{draft.title}</h3>
                  {draft.description && <p className="mb-3 mt-1 text-[14px] text-[var(--mk-ink-2)]">{draft.description}</p>}
                  <BlockView blocks={draft.blocks} onRef={jump} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
