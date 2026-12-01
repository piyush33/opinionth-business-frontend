"use client";

// Export and share for an artifact (or any hybrid card): PDF, Markdown,
// HTML, copy as rich text, and an opt-in public link the author can turn on
// and off. Used on the card page, in the Artifacts modal and on the public page.
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Copy, Download, Globe, Link2, Lock } from "lucide-react";
import { btn } from "@/components/app/ui";
import { readAuth } from "@/lib/ai/client";
import { copyRich, exportHtml, exportMarkdown, exportPdf, publicLink, type ArtifactDoc } from "@/lib/blocks";

export async function setShared(cardId: number, on: boolean): Promise<string | null> {
  const { token, orgId } = readAuth();
  if (!token || !orgId) throw new Error("Please sign in again.");
  const res = await fetch(`/nest-api/orgs/${orgId}/homefeed/item/${cardId}/share`, {
    method: on ? "POST" : "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error((Array.isArray(json?.message) ? json.message[0] : json?.message) || "Couldn't change sharing.");
  return json?.shareToken ?? null;
}

export function ExportMenu({ doc, size = "md", align = "right" }: { doc: ArtifactDoc; size?: "sm" | "md"; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const flash = (s: string) => {
    setNote(s);
    setTimeout(() => setNote(null), 2200);
  };
  const run = async (fn: () => unknown, done?: string) => {
    setOpen(false);
    try {
      await fn();
      if (done) flash(done);
    } catch {
      flash("Couldn't export. Try again.");
    }
  };
  const pad = size === "sm" ? "px-2.5 py-1 text-[12.5px]" : "px-3 py-1.5 text-[13.5px]";
  const items: [string, string, () => unknown, string?][] = [
    ["PDF", "Print or save as PDF", () => exportPdf(doc)],
    ["Markdown", ".md, charts as tables", () => exportMarkdown(doc), "Downloaded"],
    ["HTML", "One interactive file", () => exportHtml(doc), "Downloaded"],
    ["Copy as rich text", "Paste into Docs, Notion, Medium", () => copyRich(doc), "Copied"],
  ];
  return (
    <div ref={ref} className="relative inline-flex items-center gap-2">
      <button type="button" onClick={() => setOpen((o) => !o)} className={`${btn.plain} ${pad}`} aria-haspopup="menu" aria-expanded={open}>
        <Download className="h-3.5 w-3.5" /> Export <ChevronDown className="h-3 w-3" />
      </button>
      {note && <span className="text-[12px] font-semibold text-[var(--mk-indigo)]">{note}</span>}
      {open && (
        <div
          role="menu"
          className={`absolute top-full z-50 mt-1.5 w-60 overflow-hidden rounded-[5px] border border-[var(--mk-ink)] bg-white shadow-[3px_3px_0_var(--mk-ink)] ${align === "right" ? "right-0" : "left-0"}`}
        >
          {items.map(([label, hint, fn, done]) => (
            <button
              key={label}
              role="menuitem"
              type="button"
              onClick={() => run(fn, done)}
              className="block w-full px-3 py-2 text-left hover:bg-[var(--mk-indigo-soft)]"
            >
              <span className="block text-[13.5px] font-semibold tracking-tight">{label}</span>
              <span className="block text-[11.5px] text-[var(--mk-ink-2)]">{hint}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The public link: author toggles it; anyone who can see the card can copy a live link. */
export function ShareControl({
  cardId,
  shareToken,
  canShare,
  onChange,
  size = "md",
}: {
  cardId: number;
  shareToken?: string | null;
  canShare: boolean;
  onChange?: (token: string | null) => void;
  size?: "sm" | "md";
}) {
  const [token, setToken] = useState<string | null>(shareToken ?? null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setToken(shareToken ?? null), [shareToken]);
  const pad = size === "sm" ? "px-2.5 py-1 text-[12.5px]" : "px-3 py-1.5 text-[13.5px]";

  const toggle = async () => {
    setBusy(true);
    setErr(null);
    try {
      const t = await setShared(cardId, !token);
      setToken(t);
      onChange?.(t);
      if (t) await copy(t);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't change sharing.");
    } finally {
      setBusy(false);
    }
  };
  const copy = async (t = token) => {
    if (!t) return;
    try {
      await navigator.clipboard.writeText(publicLink(t));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy the public link", publicLink(t));
    }
  };

  if (!canShare && !token) return null;
  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      {canShare && (
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          className={`${token ? btn.quiet : btn.plain} ${pad}`}
          title={token ? "Anyone with the link can view. Click to stop sharing." : "Create a public, read-only link"}
        >
          {token ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
          {busy ? "…" : token ? "Public link on" : "Share publicly"}
        </button>
      )}
      {token && (
        <button type="button" onClick={() => copy()} className={`${btn.plain} ${pad}`}>
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Link copied" : "Copy link"}
        </button>
      )}
      {token && (
        <a href={`/a/${token}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--mk-indigo)] hover:underline">
          <Link2 className="h-3 w-3" /> Open
        </a>
      )}
      {err && <span className="text-[12px] text-[var(--mk-amber)]">{err}</span>}
    </div>
  );
}
