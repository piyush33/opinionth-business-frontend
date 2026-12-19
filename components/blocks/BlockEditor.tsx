"use client";

// Writing a hybrid card: an ordered list of blocks (text, image, chart,
// video, audio, interactive HTML) that read as one plane. Each block edits in place, can
// move up or down, and the whole card can be previewed exactly as it posts.
import { IMAGE_ACCEPT, imageProblem } from "@/lib/imageUpload";
import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { ArrowDown, ArrowUp, BarChart3, Camera, Circle, Code2, Eye, Film, ImagePlus, Mic, MonitorUp, Music, PenLine, Trash2, Type, Upload } from "lucide-react";
import Recorder, { canRecord, type RecSource } from "@/components/blocks/Recorder";
import BlockView from "@/components/blocks/BlockView";
import RichTextEditor from "@/components/RichTextEditor";
import { btn, field, tag } from "@/components/app/ui";
import {
  chartSvg,
  chartToCsv,
  csvToChart,
  newBlock,
  type Block,
  type BlockType,
  type ChartBlock,
  type ChartKind,
  type HtmlBlock,
  type ImageBlock,
  type MediaBlock,
  mediaEmbed,
  mediaHtml,
} from "@/lib/blocks";
import { AUDIO_ACCEPT, VIDEO_ACCEPT, isMediaFile, mediaKind, posterOf, uploadMedia } from "@/lib/mediaUpload";
import { UPLOAD_ORIGIN } from "@/lib/api";

// The same picture pasted twice (say into the AI chat, then into the doc)
// uploads once, so it has one link and the doc can tell it's already there.
const uploaded = new Map<string, Promise<string>>();
const hashOf = async (file: File) => {
  try {
    const d = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, "0")).join("");
  } catch {
    return null; // no WebCrypto (plain http on a LAN address): just upload
  }
};

export async function uploadImage(file: File): Promise<string> {
  const key = await hashOf(file);
  if (!key) return upload(file);
  const hit = uploaded.get(key);
  if (hit) return hit;
  const p = upload(file);
  uploaded.set(key, p);
  p.catch(() => uploaded.delete(key));
  return p;
}

async function upload(file: File): Promise<string> {
  const problem = imageProblem(file);
  if (problem) throw new Error(problem);
  const form = new FormData();
  form.append("file", file);
  const res = await axios.post(`${UPLOAD_ORIGIN}/uploads/feed-item`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data.imageUrl as string;
}

/**
 * Image files carried by a paste or a drop. A paste that also carries text
 * (a copy from Word, Docs or a sheet adds a picture of the text) is text.
 */
export function imageFilesOf(dt: DataTransfer | null, paste = false): File[] {
  if (!dt) return [];
  if (paste && dt.getData("text/plain").trim()) return [];
  const files = Array.from(dt.files ?? []);
  if (!files.length)
    for (const it of Array.from(dt.items ?? [])) {
      const f = it.kind === "file" ? it.getAsFile() : null;
      if (f) files.push(f);
    }
  return files.filter((f) => f.type.startsWith("image/"));
}

/** Whether a drag carries files (their types aren't readable until the drop). */
export const dragHasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");

const ADDERS: { type: BlockType; label: string; Icon: typeof Type }[] = [
  { type: "text", label: "Text", Icon: Type },
  { type: "image", label: "Image", Icon: ImagePlus },
  { type: "chart", label: "Chart", Icon: BarChart3 },
  { type: "video", label: "Video", Icon: Film },
  { type: "audio", label: "Audio", Icon: Music },
  { type: "html", label: "Interactive", Icon: Code2 },
];

const small = "px-2.5 py-1 text-[12.5px]";
const iconBtn =
  "grid h-7 w-7 place-items-center rounded-[4px] text-[var(--mk-ink-2)] hover:bg-[var(--mk-indigo-soft)] hover:text-[var(--mk-ink)] disabled:opacity-30";

export default function BlockEditor({ value, onChange }: { value: Block[]; onChange: (b: Block[]) => void }) {
  const [preview, setPreview] = useState(false);
  // Pasted or dropped images: a local preview per block while it uploads.
  const [uploading, setUploading] = useState<Record<string, string>>({});
  const [dropping, setDropping] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  // Uploads finish later, so they apply to the latest blocks, not a stale copy.
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const commit = (next: Block[]) => {
    latest.current = next;
    onChange(next);
  };

  /** Upload images into the doc: into an empty image block, else after `after`. */
  const addImages = (files: File[], target: EventTarget | null) => {
    if (!files.length) return;
    setUploadErr(null);
    const el = target instanceof Element ? target.closest("[data-block-id]") : null;
    const at = el ? latest.current.findIndex((b) => b.id === el.getAttribute("data-block-id")) : -1;
    const next = latest.current.slice();
    const ids: string[] = [];
    const slot = at >= 0 ? next[at] : undefined;
    const fill = slot?.type === "image" && !slot.url && !uploading[slot.id] ? slot.id : null;
    let pos = at >= 0 ? at + 1 : next.length;
    files.forEach((f, k) => {
      if (k === 0 && fill) ids.push(fill);
      else {
        const b = newBlock("image");
        next.splice(pos++, 0, b);
        ids.push(b.id);
      }
    });
    commit(next);
    const previews = files.map((f) => URL.createObjectURL(f));
    setUploading((u) => ({ ...u, ...Object.fromEntries(ids.map((id, k) => [id, previews[k]])) }));
    files.forEach((f, k) => {
      const id = ids[k];
      uploadImage(f)
        .then((url) => {
          // Already in the doc (pasted before, or placed by the AI): don't add it again.
          if (latest.current.some((b) => b.id !== id && b.type === "image" && b.url === url)) {
            setUploadErr("That image is already in the doc.");
            commit(id === fill ? latest.current : latest.current.filter((b) => b.id !== id));
            return;
          }
          commit(latest.current.map((b) => (b.id === id && b.type === "image" ? { ...b, url } : b)));
        })
        .catch(() => {
          setUploadErr(`Couldn't upload ${f.name || "an image"}. Try again.`);
          // Drop the block it made; a block that was already there stays.
          if (id !== fill) commit(latest.current.filter((b) => b.id !== id || (b.type === "image" && b.url)));
        })
        .finally(() => {
          URL.revokeObjectURL(previews[k]);
          setUploading((u) => {
            const rest = { ...u };
            delete rest[id];
            return rest;
          });
        });
    });
  };
  /** Dropped audio or video: a block each, after the block it landed on, uploading in place. */
  const addMedia = (files: File[], target: EventTarget | null) => {
    const el = target instanceof Element ? target.closest("[data-block-id]") : null;
    const at = el ? latest.current.findIndex((b) => b.id === el.getAttribute("data-block-id")) : -1;
    const next = latest.current.slice();
    let pos = at >= 0 ? at + 1 : next.length;
    const made = files.map((f) => {
      const b = { ...(newBlock(mediaKind(f)) as MediaBlock) };
      next.splice(pos++, 0, b);
      return b.id;
    });
    commit(next);
    setPendingMedia((m) => ({ ...m, ...Object.fromEntries(made.map((id, k) => [id, files[k]])) }));
  };
  const [pendingMedia, setPendingMedia] = useState<Record<string, File>>({});
  // A block added by Record opens its recorder straight away.
  const [pendingRecord, setPendingRecord] = useState<Record<string, RecSource>>({});
  const record = (source: RecSource) => {
    const b = newBlock(source === "mic" ? "audio" : "video");
    commit([...latest.current, b]);
    setPendingRecord((r) => ({ ...r, [b.id]: source }));
  };
  const set = (i: number, b: Block) => onChange(value.map((x, k) => (k === i ? b : x)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = value.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const remove = (i: number) => onChange(value.filter((_, k) => k !== i));
  const add = (type: BlockType, at = value.length) => {
    const next = value.slice();
    next.splice(at, 0, newBlock(type));
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={tag}>One plane: text, images, charts, video, audio and interactive blocks · paste or drop images and media anywhere</p>
        <button type="button" onClick={() => setPreview((p) => !p)} className={`${btn.plain} ${small}`}>
          {preview ? <PenLine className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {preview ? "Edit" : "Preview"}
        </button>
      </div>

      {preview ? (
        <div className="rounded-[5px] border border-[var(--mk-ink)] bg-white p-5 text-[15.5px] leading-relaxed">
          {value.length ? <BlockView blocks={value} /> : <p className="text-[var(--mk-ink-2)]">Nothing to preview yet.</p>}
        </div>
      ) : (
        <div
          className={`space-y-3 rounded-[6px] outline-offset-4 ${dropping ? "outline-2 outline-dashed outline-[var(--mk-indigo)]" : ""}`}
          onPaste={(e) => {
            const files = imageFilesOf(e.clipboardData, true);
            if (!files.length) return;
            e.preventDefault();
            addImages(files, e.target);
          }}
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
            const media = Array.from(e.dataTransfer.files ?? []).filter(isMediaFile);
            if (files.length) addImages(files, e.target);
            if (media.length) addMedia(media, e.target);
            if (!files.length && !media.length) setUploadErr("Only images, video and audio can be dropped into the doc.");
          }}
        >
          {value.map((b, i) => (
            <div key={b.id} data-block-id={b.id} className="rounded-[5px] border border-[var(--mk-ink)] bg-white">
              <div className="flex items-center gap-1 border-b border-[var(--mk-rule)] px-2 py-1">
                <span className={`${tag} flex-1 pl-1`}>{ADDERS.find((a) => a.type === b.type)?.label}</span>
                <button type="button" className={iconBtn} onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" className={iconBtn} onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label="Move down">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button type="button" className={iconBtn} onClick={() => remove(i)} aria-label="Remove block">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className={b.type === "text" ? "" : "p-3"}>
                {b.type === "text" && <TextEdit md={b.md} onChange={(md) => set(i, { ...b, md })} />}
                {b.type === "image" && <ImageEdit block={b} uploading={uploading[b.id]} onChange={(nb) => set(i, nb)} />}
                {b.type === "chart" && <ChartEdit block={b} onChange={(nb) => set(i, nb)} />}
                {b.type === "html" && <HtmlEdit block={b} onChange={(nb) => set(i, nb)} />}
                {(b.type === "video" || b.type === "audio") && (
                  <MediaEdit
                    block={b}
                    file={pendingMedia[b.id]}
                    autoRecord={pendingRecord[b.id]}
                    onRecordTaken={() =>
                      setPendingRecord((r) => {
                        const rest = { ...r };
                        delete rest[b.id];
                        return rest;
                      })
                    }
                    onFileTaken={() =>
                      setPendingMedia((m) => {
                        const rest = { ...m };
                        delete rest[b.id];
                        return rest;
                      })
                    }
                    onChange={(nb) => commit(latest.current.map((x) => (x.id === nb.id ? nb : x)))}
                  />
                )}
              </div>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2 rounded-[5px] border border-dashed border-[#b6b8c2] p-2.5">
            <span className={`${tag} pr-1`}>Add</span>
            {ADDERS.map(({ type, label, Icon }) => (
              <button key={type} type="button" onClick={() => add(type)} className={`${btn.plain} ${small}`}>
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
            <button type="button" onClick={() => record("camera")} className={`${btn.plain} ${small}`} title="Record a video with your camera, your screen, or audio">
              <Circle className="h-3.5 w-3.5 fill-[#d92d20] text-[#d92d20]" /> Record
            </button>
          </div>
          {uploadErr && <p className="text-[12px] text-[var(--mk-amber)]">{uploadErr}</p>}
        </div>
      )}
    </div>
  );
}

/** A video or audio block: upload a file, or paste a link (YouTube, Vimeo, Loom, Drive, Spotify, SoundCloud or a file). */
function MediaEdit({
  block,
  file,
  onFileTaken,
  autoRecord,
  onRecordTaken,
  onChange,
}: {
  block: MediaBlock;
  /** A file dropped into the doc for this block, to upload now. */
  file?: File;
  onFileTaken: () => void;
  /** Open the recorder on this source as the block appears. */
  autoRecord?: RecSource;
  onRecordTaken: () => void;
  onChange: (b: MediaBlock) => void;
}) {
  const [recording, setRecording] = useState<RecSource | null>(null);
  // Known only in the browser (after hydration), so server and client match.
  const [canRec, setCanRec] = useState<Record<RecSource, boolean> | null>(null);
  useEffect(() => setCanRec({ camera: canRecord("camera"), screen: canRecord("screen"), mic: canRecord("mic") }), []);
  useEffect(() => {
    if (!autoRecord) return;
    onRecordTaken();
    setRecording(autoRecord);
     
  }, [autoRecord]);
  const [progress, setProgress] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [link, setLink] = useState(block.url);
  const latestBlock = useRef(block);
  latestBlock.current = block;
  const video = block.type === "video";

  // A file whose upload failed is kept here, so it can be retried (a
  // recording can't be picked again from disk).
  const [failed, setFailed] = useState<File | null>(null);
  const failedUrl = useMemo(() => (failed ? URL.createObjectURL(failed) : null), [failed]);
  useEffect(
    () => () => {
      if (failedUrl) URL.revokeObjectURL(failedUrl);
    },
    [failedUrl],
  );
  const pick = async (f?: File | null) => {
    if (!f) return;
    setErr(null);
    setFailed(null);
    setProgress(0);
    try {
      // A still to show while the video loads (best effort, alongside the upload).
      const poster =
        latestBlock.current.type === "video"
          ? posterOf(f)
              .then((p) => (p ? uploadImage(p) : undefined))
              .catch(() => undefined)
          : Promise.resolve(undefined);
      const url = await uploadMedia(f, setProgress);
      onChange({ ...latestBlock.current, url, caption: latestBlock.current.caption || f.name.replace(/\.[^.]+$/, ""), poster: await poster });
      setLink(url);
    } catch (e) {
      setFailed(f);
      setErr(e instanceof Error ? e.message : "Upload failed. Try again, or paste a link.");
    } finally {
      setProgress(null);
    }
  };
  useEffect(() => {
    if (!file) return;
    onFileTaken();
    void pick(file);
     
  }, [file]);

  const embed = block.url ? mediaEmbed(block.url) : null;
  // Keyed on the link alone, so typing a caption doesn't reload the player.
  const preview = useMemo(() => ({ __html: block.url && mediaEmbed(block.url) ? mediaHtml({ ...block, caption: undefined }) : "" }), [block.url, block.type]);
  return (
    <div className="space-y-2">
      <style>{BLOCK_CSS_MEDIA}</style>
      {recording ? (
        <Recorder
          key={recording}
          source={recording}
          onCancel={() => setRecording(null)}
          onDone={(f) => {
            setRecording(null);
            void pick(f);
          }}
        />
      ) : progress != null ? (
        <div className="rounded-[4px] border border-[var(--mk-rule)] bg-[var(--mk-paper)] px-4 py-5 text-[13px]">
          <p className="mb-2 font-semibold">Uploading {video ? "video" : "audio"}… {Math.round(progress * 100)}%</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--mk-rule)]">
            <div className="h-full bg-[var(--mk-indigo)] transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        </div>
      ) : preview.__html ? (
        <div dangerouslySetInnerHTML={preview} />
      ) : (
        <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[4px] border border-dashed border-[#b6b8c2] bg-[var(--mk-paper)] px-4 py-6 text-center text-[13px] text-[var(--mk-ink-2)] hover:border-[var(--mk-indigo)]">
          {video ? <Film className="h-5 w-5" /> : <Music className="h-5 w-5" />}
          {video ? "Choose or drop a video (MP4, WebM, MOV, up to 200 MB)" : "Choose or drop audio (MP3, M4A, WAV, OGG, up to 50 MB)"}
          <span className="text-[12px]">or paste a link below</span>
          <input type="file" accept={video ? VIDEO_ACCEPT : AUDIO_ACCEPT} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
      )}
      {!recording && progress == null && canRec && (
        <div className="flex flex-wrap items-center gap-2">
          <span className={`${tag} pr-0.5`}>Record</span>
          {(video
            ? ([
                ["camera", "Camera", Camera],
                ["screen", "Screen", MonitorUp],
              ] as const)
            : ([["mic", "Microphone", Mic]] as const)
          ).map(([src, label, Icon]) =>
            canRec[src] ? (
              <button key={src} type="button" onClick={() => setRecording(src)} className={`${btn.plain} px-2.5 py-1 text-[12.5px]`}>
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ) : null,
          )}
          {video && block.url === "" && (
            <button type="button" onClick={() => onChange({ ...block, type: "audio" })} className="text-[12px] text-[var(--mk-ink-2)] underline-offset-2 hover:underline">
              Audio only instead
            </button>
          )}
          {!canRec[video ? "camera" : "mic"] && <span className="text-[11.5px] text-[var(--mk-ink-2)]">Recording isn&apos;t available in this browser.</span>}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <input
          value={link}
          onChange={(e) => {
            const v = e.target.value.trim();
            setLink(v);
            setErr(null);
            if (!v || mediaEmbed(v)) onChange({ ...block, url: v, poster: undefined });
          }}
          onBlur={() => link && !mediaEmbed(link) && setErr("Paste an https link.")}
          placeholder={video ? "or paste a YouTube, Vimeo, Loom, Drive or video file link" : "or paste a Spotify, SoundCloud or audio file link"}
          className={`${field} min-w-[12rem] flex-1 py-1.5 text-[13px]`}
        />
        {block.url && progress == null && (
          <label className={`${btn.plain} cursor-pointer px-2.5 py-1.5 text-[12.5px]`}>
            <Upload className="h-3.5 w-3.5" /> Replace
            <input type="file" accept={video ? VIDEO_ACCEPT : AUDIO_ACCEPT} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        )}
      </div>
      {embed?.kind === "iframe" && <p className="text-[11.5px] text-[var(--mk-ink-2)]">Plays from {embed.provider}.</p>}
      <input
        value={block.caption ?? ""}
        onChange={(e) => onChange({ ...block, caption: e.target.value })}
        placeholder="Caption (optional)"
        className={`${field} py-1.5 text-[13px]`}
      />
      {failed && progress == null && (
        <div className="flex flex-wrap items-center gap-2 rounded-[4px] border border-[var(--mk-amber)] bg-white px-3 py-2 text-[12.5px]">
          <span className="min-w-0 flex-1 truncate">
            <span className="font-semibold">{failed.name}</span> · {(failed.size / 1024 / 1024).toFixed(1)} MB, not uploaded yet
          </span>
          <button type="button" onClick={() => void pick(failed)} className={`${btn.primary} px-2.5 py-1 text-[12.5px]`}>
            <Upload className="h-3.5 w-3.5" /> Retry upload
          </button>
          <a href={failedUrl ?? undefined} download={failed.name} className="font-semibold text-[var(--mk-indigo)] hover:underline">
            Save a copy
          </a>
          <button type="button" onClick={() => setFailed(null)} className="text-[var(--mk-ink-2)] hover:underline">
            Discard
          </button>
        </div>
      )}
      {err && <p className="text-[12px] text-[var(--mk-amber)]">{err}</p>}
    </div>
  );
}

const BLOCK_CSS_MEDIA = `
.blk-video{display:block;width:100%;max-height:60vh;background:#0d0e18;border-radius:4px}
.blk-audio{display:block;width:100%}
.blk-embed{position:relative;width:100%;border:1px solid #e1e3ea;border-radius:4px;overflow:hidden;background:#0d0e18}
.blk-embed iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.blk-embed-video{aspect-ratio:16/9}
.blk-embed-audio{height:166px;background:#fff}
.blk-embed-audio.blk-embed-tall{height:352px}
`;

function TextEdit({ md, onChange }: { md: string; onChange: (s: string) => void }) {
  return (
    <>
      <RichTextEditor
        value={md}
        onChange={onChange}
        bare
        minHeight={96}
        label="Text block"
        placeholder={"Write here. Use the toolbar, or type - for a list, 1. for numbers, ## for a heading. @ mentions someone, @123 cites a card."}
      />
    </>
  );
}

function ImageEdit({ block, uploading, onChange }: { block: ImageBlock; uploading?: string; onChange: (b: ImageBlock) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const pick = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      onChange({ ...block, url: await uploadImage(file) });
    } catch {
      setErr("Upload failed. Try again, or paste an image link.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2">
      {uploading && !block.url ? (
        <div className="relative w-fit">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={uploading} alt="" className="max-h-72 rounded-[4px] border border-[var(--mk-rule)] opacity-60" />
          <span className={`${tag} absolute left-2 top-2 bg-white px-1.5 py-0.5`}>Uploading…</span>
        </div>
      ) : block.url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={block.url} alt={block.caption || ""} className="max-h-72 rounded-[4px] border border-[var(--mk-rule)]" />
      ) : (
        <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[4px] border border-dashed border-[#b6b8c2] bg-[var(--mk-paper)] px-4 py-6 text-[13px] text-[var(--mk-ink-2)] hover:border-[var(--mk-indigo)]">
          <ImagePlus className="h-5 w-5" />
          {busy ? "Uploading…" : "Choose, paste or drop an image"}
          <input type="file" accept={IMAGE_ACCEPT} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <input
          value={block.url}
          onChange={(e) => onChange({ ...block, url: e.target.value.trim() })}
          placeholder="or paste an image link (https://…)"
          className={`${field} min-w-[12rem] flex-1 py-1.5 text-[13px]`}
        />
        {block.url && (
          <label className={`${btn.plain} cursor-pointer px-2.5 py-1.5 text-[12.5px]`}>
            Replace
            <input type="file" accept={IMAGE_ACCEPT} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        )}
      </div>
      <input
        value={block.caption ?? ""}
        onChange={(e) => onChange({ ...block, caption: e.target.value })}
        placeholder="Caption (optional)"
        className={`${field} py-1.5 text-[13px]`}
      />
      {err && <p className="text-[12px] text-[var(--mk-amber)]">{err}</p>}
    </div>
  );
}

function ChartEdit({ block, onChange }: { block: ChartBlock; onChange: (b: ChartBlock) => void }) {
  // The table is edited as text, and only applied when it parses.
  const [csv, setCsv] = useState(() => chartToCsv(block));
  const [bad, setBad] = useState(false);
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="space-y-2">
        <div className="flex gap-1">
          {(["bar", "line", "pie"] as ChartKind[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => onChange({ ...block, kind: k })}
              className={`${block.kind === k ? btn.quiet : btn.plain} px-2.5 py-1 text-[12.5px] capitalize`}
            >
              {k}
            </button>
          ))}
        </div>
        <input
          value={block.title ?? ""}
          onChange={(e) => onChange({ ...block, title: e.target.value })}
          placeholder="Chart title"
          className={`${field} py-1.5 text-[13px]`}
        />
        <textarea
          value={csv}
          onChange={(e) => {
            setCsv(e.target.value);
            const parsed = csvToChart(e.target.value);
            setBad(!parsed);
            if (parsed) onChange({ ...block, ...parsed });
          }}
          rows={6}
          spellCheck={false}
          className={`${field} font-mono text-[12.5px] leading-relaxed`}
        />
        <p className="text-[11.5px] text-[#8a8ea0]">
          {bad ? "Needs a header row and at least one data row." : "First row: series names. Then one row per label: Label, value, value. Paste from a sheet works too."}
          {block.kind === "pie" && " A pie uses the first series."}
        </p>
        <input
          value={block.caption ?? ""}
          onChange={(e) => onChange({ ...block, caption: e.target.value })}
          placeholder="Caption: where the numbers come from (optional)"
          className={`${field} py-1.5 text-[13px]`}
        />
      </div>
      <div className="min-w-0 rounded-[4px] border border-[var(--mk-rule)] bg-white p-2">
        {block.title && <p className="mb-1 text-[13px] font-bold">{block.title}</p>}
        <div dangerouslySetInnerHTML={{ __html: chartSvg(block) }} />
      </div>
    </div>
  );
}

function HtmlEdit({ block, onChange }: { block: HtmlBlock; onChange: (b: HtmlBlock) => void }) {
  const [show, setShow] = useState(true);
  return (
    <div className="space-y-2">
      <textarea
        value={block.html}
        onChange={(e) => onChange({ ...block, html: e.target.value })}
        rows={8}
        spellCheck={false}
        placeholder="<!-- HTML, CSS and JavaScript. It runs in a sandbox with no access to Collabrr or your account. -->"
        className={`${field} font-mono text-[12.5px] leading-relaxed`}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-[12.5px] text-[var(--mk-ink-2)]">
          Height
          <input
            type="number"
            min={120}
            max={1600}
            step={20}
            value={block.height ?? 420}
            onChange={(e) => onChange({ ...block, height: Number(e.target.value) || 420 })}
            className={`${field} w-24 py-1 text-[13px]`}
          />
          px
        </label>
        <input
          value={block.caption ?? ""}
          onChange={(e) => onChange({ ...block, caption: e.target.value })}
          placeholder="Caption (optional)"
          className={`${field} min-w-[10rem] flex-1 py-1 text-[13px]`}
        />
        <button type="button" onClick={() => setShow((s) => !s)} className={`${btn.plain} px-2.5 py-1 text-[12.5px]`}>
          {show ? "Hide preview" : "Show preview"}
        </button>
      </div>
      {show && block.html.trim() && (
        <iframe
          className="w-full rounded-[4px] border border-[var(--mk-rule)] bg-white"
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          srcDoc={block.html}
          style={{ height: block.height ?? 420 }}
          title="Interactive block preview"
        />
      )}
      <p className="text-[11.5px] text-[#8a8ea0]">Runs sandboxed: scripts work, but it can't read the page, your login or other cards.</p>
    </div>
  );
}
