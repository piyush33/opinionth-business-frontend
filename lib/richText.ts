// The rich text editor's document as markdown: the same small subset
// lib/blocks renders (headings, lists, quotes, code, rules, bold, italic,
// strike, code spans and links), so what you see while writing is what the
// card, the details page, the AI and the exports get. Loading goes the other
// way through mdToHtml.
import type { JSONContent } from "@tiptap/react";
import { mdToHtml } from "@/lib/blocks";

/** Markdown for the editor to load. */
export const mdToEditorHtml = (md: string) => mdToHtml(md || "", "text");

type Mark = NonNullable<JSONContent["marks"]>[number];
// Outermost first: links wrap emphasis, code sits innermost.
const ORDER = ["link", "bold", "italic", "strike", "code"];
const rank = (m: Mark) => ORDER.indexOf(m.type);
const same = (a: Mark, b: Mark) => a.type === b.type && (a.type !== "link" || a.attrs?.href === b.attrs?.href);

const open = (m: Mark) => (m.type === "bold" ? "**" : m.type === "italic" ? "_" : m.type === "strike" ? "~~" : m.type === "code" ? "`" : m.type === "link" ? "[" : "");
const close = (m: Mark) =>
  m.type === "link" ? `](${String(m.attrs?.href ?? "").replace(/[()\s]/g, encodeURIComponent)})` : open(m);

/** Plain text that would otherwise read as formatting. */
const escapeText = (s: string) =>
  s
    .replace(/[\\`*[\]]/g, "\\$&")
    .replace(/~~/g, "\\~\\~")
    // _ only at a word edge (snake_case and @jane_doe stay as typed)
    .replace(/(^|[^\w\\])_|_(?![\w])/g, (m) => m.replace("_", "\\_"));

/** A line that starts like a heading, list, quote or rule stays a plain line. */
const escapeLineStart = (line: string) =>
  line.replace(/^(\s*)(#{1,6}\s|>|[-+•](\s|$)|(\d{1,9})([.)])(\s|$))/, (_m, ws: string, mk: string, _a, num?: string, dot?: string, rest?: string) =>
    num ? `${ws}${num}\\${dot}${rest ?? ""}` : `${ws}\\${mk}`,
  );

function inlineMd(nodes: JSONContent[] = []): string {
  let out = "";
  const active: Mark[] = [];
  const closeTo = (keep: number) => {
    while (active.length > keep) out += close(active.pop()!);
  };
  for (const n of nodes) {
    if (n.type === "hardBreak") {
      closeTo(0);
      out += "\n";
      continue;
    }
    if (n.type !== "text" || !n.text) continue;
    const marks = (n.marks ?? []).filter((m) => rank(m) >= 0).sort((a, b) => rank(a) - rank(b));
    // Keep the longest run of marks already open, close the rest.
    let k = 0;
    while (k < active.length && k < marks.length && same(active[k], marks[k])) k++;
    closeTo(k);
    const isCode = marks.some((m) => m.type === "code");
    let text = n.text;
    // Spaces sit outside the markers ("**bold** " not "**bold **").
    const lead = marks.length > k ? /^\s*/.exec(text)![0] : "";
    if (lead) {
      out += lead;
      text = text.slice(lead.length);
    }
    const trail = /\s*$/.exec(text)![0];
    if (trail.length === text.length) {
      out += text;
      continue;
    }
    for (const m of marks.slice(k)) {
      out += open(m);
      active.push(m);
    }
    out += isCode ? text.slice(0, text.length - trail.length).replace(/`/g, "'") : escapeText(text.slice(0, text.length - trail.length));
    if (trail) {
      closeTo(0);
      out += trail;
    }
  }
  closeTo(0);
  return out;
}

const indent = (text: string, pad: string, first: string) =>
  text
    .split("\n")
    .map((l, i) => (i === 0 ? first + l : l ? pad + l : l))
    .join("\n");

function blockMd(n: JSONContent): string {
  const kids = n.content ?? [];
  switch (n.type) {
    case "paragraph":
      return inlineMd(kids).split("\n").map(escapeLineStart).join("\n");
    case "heading": {
      const level = Math.min(4, Math.max(2, Number(n.attrs?.level) || 2));
      return `${"#".repeat(level)} ${inlineMd(kids).replace(/\n/g, " ")}`;
    }
    case "bulletList":
      return kids.map((li) => indent(itemMd(li), "  ", "- ")).join("\n");
    case "orderedList": {
      const start = Number(n.attrs?.start) || 1;
      return kids
        .map((li, i) => {
          const mark = `${start + i}. `;
          return indent(itemMd(li), " ".repeat(mark.length), mark);
        })
        .join("\n");
    }
    case "blockquote":
      return kids
        .map(blockMd)
        .join("\n\n")
        .split("\n")
        .map((l) => (l ? `> ${l}` : ">"))
        .join("\n");
    case "codeBlock":
      return "```\n" + kids.map((t) => t.text ?? "").join("") + "\n```";
    case "horizontalRule":
      return "---";
    default:
      return kids.length ? kids.map(blockMd).join("\n\n") : "";
  }
}

// A list item's paragraphs and nested lists, one per line (no blank lines, so
// the list stays one list).
const itemMd = (li: JSONContent) => (li.content ?? []).map(blockMd).filter((s) => s !== "").join("\n") || " ";

export function editorJsonToMd(doc: JSONContent): string {
  return (doc.content ?? [])
    .map(blockMd)
    .join("\n\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\s+$/, "");
}
