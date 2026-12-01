"use client";

// The AI in the create page. A person chats while writing; the AI edits the
// doc in place (writes and formats text, builds charts from real numbers,
// places or generates images, makes interactive blocks) and fills in the
// title, description, phase and role types from what the doc says. Every
// change can be undone.
import { useEffect, useRef, useState } from "react";
import { ArrowUp, BarChart3, ImagePlus, Undo2, Sparkles, Wand2, WandSparkles } from "lucide-react";
import { btn, field, tag } from "@/components/app/ui";
import { askAI, type ChatMsg } from "@/lib/ai/think";
import type { Block } from "@/lib/blocks";

export type ComposeDoc = {
  title: string;
  description: string;
  phase: string;
  roleTypes: string[];
  blocks: Block[];
};

export type ComposeFields = { title?: string; description?: string; phase?: string; roleTypes?: string[] };
export type ComposeResult = { reply: string; blocks: Block[] | null; fields: ComposeFields; imagesMade: number };

type Turn = ChatMsg & { note?: string; undoable?: boolean };

const QUICK: { label: string; ask: string; Icon: typeof Wand2 }[] = [
  { label: "Format the doc", ask: "Format the doc: clear headings, lists and paragraphs. Keep my wording.", Icon: Wand2 },
  { label: "Add a chart", ask: "Add a chart of the most useful numbers in the doc or the space, where it fits best.", Icon: BarChart3 },
  { label: "Cover image", ask: "Generate a wide cover illustration for the top of the doc that fits what it is about.", Icon: ImagePlus },
];

export default function ComposeAI({
  getDoc,
  layerId,
  category,
  topic,
  describeFields,
  onResult,
  onUndo,
}: {
  /** The card as it stands now. */
  getDoc: () => ComposeDoc;
  layerId?: number | null;
  category?: string;
  topic?: string;
  /** Human labels for applied fields, e.g. phase id -> "Artifact". */
  describeFields: (f: ComposeFields) => string[];
  /** Apply a result; returns false when nothing changed. */
  onResult: (r: ComposeResult) => boolean;
  /** Restore the card to before the last AI change. */
  onUndo: () => void;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState<null | "chat" | "fill">(null);
  const [err, setErr] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => () => abort.current?.abort(), []);
  // Braces matter: newer browsers return a promise from scrollIntoView, and
  // React would try to call whatever an effect returns as its cleanup.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [turns, busy]);

  const ctx = () => ({ layerId: layerId ?? undefined, category, topic, cards: [] });

  const finish = (r: ComposeResult, base: Turn[], fallback: string) => {
    const changed = onResult(r);
    const filled = describeFields(r.fields);
    const parts = [
      r.blocks ? `Doc updated${r.imagesMade ? ` · ${r.imagesMade} image${r.imagesMade > 1 ? "s" : ""} made` : ""}` : "",
      filled.length ? `Filled ${filled.join(", ")}` : "",
    ].filter(Boolean);
    setTurns([...base, { role: "ai", text: r.reply || fallback, note: parts.join(" · ") || undefined, undoable: changed }]);
  };

  const send = async (text: string) => {
    const ask = text.trim();
    if (!ask || busy) return;
    const base: Turn[] = [...turns.map((t) => ({ ...t, undoable: false })), { role: "user", text: ask }];
    setTurns(base);
    setInput("");
    setErr(null);
    setBusy("chat");
    abort.current = new AbortController();
    try {
      const r = await askAI<ComposeResult>(
        "compose",
        { ...ctx(), action: "chat", doc: getDoc(), messages: base.map(({ role, text }) => ({ role, text })) },
        abort.current.signal,
      );
      finish(r, base, "Done.");
    } catch (e) {
      if ((e as { name?: string })?.name === "AbortError") return;
      setErr(e instanceof Error ? e.message : "The AI request failed.");
    } finally {
      setBusy(null);
    }
  };

  const fill = async () => {
    if (busy) return;
    setErr(null);
    setBusy("fill");
    abort.current = new AbortController();
    try {
      const r = await askAI<ComposeResult>("compose", { ...ctx(), action: "autofill", doc: getDoc() }, abort.current.signal);
      const base = turns.map((t) => ({ ...t, undoable: false }));
      finish(r, [...base, { role: "user", text: "Fill in the details from the doc" }], "Filled in the details from the doc.");
    } catch (e) {
      if ((e as { name?: string })?.name === "AbortError") return;
      setErr(e instanceof Error ? e.message : "The AI request failed.");
    } finally {
      setBusy(null);
    }
  };

  const undo = () => {
    onUndo();
    setTurns((ts) => ts.map((t) => (t.undoable ? { ...t, undoable: false, note: `${t.note ? `${t.note} · ` : ""}undone` } : t)));
  };

  return (
    <div className="mk-hard rounded-[6px] bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--mk-ink)] px-3 py-2">
        <span className="inline-flex items-center gap-1.5 text-[13.5px] font-bold tracking-tight">
          <Sparkles className="h-3.5 w-3.5 text-[var(--mk-indigo)]" /> Write with AI
        </span>
        <button
          type="button"
          onClick={fill}
          disabled={!!busy}
          className={`${btn.plain} px-2.5 py-1 text-[12.5px]`}
          title="Fill in the title, description, phase and role types from the doc"
        >
          <WandSparkles className="h-3.5 w-3.5" /> {busy === "fill" ? "Filling…" : "Fill in details"}
        </button>
      </div>

      <div className="max-h-[42vh] space-y-2.5 overflow-y-auto px-3 py-3">
        {turns.length === 0 && (
          <p className="text-[13px] leading-relaxed tracking-tight text-[var(--mk-ink-2)]">
            Ask for a section, a chart from real numbers, an image or an interactive block, and it goes straight into the doc. It also fills in the title, description, phase and roles while they're empty.
          </p>
        )}
        {turns.map((t, i) =>
          t.role === "user" ? (
            <div key={i} className="ml-6 rounded-[5px] bg-[var(--mk-indigo-soft)] px-3 py-2 text-[13.5px] tracking-tight">
              {t.text}
            </div>
          ) : (
            <div key={i} className="mr-4 text-[13.5px] leading-relaxed tracking-tight">
              <p>{t.text}</p>
              {(t.note || t.undoable) && (
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {t.note && <span className={tag}>{t.note}</span>}
                  {t.undoable && (
                    <button type="button" onClick={undo} className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--mk-indigo)] hover:underline">
                      <Undo2 className="h-3 w-3" /> Undo
                    </button>
                  )}
                </div>
              )}
            </div>
          ),
        )}
        {busy === "chat" && (
          <div className="space-y-1.5" aria-live="polite">
            <span className={tag}>Working on the doc… images take a little longer</span>
            {[80, 60].map((w) => (
              <div key={w} className="h-2.5 animate-pulse rounded bg-[var(--mk-rule)]" style={{ width: `${w}%` }} />
            ))}
          </div>
        )}
        {err && <p className="text-[12.5px] text-[var(--mk-amber)]">{err}</p>}
        <div ref={end} />
      </div>

      <div className="space-y-2 border-t border-[var(--mk-rule)] px-3 py-3">
        <div className="flex flex-wrap gap-1.5">
          {QUICK.map(({ label, ask, Icon }) => (
            <button
              key={label}
              type="button"
              disabled={!!busy}
              onClick={() => send(ask)}
              className="inline-flex items-center gap-1 rounded-[3px] border border-[var(--mk-rule)] px-2 py-1 text-[12px] tracking-tight text-[var(--mk-ink-2)] hover:border-[var(--mk-indigo)] hover:text-[var(--mk-ink)] disabled:opacity-50"
            >
              <Icon className="h-3 w-3" /> {label}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex items-end gap-2"
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={2}
            placeholder="e.g. Add a bar chart of signups by month, then a short summary above it"
            className={`${field} resize-none py-2 text-[13.5px]`}
            aria-label="Ask the AI to work on the doc"
          />
          <button type="submit" disabled={!!busy || !input.trim()} className={`${btn.primary} h-9 w-9 shrink-0`} aria-label="Send">
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
