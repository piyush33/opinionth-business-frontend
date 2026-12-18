"use client";

// The AI in the create page: a chat while writing. The person can think out
// loud with it (what the space already says, what's missing, other angles)
// and, when they ask, it drafts into the doc in place (text, charts from real
// numbers, images, interactive blocks) and fills in empty details. Every
// change to the doc can be undone.
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, BarChart3, ImagePlus, Lightbulb, Paperclip, PenLine, Search, Undo2, Sparkles, Wand2, X } from "lucide-react";
import { mdToHtml } from "@/lib/blocks";
import { btn, field, tag } from "@/components/app/ui";
import { askAI, type ChatMsg } from "@/lib/ai/think";
import type { Block } from "@/lib/blocks";
import { dragHasFiles, imageFilesOf, uploadImage } from "@/components/blocks/BlockEditor";
import AiWorking, { type AiStage } from "@/components/ai/AiWorking";

export type ComposeDoc = {
  title: string;
  description: string;
  phase: string;
  roleTypes: string[];
  blocks: Block[];
};

export type ComposeFields = { title?: string; description?: string; phase?: string; roleTypes?: string[] };
export type ComposeResult = {
  reply: string;
  suggestions?: string[];
  canDraft?: boolean;
  /** Asked to post the card elsewhere: a space, or a new one (layerId null). */
  moveTo?: { layerId: number | null; label: string } | null;
  blocks: Block[] | null;
  fields: ComposeFields;
  imagesMade: number;
};

type Turn = ChatMsg & { note?: string; undoable?: boolean; images?: string[]; suggestions?: string[]; canDraft?: boolean };
/** An image the person added to their next message: uploading until it has a url. */
type Attachment = { key: string; preview: string; url?: string };

// The AI may place https links the person sent, so attached images travel
// as links in the message text.
const withImages = (t: Turn) =>
  t.images?.length ? `${t.text}\n\nImages I attached (place them in the doc where they fit): ${t.images.join(" ")}` : t.text;

// Roughly what the AI goes through, so the wait reads as progress.
const wantsImage = (s: string) => /\b(image|images|picture|illustration|cover|photo|visual|drawing)\b/i.test(s);
const chatStages = (ask: string, attached: number): AiStage[] => [
  { label: "Reading your doc", secs: 2 },
  { label: "Thinking it through", secs: 4 },
  { label: "Writing the blocks", secs: 7 },
  ...(attached ? [{ label: `Placing your image${attached > 1 ? "s" : ""}`, secs: 3 }] : []),
  ...(wantsImage(ask) && !attached ? [{ label: "Painting the image", secs: 12 }] : []),
  { label: "Laying it out", secs: 0 },
];
const FILL_STAGES: AiStage[] = [
  { label: "Reading your doc", secs: 2 },
  { label: "Naming the card", secs: 3 },
  { label: "Choosing the phase and roles", secs: 0 },
];

type Starter = { label: string; ask: string; Icon: typeof Wand2 };
// Ways in: think first, then draft. Tools for the doc come last.
const starters = (inSpace: boolean, hasDoc: boolean): Starter[] => [
  inSpace
    ? { label: "What has this space covered so far?", ask: "What has this space covered so far, and where could this card add something new?", Icon: Search }
    : { label: "Help me shape this idea", ask: "Help me shape this idea. Ask me what you need to know.", Icon: Lightbulb },
  hasDoc
    ? { label: "What's missing from my draft?", ask: "What's missing or weak in my draft so far?", Icon: Lightbulb }
    : { label: "Give me a few angles to take", ask: "Give me a few different angles this card could take.", Icon: Lightbulb },
  hasDoc
    ? { label: "Format the doc", ask: "Format the doc: clear headings, lists and paragraphs. Keep my wording.", Icon: Wand2 }
    : { label: "Draft a first version", ask: "Draft a first version of this card from what the space says.", Icon: PenLine },
];
const TOOLS: Starter[] = [
  { label: "Add a chart", ask: "Add a chart of the most useful numbers in the doc or the space, where it fits best.", Icon: BarChart3 },
  { label: "Cover image", ask: "Generate a wide cover illustration for the top of the doc that fits what it is about.", Icon: ImagePlus },
];

/** An AI reply: markdown, with @id card links that open in a new tab. */
function Reply({ text }: { text: string }) {
  const html = useMemo(() => ({ __html: mdToHtml(text || "", "link") }), [text]);
  return (
    <div
      className="card-md text-[13.5px] leading-relaxed tracking-tight text-[var(--mk-ink)] [&_li]:ml-4 [&_ol]:list-decimal [&_p+p]:mt-2 [&_ul]:list-disc [&_ul]:mt-1 [&_ol]:mt-1"
      onClick={(e) => {
        const ref = (e.target as HTMLElement).closest<HTMLElement>("[data-ref]");
        if (ref?.dataset.ref) window.open(`/event/${ref.dataset.ref}`, "_blank", "noopener");
      }}
      dangerouslySetInnerHTML={html}
    />
  );
}

const chip =
  "inline-flex items-center gap-1 rounded-[3px] border border-[var(--mk-rule)] bg-white px-2 py-1 text-left text-[12px] tracking-tight text-[var(--mk-ink-2)] hover:border-[var(--mk-indigo)] hover:text-[var(--mk-ink)] disabled:opacity-50";

export default function ComposeAI({
  getDoc,
  layerId,
  spaces,
  category,
  topic,
  describeFields,
  onResult,
  onUndo,
}: {
  /** The card as it stands now. */
  getDoc: () => ComposeDoc;
  layerId?: number | null;
  /** Spaces the card could go in, so the person can ask to move it. */
  spaces?: { layerId: number; label: string }[];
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
  const [busy, setBusy] = useState<null | "chat">(null);
  const [err, setErr] = useState<string | null>(null);
  const [attached, setAttached] = useState<Attachment[]>([]);
  const [dropping, setDropping] = useState(false);
  const [stages, setStages] = useState<AiStage[]>(FILL_STAGES);
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => () => abort.current?.abort(), []);
  // Braces matter: newer browsers return a promise from scrollIntoView, and
  // React would try to call whatever an effect returns as its cleanup.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [turns, busy]);
  // The composer grows with what's typed, up to a few lines.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const ctx = () => ({ layerId: layerId ?? undefined, category, topic, cards: [], ...(spaces?.length ? { spaces: spaces.slice(0, 80) } : {}) });

  // Card details: changed when the person asked, otherwise only filled in
  // while empty and only when the doc itself changed. A chat turn never
  // touches them, whatever the server sends.
  const keepFields = (r: ComposeResult, ask: string): ComposeResult => {
    const f = r.fields ?? {};
    if (/\b(title|description|phase|roles?|role types?)\b/i.test(ask)) return r;
    if (!r.blocks) return { ...r, fields: {} };
    const d = getDoc();
    const out: ComposeFields = {};
    if (f.title && !d.title.trim()) out.title = f.title;
    if (f.description && !d.description.trim()) out.description = f.description;
    if (f.phase && !d.phase) out.phase = f.phase;
    if (f.roleTypes?.length && !d.roleTypes.length) out.roleTypes = f.roleTypes;
    return { ...r, fields: out };
  };

  const finish = (raw: ComposeResult, base: Turn[], fallback: string) => {
    const r = keepFields(raw, base.at(-1)?.text ?? "");
    const changed = onResult(r);
    const filled = describeFields(r.fields);
    const parts = [
      changed && r.moveTo && r.moveTo.layerId !== (layerId ?? null) ? `Moved to ${r.moveTo.label}` : "",
      r.blocks ? `Doc updated${r.imagesMade ? ` · ${r.imagesMade} image${r.imagesMade > 1 ? "s" : ""} made` : ""}` : "",
      filled.length ? `Filled ${filled.join(", ")}` : "",
    ].filter(Boolean);
    setTurns([
      ...base,
      {
        role: "ai",
        text: r.reply || fallback,
        note: parts.join(" · ") || undefined,
        undoable: changed && (!!r.blocks || filled.length > 0 || !!r.moveTo),
        suggestions: r.suggestions?.length ? r.suggestions : undefined,
        canDraft: !r.blocks && !!r.canDraft,
      },
    ]);
  };

  const uploadingImages = attached.some((a) => !a.url);
  const ready = attached.filter((a) => a.url).map((a) => a.url as string);

  const attach = (files: File[]) => {
    if (!files.length) return;
    setErr(null);
    for (const f of files) {
      const a: Attachment = { key: Math.random().toString(36).slice(2), preview: URL.createObjectURL(f) };
      setAttached((xs) => [...xs, a]);
      uploadImage(f)
        .then((url) => setAttached((xs) => xs.map((x) => (x.key === a.key ? { ...x, url } : x))))
        .catch(() => {
          setErr(`Couldn't upload ${f.name || "an image"}. Try again.`);
          setAttached((xs) => xs.filter((x) => x.key !== a.key));
          URL.revokeObjectURL(a.preview);
        });
    }
  };
  const unattach = (key: string) =>
    setAttached((xs) => {
      const gone = xs.find((x) => x.key === key);
      if (gone) URL.revokeObjectURL(gone.preview);
      return xs.filter((x) => x.key !== key);
    });

  const send = async (text: string) => {
    const images = ready;
    const ask = text.trim() || (images.length ? `Place the image${images.length > 1 ? "s" : ""} I attached in the doc where ${images.length > 1 ? "they fit" : "it fits"} best.` : "");
    if (!ask || busy || uploadingImages) return;
    const base: Turn[] = [
      ...turns.map((t) => ({ ...t, undoable: false, suggestions: undefined, canDraft: false })),
      { role: "user", text: ask, ...(images.length ? { images } : {}) },
    ];
    setTurns(base);
    setInput("");
    attached.forEach((a) => URL.revokeObjectURL(a.preview));
    setAttached([]);
    setErr(null);
    setStages(chatStages(ask, images.length));
    setBusy("chat");
    abort.current = new AbortController();
    try {
      const r = await askAI<ComposeResult>(
        "compose",
        { ...ctx(), action: "chat", doc: getDoc(), messages: base.map((t) => ({ role: t.role, text: withImages(t) })) },
        abort.current.signal,
      );
      finish(r, base, "Done.");
    } catch (e) {
      if ((e as { name?: string })?.name === "AbortError") {
        setTurns([...base, { role: "ai", text: "Stopped. Nothing in the doc changed." }]);
        return;
      }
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
    <div
      className={`mk-hard rounded-[6px] bg-white ${dropping ? "outline-2 outline-offset-2 outline-dashed outline-[var(--mk-indigo)]" : ""}`}
      onDragOver={(e) => {
        if (!dragHasFiles(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        setDropping(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false);
      }}
      onDrop={(e) => {
        if (!dragHasFiles(e)) return;
        e.preventDefault();
        setDropping(false);
        const files = imageFilesOf(e.dataTransfer);
        if (files.length) attach(files);
        else setErr("Only images can be added to a message.");
      }}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--mk-ink)] px-3 py-2">
        <span className="inline-flex items-center gap-1.5 text-[13.5px] font-bold tracking-tight">
          <Sparkles className="h-3.5 w-3.5 text-[var(--mk-indigo)]" /> Write with AI
        </span>
      </div>

      <div className="max-h-[52vh] space-y-3 overflow-y-auto px-3 py-3">
        {turns.length === 0 && (
          <div>
            <p className="text-[13.5px] leading-relaxed tracking-tight text-[var(--mk-ink)]">
              Think it through here, then draft. {layerId ? "I've read this space's cards." : "Tell me what the card is about."} Nothing goes into the doc until you ask.
            </p>
            <div className="mt-2.5 flex flex-col items-start gap-1.5">
              {starters(!!layerId, getDoc().blocks.length > 0 || !!getDoc().title.trim()).map(({ label, ask, Icon }) => (
                <button key={label} type="button" disabled={!!busy || uploadingImages} onClick={() => send(ask)} className={chip}>
                  <Icon className="h-3 w-3 shrink-0 text-[var(--mk-indigo)]" /> {label}
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((t, i) =>
          t.role === "user" ? (
            <div key={i} className="ml-6 rounded-[5px] bg-[var(--mk-indigo-soft)] px-3 py-2 text-[13.5px] tracking-tight">
              {t.images?.length ? (
                <div className="mb-1.5 flex flex-wrap gap-1.5">
                  {t.images.map((u) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={u} src={u} alt="" className="h-12 w-12 rounded-[3px] border border-[var(--mk-rule)] object-cover" />
                  ))}
                </div>
              ) : null}
              {t.text}
            </div>
          ) : (
            <div key={i} className="mr-2">
              <Reply text={t.text} />
              {t.canDraft && !busy && (
                <button
                  type="button"
                  onClick={() => send("Draft that into the doc.")}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--mk-ink)] bg-white px-2.5 py-1 text-[12.5px] font-semibold tracking-tight shadow-[2px_2px_0_var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]"
                >
                  <PenLine className="h-3 w-3" /> Draft this into the doc
                </button>
              )}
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
              {t.suggestions && !busy && (
                <div className="mt-2 flex flex-col items-start gap-1.5">
                  {t.suggestions.map((q) => (
                    <button key={q} type="button" disabled={uploadingImages} onClick={() => send(q)} className={chip}>
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ),
        )}
        {busy && (
          <AiWorking
            stages={stages}
            onStop={() => abort.current?.abort()}
          />
        )}
        {err && <p className="text-[12.5px] text-[var(--mk-amber)]">{err}</p>}
        <div ref={end} />
      </div>

      <div className="space-y-2 border-t border-[var(--mk-rule)] px-3 py-3">
        {turns.length === 0 && (
          <div className="flex flex-wrap gap-1.5">
            {TOOLS.map(({ label, ask, Icon }) => (
              <button key={label} type="button" disabled={!!busy || uploadingImages} onClick={() => send(ask)} className={chip}>
                <Icon className="h-3 w-3" /> {label}
              </button>
            ))}
          </div>
        )}
        {attached.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {attached.map((a) => (
              <span key={a.key} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.preview} alt="" className={`h-14 w-14 rounded-[3px] border border-[var(--mk-ink)] object-cover ${a.url ? "" : "opacity-50"}`} />
                {!a.url && <span className="absolute inset-x-0 bottom-0 bg-white/90 text-center text-[10px] font-semibold">Uploading…</span>}
                <button
                  type="button"
                  onClick={() => unattach(a.key)}
                  className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full border border-[var(--mk-ink)] bg-white"
                  aria-label="Remove image"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex items-end gap-2"
        >
          <textarea
            ref={box}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={(e) => {
              const files = imageFilesOf(e.clipboardData, true);
              if (!files.length) return;
              e.preventDefault();
              attach(files);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={1}
            placeholder={turns.length ? "Reply, or say what to draft…" : "Ask anything, or say what to draft…"}
            className={`${field} max-h-40 resize-none py-2 text-[13.5px]`}
            aria-label="Chat with the AI about this card"
          />
          <label className={`${btn.plain} h-9 w-9 shrink-0 cursor-pointer`} title="Add images" aria-label="Add images">
            <Paperclip className="h-4 w-4" />
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                attach(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
          </label>
          <button type="submit" disabled={!!busy || uploadingImages || (!input.trim() && !ready.length)} className={`${btn.primary} h-9 w-9 shrink-0`} aria-label="Send">
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
