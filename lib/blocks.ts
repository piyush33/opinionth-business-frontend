// Hybrid cards: a card's body as blocks in one plane (markdown text, images,
// charts, video, audio and sandboxed interactive HTML). One set of pure functions renders
// them, so the card view, the public link and every export look the same.
// Everything user-written is escaped; HTML blocks only ever run inside a
// sandboxed iframe with no access to the app.

import { mediaUrl } from "@/lib/api";

export type TextBlock = { id: string; type: "text"; md: string };
export type ImageBlock = { id: string; type: "image"; url: string; caption?: string };
export type ChartKind = "bar" | "line" | "pie";
export type ChartBlock = {
  id: string;
  type: "chart";
  kind: ChartKind;
  title?: string;
  labels: string[];
  series: { name: string; values: number[] }[];
  caption?: string;
};
export type HtmlBlock = { id: string; type: "html"; html: string; height?: number; caption?: string };
/** Video or audio: an uploaded file, a direct link, or a page we can embed (YouTube, Vimeo, Loom…). */
export type MediaBlock = { id: string; type: "video" | "audio"; url: string; caption?: string; /** A still shown while the video loads. */ poster?: string };
export type Block = TextBlock | ImageBlock | ChartBlock | HtmlBlock | MediaBlock;
export type BlockType = Block["type"];

export type ArtifactDoc = {
  title?: string;
  description?: string;
  username?: string;
  createdAt?: string;
  blocks: Block[];
};

const uid = () => Math.random().toString(36).slice(2, 10);

export function newBlock(type: BlockType): Block {
  switch (type) {
    case "text":
      return { id: uid(), type, md: "" };
    case "image":
      return { id: uid(), type, url: "" };
    case "chart":
      return {
        id: uid(),
        type,
        kind: "bar",
        labels: ["Q1", "Q2", "Q3"],
        series: [{ name: "Series 1", values: [12, 19, 15] }],
      };
    case "html":
      return { id: uid(), type, html: "<h3>Hello</h3>\n<button onclick=\"this.textContent='Clicked'\">Click me</button>", height: 320 };
    case "video":
    case "audio":
      return { id: uid(), type, url: "" };
  }
}

/** Blocks a card can be shown with: its own, or its legacy text and image. */
export function blocksOf(card: { blocks?: Block[] | null; text?: string; image?: string }): Block[] {
  if (Array.isArray(card.blocks) && card.blocks.length) return card.blocks;
  const out: Block[] = [];
  if (card.image) out.push({ id: "legacy-img", type: "image", url: card.image });
  if (card.text) out.push({ id: "legacy-text", type: "text", md: card.text });
  return out;
}

export const isHybrid = (card: { blocks?: Block[] | null }) => Array.isArray(card.blocks) && card.blocks.length > 0;

/** Plain text of a card's blocks, for the legacy `text` field and previews. */
export function plainText(blocks: Block[]): string {
  return blocks
    .map((b) =>
      b.type === "text"
        ? b.md
        : b.type === "chart"
          ? `[Chart${b.title ? `: ${b.title}` : ""}]`
          : b.type === "video" || b.type === "audio"
            ? `[${b.type === "video" ? "Video" : "Audio"}${b.caption ? `: ${b.caption}` : ""}]`
            : b.caption
              ? `[${b.caption}]`
              : "",
    )
    .filter(Boolean)
    .join("\n\n")
    .replace(/\\([\\`*_{}\[\]()#+\-.!>~|@])/g, "$1")
    .replace(/[#*`>]+|~~/g, "")
    // underscores as emphasis only, so "@jane_doe" keeps its name
    .replace(/(?<![A-Za-z0-9])_+|_+(?![A-Za-z0-9])/g, "")
    .trim();
}

export const firstImage = (blocks: Block[]) => (blocks.find((b) => b.type === "image" && b.url) as ImageBlock | undefined)?.url;

/** Drop empty blocks before saving. */
export const cleanBlocks = (blocks: Block[]) =>
  blocks.filter((b) => {
    switch (b.type) {
      case "text":
        return !!b.md.trim();
      case "image":
      case "video":
      case "audio":
        return !!b.url.trim();
      case "html":
        return !!b.html.trim();
      case "chart":
        return b.labels.length > 0 && b.series.length > 0;
    }
  });

// ---------- video and audio ----------

export type MediaEmbed = { kind: "iframe"; src: string; provider: string; tall?: boolean } | { kind: "file"; src: string };

/**
 * How to play a media link: an embed for pages we know (YouTube, Vimeo,
 * Loom, Google Drive, Spotify, SoundCloud), otherwise the file itself.
 * Only https links are played.
 */
export function mediaEmbed(raw: string): MediaEmbed | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\.|^m\./, "");
  const seconds = (t: string | null) => {
    if (!t) return 0;
    const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t);
    return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
  };
  const yt = (id: string | null | undefined) => {
    if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
    const start = seconds(u.searchParams.get("t") ?? u.searchParams.get("start"));
    return { kind: "iframe" as const, provider: "YouTube", src: `https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ""}` };
  };
  if (host === "youtu.be") return yt(u.pathname.slice(1).split("/")[0]);
  if (host === "youtube.com" || host === "music.youtube.com") {
    if (u.pathname === "/watch") return yt(u.searchParams.get("v"));
    const m = /^\/(?:embed|shorts|live)\/([\w-]+)/.exec(u.pathname);
    if (m) return yt(m[1]);
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = /\/(?:video\/)?(\d{5,12})(?:\/([\da-f]+))?/.exec(u.pathname);
    if (m) return { kind: "iframe", provider: "Vimeo", src: `https://player.vimeo.com/video/${m[1]}${m[2] ? `?h=${m[2]}` : ""}` };
  }
  if (host === "loom.com") {
    const m = /^\/(?:share|embed)\/([\da-f]{16,40})/.exec(u.pathname);
    if (m) return { kind: "iframe", provider: "Loom", src: `https://www.loom.com/embed/${m[1]}` };
  }
  if (host === "drive.google.com") {
    const m = /\/file\/d\/([\w-]{10,})/.exec(u.pathname);
    if (m) return { kind: "iframe", provider: "Google Drive", src: `https://drive.google.com/file/d/${m[1]}/preview` };
  }
  if (host === "open.spotify.com") {
    const m = /^\/(?:intl-[\w-]+\/)?(track|episode|show|album|playlist)\/([\w]+)/.exec(u.pathname);
    if (m) return { kind: "iframe", provider: "Spotify", src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, tall: m[1] !== "track" && m[1] !== "episode" };
  }
  if (host === "soundcloud.com")
    return { kind: "iframe", provider: "SoundCloud", src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(u.toString())}&visual=false` };
  return { kind: "file", src: mediaUrl(u.toString()) };
}

/** Whether a link plays as video or audio (a known player page, or a media file), for a card's attached link. */
export function isMediaLink(raw: string | null | undefined): "video" | "audio" | null {
  const e = raw ? mediaEmbed(raw) : null;
  if (!e) return null;
  if (e.kind === "iframe") return e.provider === "Spotify" || e.provider === "SoundCloud" ? "audio" : "video";
  const path = new URL(e.src).pathname.toLowerCase();
  if (/\.(mp4|m4v|webm|mov)$/.test(path)) return "video";
  if (/\.(mp3|m4a|aac|wav|ogg|oga|opus)$/.test(path)) return "audio";
  return null;
}

/** A media block as HTML (the same markup the card view, the public link and exports use). */
export function mediaHtml(b: MediaBlock) {
  const e = mediaEmbed(b.url);
  if (!e) return "";
  const label = esc(b.caption || (b.type === "video" ? "Video" : "Audio"));
  if (e.kind === "iframe") {
    const audio = b.type === "audio" || e.provider === "Spotify" || e.provider === "SoundCloud";
    const box = audio ? `blk-embed blk-embed-audio${e.tall ? " blk-embed-tall" : ""}` : "blk-embed blk-embed-video";
    return `<div class="${box}"><iframe src="${esc(e.src)}" title="${label}" loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
  }
  // A poster shows at once while the video itself loads from storage.
  const poster = b.poster && /^https:\/\//i.test(b.poster) ? ` poster="${esc(mediaUrl(b.poster))}"` : "";
  return b.type === "video"
    ? `<video class="blk-video" src="${esc(e.src)}"${poster} controls preload="metadata" playsinline></video>`
    : `<audio class="blk-audio" src="${esc(e.src)}" controls preload="metadata"></audio>`;
}

// ---------- escaping ----------

export const esc = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const safeHref = (raw: string) => {
  const u = raw.trim();
  return /^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(u) ? u : "";
};

// ---------- markdown ----------

export type RefMode = "link" | "text";

// Backslash escapes (\*, \#, 1\. …) show the character itself. They are
// swapped for placeholders first so no formatting rule sees them.
const ESCAPABLE = /\\([\\`*_{}\[\]()#+\-.!>~|@])/g;

function inline(src: string, refs: RefMode): string {
  const held: string[] = [];
  src = src.replace(ESCAPABLE, (_m, c: string) => `\uE000${held.push(c) - 1}\uE001`);
  // Code spans first, so nothing inside them is formatted.
  return src
    .split(/(`[^`]+`)/g)
    .map((part) => {
      if (/^`[^`]+`$/.test(part)) return `<code>${esc(part.slice(1, -1))}</code>`;
      let s = esc(part);
      s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text: string, url: string) => {
        const href = safeHref(url.replace(/&amp;/g, "&"));
        if (!href) return text;
        // Links within the doc (#…) or the app (/…) open in place; others in a new tab.
        return /^[#/]/.test(href) ? `<a href="${esc(href)}">${text}</a>` : `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
      });
      s = s.replace(/\*\*(?!\s)(.+?)(?<!\s)\*\*/g, "<strong>$1</strong>");
      s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
      // _italic_ only at word edges, so "@jane_doe" and snake_case stay as written
      s = s.replace(/(^|[^\w])_(?!\s)([^_]+?)(?<!\s)_(?![\w])/g, "$1<em>$2</em>");
      s = s.replace(/~~(?!\s)(.+?)(?<!\s)~~/g, "<del>$1</del>");
      s = s.replace(/(^|[^\w/])@(\d{1,9})\b/g, (_m, pre: string, id: string) =>
        refs === "link" ? `${pre}<button type="button" class="blk-ref" data-ref="${id}">@${id}</button>` : `${pre}<span class="blk-ref">@${id}</span>`,
      );
      return s;
    })
    .join("")
    .replace(/\uE000(\d+)\uE001/g, (_m, i: string) => esc(held[Number(i)]));
}

// ---------- lists ----------
// Numbered lists keep their numbers (a list that starts at 3 shows 3, and a
// blank line between items doesn't restart it), and indented items nest.

const LIST_LINE = /^(\s*)([-*•+]|\d{1,9}[.)])\s+(.*)$/;
type ListItem = { indent: number; ordered: boolean; num: number; lines: string[] };
const indentOf = (ws: string) => ws.replace(/\t/g, "    ").length;

function renderList(items: ListItem[], refs: RefMode): string {
  let i = 0;
  const level = (): string => {
    const depth = items[i].indent;
    let html = "";
    let open: "ul" | "ol" | null = null;
    while (i < items.length && items[i].indent >= depth) {
      if (items[i].indent > depth) {
        html += level(); // deeper item with no parent here: nest under the last
        continue;
      }
      const it = items[i++];
      const tag = it.ordered ? "ol" : "ul";
      if (open !== tag) {
        if (open) html += `</${open}>`;
        html += tag === "ol" && it.num !== 1 ? `<ol start="${it.num}">` : `<${tag}>`;
        open = tag;
      }
      const child = i < items.length && items[i].indent > depth ? level() : "";
      html += `<li>${it.lines.map((l) => inline(l, refs)).join("<br>")}${child}</li>`;
    }
    if (open) html += `</${open}>`;
    return html;
  };
  let out = "";
  while (i < items.length) out += level();
  return out;
}

/** A heading's anchor id ("## Open questions" → "h-open-questions"), so [text](#h-open-questions) jumps to it. */
export const headingId = (text: string) =>
  "h-" +
  (text
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, "")
    .replace(/@(\d+)/g, "$1")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "section");

/** The doc's headings in order, for its contents list. */
export function docHeadings(blocks: Block[]): { id: string; text: string; level: number }[] {
  const out: { id: string; text: string; level: number }[] = [];
  let fence = false;
  for (const b of blocks) {
    if (b.type !== "text") continue;
    for (const line of b.md.replace(/\r\n?/g, "\n").split("\n")) {
      if (/^```/.test(line)) fence = !fence;
      const h = !fence && /^(#{1,4})\s+(.*)$/.exec(line);
      if (h) {
        const text = h[2].replace(/[`*_~]/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").trim();
        if (text) out.push({ id: headingId(h[2]), text, level: Math.min(4, Math.max(2, h[1].length)) });
      }
    }
  }
  return out;
}

/** A small, safe markdown subset: headings, lists, quotes, code, rules, emphasis, links and @card refs. */
export function mdToHtml(md: string, refs: RefMode = "link"): string {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  let para: string[] = [];
  let list: ListItem[] | null = null;
  let quote: string[] = [];

  const flushPara = () => {
    if (para.length) out.push(`<p>${para.map((l) => inline(l, refs)).join("<br>")}</p>`);
    para = [];
  };
  const flushList = () => {
    if (list?.length) out.push(renderList(list, refs));
    list = null;
  };
  const flushQuote = () => {
    if (quote.length) out.push(`<blockquote>${quote.map((l) => inline(l, refs)).join("<br>")}</blockquote>`);
    quote = [];
  };
  const flushAll = () => {
    flushPara();
    flushList();
    flushQuote();
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^```/.test(line)) {
      flushAll();
      const code: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      out.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`);
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      flushAll();
      const level = Math.min(4, Math.max(2, h[1].length)); // # and ## → h2; the card title stays the only h1
      out.push(`<h${level} id="${headingId(h[2])}">${inline(h[2], refs)}</h${level}>`);
      continue;
    }
    if (/^\s*(---|\*\*\*)\s*$/.test(line)) {
      flushAll();
      out.push("<hr>");
      continue;
    }
    const li = LIST_LINE.exec(line);
    if (li) {
      flushPara();
      flushQuote();
      const ordered = /\d/.test(li[2]);
      (list ??= []).push({ indent: indentOf(li[1]), ordered, num: ordered ? parseInt(li[2], 10) : 1, lines: [li[3]] });
      continue;
    }
    if (list?.length) {
      // Inside a list: an indented line continues the last item, and a blank
      // line only ends the list if what follows isn't more of it.
      if (!line.trim()) {
        let j = i + 1;
        while (j < lines.length && !lines[j].trim()) j++;
        if (j < lines.length && (LIST_LINE.test(lines[j]) || /^\s{2,}\S/.test(lines[j]))) {
          i = j - 1;
          continue;
        }
      } else if (/^\s{2,}\S/.test(line)) {
        list[list.length - 1].lines.push(line.trim());
        continue;
      }
    }
    const q = /^>\s?(.*)$/.exec(line);
    if (q) {
      flushPara();
      flushList();
      quote.push(q[1]);
      continue;
    }
    if (!line.trim()) {
      flushAll();
      continue;
    }
    flushList();
    flushQuote();
    para.push(line);
  }
  flushAll();
  return out.join("\n");
}

// ---------- charts ----------

export const CHART_COLORS = ["#4f50ef", "#0b8aa6", "#e0913a", "#d8628a", "#2c7a4b", "#6b5a3e", "#8b8de8", "#5fb8c9"];

const fmt = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e9) return `${+(n / 1e9).toFixed(1)}B`;
  if (a >= 1e6) return `${+(n / 1e6).toFixed(1)}M`;
  if (a >= 1e4) return `${+(n / 1e3).toFixed(1)}k`;
  return `${+n.toFixed(2)}`;
};

function niceScale(min: number, max: number, ticks = 5) {
  if (min === max) max = min + 1;
  const span = max - min;
  const raw = span / ticks;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= ticks) ?? 10 * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toFixed(10));
  return { lo, hi, ticks: out };
}

const clipLabel = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** A chart as standalone SVG markup (hover any mark for its value). */
export function chartSvg(c: ChartBlock): string {
  const W = 640;
  const multi = c.series.length > 1;
  const legend = multi || c.kind === "pie";
  const font = `font-family="Inter, ui-sans-serif, system-ui, sans-serif"`;

  if (c.kind === "pie") {
    const s = c.series[0];
    const vals = s.values.map((v) => Math.max(0, v));
    const total = vals.reduce((a, b) => a + b, 0) || 1;
    const H = Math.max(260, 40 + c.labels.length * 22);
    const cx = 170, cy = H / 2, r = Math.min(120, H / 2 - 16);
    let a0 = -Math.PI / 2;
    const arcs = vals
      .map((v, i) => {
        const a1 = a0 + (v / total) * Math.PI * 2;
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const p = (a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
        const d = v >= total ? `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0` : `M ${cx} ${cy} L ${p(a0)} A ${r} ${r} 0 ${large} 1 ${p(a1)} Z`;
        a0 = a1;
        const pct = ((v / total) * 100).toFixed(1);
        return `<path class="mk" d="${d}" fill="${CHART_COLORS[i % CHART_COLORS.length]}" stroke="#fff" stroke-width="1.5"><title>${esc(c.labels[i])}: ${fmt(s.values[i])} (${pct}%)</title></path>`;
      })
      .join("");
    const keys = c.labels
      .map((l, i) => {
        const y = cy - (c.labels.length * 22) / 2 + i * 22 + 11;
        const pct = ((vals[i] / total) * 100).toFixed(0);
        return `<rect x="330" y="${y - 6}" width="12" height="12" rx="2" fill="${CHART_COLORS[i % CHART_COLORS.length]}"/><text x="350" y="${y + 4}" font-size="12.5" fill="#2b2d3a" ${font}>${esc(clipLabel(l, 30))} · ${fmt(s.values[i])} (${pct}%)</text>`;
      })
      .join("");
    return `<svg class="blk-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.title || "Pie chart")}" xmlns="http://www.w3.org/2000/svg">${arcs}${keys}</svg>`;
  }

  const all = c.series.flatMap((s) => s.values);
  const { lo, hi, ticks } = niceScale(Math.min(0, ...all), Math.max(0, ...all));
  const left = 52, right = 16, top = legend ? 34 : 14, bottom = 46;
  const H = 300;
  const iw = W - left - right, ih = H - top - bottom;
  const y = (v: number) => top + ih - ((v - lo) / (hi - lo)) * ih;
  const n = c.labels.length;
  const band = iw / Math.max(1, n);
  const every = Math.ceil(n / 12);
  const parts: string[] = [];

  ticks.forEach((t) => {
    parts.push(`<line x1="${left}" x2="${W - right}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" stroke="${t === 0 ? "#9a9db0" : "#e3e5ec"}" stroke-width="1"/>`);
    parts.push(`<text x="${left - 8}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#6b6f82" ${font}>${fmt(t)}</text>`);
  });
  c.labels.forEach((l, i) => {
    if (i % every) return;
    parts.push(`<text x="${(left + band * i + band / 2).toFixed(1)}" y="${H - bottom + 18}" text-anchor="middle" font-size="11" fill="#4a4e62" ${font}>${esc(clipLabel(l, Math.max(6, Math.floor((band * every) / 7))))}</text>`);
  });

  if (c.kind === "bar") {
    const gw = band * 0.72;
    const bw = gw / c.series.length;
    c.series.forEach((s, si) =>
      s.values.forEach((v, i) => {
        const x = left + band * i + (band - gw) / 2 + bw * si;
        const y0 = y(Math.max(0, v)), y1 = y(Math.min(0, v));
        parts.push(`<rect class="mk" x="${x.toFixed(1)}" y="${y0.toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${Math.max(1, y1 - y0).toFixed(1)}" rx="2" fill="${CHART_COLORS[si % CHART_COLORS.length]}"><title>${esc(c.labels[i])}${multi ? ` · ${esc(s.name)}` : ""}: ${fmt(v)}</title></rect>`);
      }),
    );
  } else {
    c.series.forEach((s, si) => {
      const col = CHART_COLORS[si % CHART_COLORS.length];
      const pts = s.values.map((v, i) => `${(left + band * i + band / 2).toFixed(1)},${y(v).toFixed(1)}`);
      parts.push(`<polyline points="${pts.join(" ")}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`);
      s.values.forEach((v, i) =>
        parts.push(`<circle class="mk" cx="${(left + band * i + band / 2).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4" fill="#fff" stroke="${col}" stroke-width="2"><title>${esc(c.labels[i])}${multi ? ` · ${esc(s.name)}` : ""}: ${fmt(v)}</title></circle>`),
      );
    });
  }

  if (legend) {
    let x = left;
    c.series.forEach((s, si) => {
      parts.push(`<rect x="${x}" y="10" width="12" height="12" rx="2" fill="${CHART_COLORS[si % CHART_COLORS.length]}"/><text x="${x + 17}" y="20" font-size="12" fill="#2b2d3a" ${font}>${esc(clipLabel(s.name, 24))}</text>`);
      x += 34 + Math.min(24, s.name.length) * 7;
    });
  }
  return `<svg class="blk-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.title || `${c.kind} chart`)}" xmlns="http://www.w3.org/2000/svg">${parts.join("")}</svg>`;
}

/** A chart's numbers as a table, for Markdown, rich text and screen readers. */
export function chartTableHtml(c: ChartBlock) {
  const head = `<tr><th></th>${c.series.map((s) => `<th>${esc(s.name)}</th>`).join("")}</tr>`;
  const rows = c.labels.map((l, i) => `<tr><th>${esc(l)}</th>${c.series.map((s) => `<td>${esc(fmt(s.values[i]))}</td>`).join("")}</tr>`).join("");
  return `<table>${head}${rows}</table>`;
}

// Chart data as editable text: a header row, then one row per label.
export function chartToCsv(c: ChartBlock) {
  return [["", ...c.series.map((s) => s.name)].join(", "), ...c.labels.map((l, i) => [l, ...c.series.map((s) => s.values[i])].join(", "))].join("\n");
}
export function csvToChart(text: string): Pick<ChartBlock, "labels" | "series"> | null {
  const rows = text
    .split(/\n/)
    // Rows pasted from a sheet are tab-separated, so commas inside numbers survive.
    .map((r) => r.split(r.includes("\t") ? /\t/ : /,/).map((c) => c.trim()))
    .filter((r) => r.some(Boolean));
  if (rows.length < 2) return null;
  const [head, ...body] = rows;
  const names = head.slice(1).map((n, i) => n || `Series ${i + 1}`);
  const width = Math.max(names.length, ...body.map((r) => r.length - 1), 1);
  while (names.length < width) names.push(`Series ${names.length + 1}`);
  const labels = body.map((r) => r[0] || "");
  const series = names.map((name, si) => ({
    name,
    values: body.map((r) => {
      const v = Number(String(r[si + 1] ?? "").replace(/[^\d.eE+-]/g, ""));
      return Number.isFinite(v) ? v : 0;
    }),
  }));
  return { labels, series };
}

// ---------- rendering for exports and the public page ----------

const iframeFor = (b: HtmlBlock) =>
  `<iframe class="blk-html" sandbox="allow-scripts" referrerpolicy="no-referrer" style="height:${b.height ?? 420}px" srcdoc="${esc(b.html)}" title="${esc(b.caption || "Interactive block")}"></iframe>`;

const capOf = (c?: string) => (c ? `<figcaption>${esc(c)}</figcaption>` : "");

/** Blocks as HTML. `rich` swaps charts for tables and leaves out interactive blocks (for pasting). */
export function blocksHtml(blocks: Block[], opts: { refs?: RefMode; rich?: boolean } = {}) {
  const refs = opts.refs ?? "text";
  return blocks
    .map((b) => {
      switch (b.type) {
        case "text":
          return `<div class="blk-text">${mdToHtml(b.md, refs)}</div>`;
        case "image":
          return b.url ? `<figure class="blk-figure"><img src="${esc(mediaUrl(b.url))}" alt="${esc(b.caption || "")}" loading="lazy">${capOf(b.caption)}</figure>` : "";
        case "chart":
          return `<figure class="blk-figure">${b.title ? `<div class="blk-chart-title">${esc(b.title)}</div>` : ""}${opts.rich ? chartTableHtml(b) : chartSvg(b)}${capOf(b.caption)}</figure>`;
        case "html":
          return opts.rich ? `<p><em>[Interactive block${b.caption ? `: ${esc(b.caption)}` : ""}, open the artifact to use it]</em></p>` : `<figure class="blk-figure">${iframeFor(b)}${capOf(b.caption)}</figure>`;
        case "video":
        case "audio":
          return opts.rich
            ? `<p><a href="${esc(b.url)}">${esc(b.caption || (b.type === "video" ? "Video" : "Audio"))}</a></p>`
            : `<figure class="blk-figure">${mediaHtml(b)}${capOf(b.caption)}</figure>`;
      }
    })
    .join("\n");
}

export const BLOCK_CSS = `
.blk-text h2{font-size:1.45em;line-height:1.2;letter-spacing:-.02em;margin:1.2em 0 .45em;font-weight:700}
.blk-text h3{font-size:1.2em;line-height:1.25;letter-spacing:-.015em;margin:1.1em 0 .4em;font-weight:700}
.blk-text h4{font-size:1.05em;margin:1em 0 .35em;font-weight:700}
.blk-text p{margin:0 0 .85em}
.blk-text ul,.blk-text ol{margin:0 0 .85em;padding-left:1.3em}
.blk-text ul{list-style:disc}
.blk-text ol{list-style:decimal}
.blk-text li{margin:.2em 0}
.blk-text li>ul,.blk-text li>ol{margin:.2em 0 0}
.blk-text ul ul{list-style:circle}
.blk-text blockquote{margin:0 0 .85em;padding-left:.9em;border-left:3px solid #4f50ef;color:#4a4e62}
.blk-text pre{background:#f1f2f6;border:1px solid #e1e3ea;border-radius:5px;padding:.75em .9em;overflow-x:auto;font-size:.88em}
.blk-text code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.9em;background:#eef0f6;padding:.05em .3em;border-radius:3px}
.blk-text pre code{background:none;padding:0}
.blk-text hr{border:0;border-top:1px solid #d7dae4;margin:1.4em 0}
.blk-text a{color:#4f50ef;text-underline-offset:3px}
.blk-ref{display:inline;font:inherit;color:#4f50ef;font-weight:600;background:none;border:0;padding:0;margin:0;cursor:pointer;white-space:nowrap}
span.blk-ref{cursor:default}
.blk-figure{margin:1.1em 0}
.blk-figure img{display:block;max-width:100%;height:auto;border:1px solid #e1e3ea;border-radius:5px}
.blk-figure figcaption{font-size:.85em;color:#6b6f82;margin-top:.45em}
.blk-chart{display:block;width:100%;height:auto}
.blk-chart .mk{transition:opacity .15s}
.blk-chart .mk:hover{opacity:.72}
.blk-chart-title{font-weight:700;font-size:.95em;margin-bottom:.4em}
.blk-html{display:block;width:100%;border:1px solid #e1e3ea;border-radius:5px;background:#fff}
.blk-figure img.blk-zoom{cursor:zoom-in}
.blk-video{display:block;width:100%;max-height:70vh;background:#0d0e18;border-radius:5px}
.blk-audio{display:block;width:100%}
.blk-embed{position:relative;width:100%;border:1px solid #e1e3ea;border-radius:5px;overflow:hidden;background:#0d0e18}
.blk-embed iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.blk-embed-video{aspect-ratio:16/9}
.blk-embed-audio{height:166px;background:#fff}
.blk-embed-audio.blk-embed-tall{height:352px}
.blk-text h2,.blk-text h3,.blk-text h4{scroll-margin-top:5.5rem}
.blk-figure table{border-collapse:collapse;font-size:.9em}
.blk-figure th,.blk-figure td{border:1px solid #d7dae4;padding:.3em .6em;text-align:left}
`;

/** A self-contained HTML page for one artifact (export, print and the public link share it). */
export function artifactPage(doc: ArtifactDoc, opts: { forPrint?: boolean } = {}) {
  const meta = [doc.username ? `@${esc(doc.username)}` : "", doc.createdAt ? esc(new Date(doc.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })) : ""]
    .filter(Boolean)
    .join(" · ");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(doc.title || "Artifact")}</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f3f4f7;color:#0d0e18;font:17px/1.65 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:46rem;margin:0 auto;padding:3rem 1.25rem 4rem;background:#fff;min-height:100vh}
h1{font-size:2.1em;line-height:1.08;letter-spacing:-.035em;margin:0 0 .35em}
.desc{color:#4a4e62;font-size:1.08em;margin:0 0 .6em}
.meta{font-size:.8em;color:#6b6f82;letter-spacing:.04em;margin:0 0 2em;padding-bottom:1.2em;border-bottom:1px solid #0d0e18}
.foot{margin-top:3em;font-size:.75em;color:#9a9db0}
${BLOCK_CSS}
${opts.forPrint ? "@page{margin:16mm}body{background:#fff}main{padding:0;max-width:none;min-height:0}.blk-figure,figure,svg,table,pre{break-inside:avoid}" : "@media print{body{background:#fff}main{padding:0}}"}
</style></head>
<body><main>
<h1>${esc(doc.title || "Untitled artifact")}</h1>
${doc.description ? `<p class="desc">${esc(doc.description)}</p>` : ""}
${meta ? `<p class="meta">${meta}</p>` : ""}
${blocksHtml(doc.blocks)}
<p class="foot">Made in Collabrr</p>
</main></body></html>`;
}

/** Markdown export: text as written, images as links, charts as tables. */
export function artifactMarkdown(doc: ArtifactDoc) {
  const parts: string[] = [`# ${doc.title || "Untitled artifact"}`];
  if (doc.description) parts.push(`_${doc.description}_`);
  for (const b of doc.blocks) {
    if (b.type === "text") parts.push(b.md.trim());
    else if (b.type === "image") parts.push(`![${b.caption ?? ""}](${b.url})${b.caption ? `\n\n_${b.caption}_` : ""}`);
    else if (b.type === "chart") {
      const head = `| ${["", ...b.series.map((s) => s.name)].join(" | ")} |`;
      const sep = `| ${["---", ...b.series.map(() => "---:")].join(" | ")} |`;
      const rows = b.labels.map((l, i) => `| ${[l, ...b.series.map((s) => String(s.values[i]))].join(" | ")} |`);
      parts.push([b.title ? `**${b.title}**\n` : "", head, sep, ...rows, b.caption ? `\n_${b.caption}_` : ""].filter(Boolean).join("\n"));
    } else if (b.type === "video" || b.type === "audio") parts.push(`[${b.type === "video" ? "Video" : "Audio"}${b.caption ? `: ${b.caption}` : ""}](${b.url})`);
    else parts.push(`> Interactive block${b.caption ? `: ${b.caption}` : ""} (open the HTML export to use it)`);
  }
  return parts.join("\n\n") + "\n";
}

// ---------- export actions (browser only) ----------

const fileName = (title?: string) =>
  (title || "artifact")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "artifact";

function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const exportHtml = (doc: ArtifactDoc) => download(`${fileName(doc.title)}.html`, artifactPage(doc), "text/html");
export const exportMarkdown = (doc: ArtifactDoc) => download(`${fileName(doc.title)}.md`, artifactMarkdown(doc), "text/markdown");

/** Print to PDF through the browser's print dialog, from a hidden frame. */
export function exportPdf(doc: ArtifactDoc) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  const w = frame.contentWindow!;
  w.document.open();
  w.document.write(artifactPage(doc, { forPrint: true }));
  w.document.close();
  const go = () => {
    w.focus();
    w.print();
    setTimeout(() => frame.remove(), 60_000);
  };
  // Wait for images so they make it into the PDF.
  const imgs = Array.from(w.document.images);
  if (!imgs.length) setTimeout(go, 150);
  else
    Promise.all(imgs.map((im) => (im.complete ? null : new Promise((r) => ((im.onload = r), (im.onerror = r)))))).then(() =>
      setTimeout(go, 150),
    );
}

/** Copy as rich text (headings, lists, tables), with plain text as a fallback. */
export async function copyRich(doc: ArtifactDoc) {
  const html = `<h1>${esc(doc.title || "")}</h1>${doc.description ? `<p><em>${esc(doc.description)}</em></p>` : ""}${blocksHtml(doc.blocks, { rich: true })}`;
  const text = artifactMarkdown(doc);
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    await navigator.clipboard.write([
      new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) }),
    ]);
  } else {
    await navigator.clipboard.writeText(text);
  }
}

export const publicLink = (token: string) => `${typeof window !== "undefined" ? window.location.origin : "https://collabrr.io"}/a/${token}`;
