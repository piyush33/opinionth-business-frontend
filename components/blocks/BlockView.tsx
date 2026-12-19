"use client";

// A hybrid card's body in one plane: text, images, charts, video, audio and
// interactive HTML, top to bottom. Rendering goes through lib/blocks, the
// same functions the exports and the public link use.
//
// Getting around a doc:
// - @123 card links open the card (or what `onRef` does), with a preview of
//   the card on hover.
// - Links to a heading ([text](#h-…)) scroll to it; links into the app (/…)
//   open in place; other links open a new tab.
// - A doc with three or more headings gets a contents list.
// - Pictures open full screen with zoom and pan.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ChevronDown, ListTree } from "lucide-react";
import { BLOCK_CSS, chartSvg, docHeadings, mdToHtml, mediaHtml, type Block, type ImageBlock } from "@/lib/blocks";
import { fetchLinkedCard, type LinkedCard } from "@/lib/feed";
import { getPhaseById, getRoleTypeById } from "@/lib/phases";
import ImageViewer from "@/components/blocks/ImageViewer";
import { mediaUrl } from "@/lib/api";

export default function BlockView({
  blocks,
  onRef,
  linkRefs = true,
  contents = true,
  className = "",
}: {
  blocks: Block[];
  /** What a click on a @ref does; by default it opens that card. */
  onRef?: (id: number) => void;
  /** False shows @refs as plain text (e.g. the public link, where viewers may not be signed in). */
  linkRefs?: boolean;
  /** Show a contents list for docs with three or more headings. */
  contents?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const refs = linkRefs || onRef ? "link" : "text";
  const html = useMemo(
    () =>
      blocks.map((b) =>
        b.type === "text" ? mdToHtml(b.md, refs) : b.type === "chart" ? chartSvg(b) : b.type === "video" || b.type === "audio" ? mediaHtml(b) : "",
      ),
    [blocks, refs],
  );
  // Stable {__html} objects: React rewrites innerHTML whenever this object is
  // new, which would replace the links under the pointer on every render.
  const htmlProps = useMemo(() => html.map((h) => ({ __html: h })), [html]);
  const images = useMemo(() => blocks.filter((b): b is ImageBlock => b.type === "image" && !!b.url), [blocks]);
  const headings = useMemo(() => (contents ? docHeadings(blocks) : []), [blocks, contents]);
  const [viewing, setViewing] = useState<number | null>(null);
  const [tocOpen, setTocOpen] = useState(true);
  const [peek, setPeek] = useState<{ id: number; x: number; y: number; below: boolean } | null>(null);

  // The card preview over a @ref: shows after a short pause, stays while the
  // pointer is on the link or the preview, and goes on leaving, scrolling or Esc.
  const showT = useRef<number | undefined>(undefined);
  const hideT = useRef<number | undefined>(undefined);
  const hideSoon = () => {
    window.clearTimeout(showT.current);
    window.clearTimeout(hideT.current);
    hideT.current = window.setTimeout(() => {
      hideT.current = undefined;
      setPeek(null);
    }, 180);
  };
  const keep = () => {
    window.clearTimeout(hideT.current);
    hideT.current = undefined;
  };
  const openCard = (id: number) => {
    window.clearTimeout(showT.current);
    window.clearTimeout(hideT.current);
    setPeek(null);
    if (onRef) onRef(id);
    else router.push(`/card/${id}`);
  };
  useEffect(() => {
    if (!peek) return;
    const close = () => setPeek(null);
    // Where the pointer is decides, not mouseout (the link's element can be
    // replaced under the pointer, and a gone element never reports leaving).
    const onMove = (e: PointerEvent) => {
      const at = e.target instanceof Element ? e.target : null;
      const onLink = at?.closest<HTMLElement>("[data-ref]")?.dataset.ref === String(peek.id);
      if (onLink || at?.closest("[data-peek]")) keep();
      else if (hideT.current === undefined) hideSoon();
    };
    window.addEventListener("pointermove", onMove, true);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [peek]);
  useEffect(
    () => () => {
      window.clearTimeout(showT.current);
      window.clearTimeout(hideT.current);
    },
    [],
  );

  const jumpTo = (id: string) => {
    const el = root.current?.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.classList.add("blk-flash");
    window.setTimeout(() => el.classList.remove("blk-flash"), 1200);
  };

  return (
    <div
      ref={root}
      className={`blk ${className}`}
      onClick={(e) => {
        const t = e.target as HTMLElement;
        // Clicks inside the preview (a portal, but React bubbles it here) are its own.
        if (t.closest("[data-peek]")) return;
        const ref = t.closest<HTMLElement>("[data-ref]");
        if (ref && refs === "link") {
          e.preventDefault();
          openCard(Number(ref.dataset.ref));
          return;
        }
        const a = t.closest<HTMLAnchorElement>("a[href]");
        const href = a?.getAttribute("href") ?? "";
        if (a && href.startsWith("#")) {
          e.preventDefault();
          jumpTo(href.slice(1));
          return;
        }
        if (a && href.startsWith("/") && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
          e.preventDefault();
          router.push(href);
        }
      }}
      onMouseOver={(e) => {
        if (refs !== "link") return;
        const t = e.target as HTMLElement;
        if (t.closest("[data-peek]")) return;
        const ref = t.closest<HTMLElement>("[data-ref]");
        if (!ref) return;
        keep();
        window.clearTimeout(showT.current);
        const place = () => {
          if (!ref.isConnected || !ref.matches(":hover")) return;
          const r = ref.getBoundingClientRect();
          const below = r.top < 220;
          const next = { id: Number(ref.dataset.ref), x: r.left + r.width / 2, y: below ? r.bottom + 6 : r.top - 6, below };
          setPeek((p) => (p && p.id === next.id && p.x === next.x && p.y === next.y ? p : next));
        };
        // Moving between links swaps at once; a first hover waits a moment.
        if (peek) place();
        else showT.current = window.setTimeout(place, 250);
      }}
      onMouseOut={(e) => {
        const t = e.target as HTMLElement;
        if (t.closest("[data-peek]")) return;
        const from = t.closest("[data-ref]");
        if (from && !from.contains(e.relatedTarget as Node | null)) hideSoon();
      }}
      onMouseLeave={() => {
        window.clearTimeout(showT.current);
        if (peek) hideSoon();
      }}
    >
      <style>{BLOCK_CSS + VIEW_CSS}</style>

      {headings.length >= 3 && (
        <nav className="blk-toc" aria-label="Contents">
          <button type="button" className="blk-toc-head" onClick={() => setTocOpen((o) => !o)} aria-expanded={tocOpen}>
            <ListTree className="h-3.5 w-3.5" aria-hidden />
            Contents
            <ChevronDown className={`ml-auto h-3.5 w-3.5 transition-transform ${tocOpen ? "" : "-rotate-90"}`} aria-hidden />
          </button>
          {tocOpen && (
            <ol>
              {headings.map((h, i) => (
                <li key={`${h.id}-${i}`} style={{ paddingLeft: `${(h.level - 2) * 0.9}em` }}>
                  <a
                    href={`#${h.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      jumpTo(h.id);
                    }}
                  >
                    {h.text}
                  </a>
                </li>
              ))}
            </ol>
          )}
        </nav>
      )}

      {blocks.map((b, i) => {
        switch (b.type) {
          case "text":
            return <div key={b.id} className="blk-text" dangerouslySetInnerHTML={htmlProps[i]} />;
          case "image":
            return b.url ? (
              <figure key={b.id} className="blk-figure">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={mediaUrl(b.url)}
                  alt={b.caption || ""}
                  loading="lazy"
                  className="blk-zoom"
                  role="button"
                  tabIndex={0}
                  title="Open full screen"
                  onClick={() => setViewing(images.findIndex((x) => x.id === b.id))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setViewing(images.findIndex((x) => x.id === b.id));
                    }
                  }}
                />
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            ) : null;
          case "chart":
            return (
              <figure key={b.id} className="blk-figure">
                {b.title && <div className="blk-chart-title">{b.title}</div>}
                <div dangerouslySetInnerHTML={htmlProps[i]} />
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
          case "video":
          case "audio":
            return html[i] ? (
              <figure key={b.id} className="blk-figure">
                <div dangerouslySetInnerHTML={htmlProps[i]} />
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            ) : null;
          case "html":
            return (
              <figure key={b.id} className="blk-figure">
                <iframe
                  className="blk-html"
                  sandbox="allow-scripts"
                  referrerPolicy="no-referrer"
                  srcDoc={b.html}
                  style={{ height: b.height ?? 420 }}
                  title={b.caption || "Interactive block"}
                />
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
        }
      })}

      {viewing != null && viewing >= 0 && (
        <ImageViewer images={images.map((x) => ({ url: mediaUrl(x.url), caption: x.caption }))} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />
      )}
      {peek && <RefPeek {...peek} onEnter={keep} onLeave={hideSoon} onOpen={() => openCard(peek.id)} />}
    </div>
  );
}

/** A card's preview over a @ref: title, roles, phase, space and a line of it. */
function RefPeek({
  id,
  x,
  y,
  below,
  onEnter,
  onLeave,
  onOpen,
}: {
  id: number;
  x: number;
  y: number;
  below: boolean;
  onEnter: () => void;
  onLeave: () => void;
  onOpen: () => void;
}) {
  const [card, setCard] = useState<LinkedCard | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    setCard(undefined);
    fetchLinkedCard(id).then((c) => live && setCard(c));
    return () => {
      live = false;
    };
  }, [id]);
  const roles = (card?.roleTypes ?? []).map((r) => getRoleTypeById(r)?.name ?? r);
  const phase = card?.phase ? getPhaseById(card.phase)?.name : null;
  const line = (card?.description || card?.text || "").replace(/[#*_`>]+/g, "").replace(/\s+/g, " ").trim();
  const left = Math.min(Math.max(x, 170), (typeof window !== "undefined" ? window.innerWidth : 1200) - 170);
  return createPortal(
    <div
      data-peek
      role="dialog"
      aria-label={`Card No. ${id}`}
      tabIndex={-1}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onClick={(e) => {
        e.stopPropagation();
        if (card) onOpen();
      }}
      className={`fixed z-[110] w-[20rem] rounded-[6px] border border-[var(--mk-ink)] bg-white p-3 text-left shadow-[3px_3px_0_var(--mk-ink)] ${card ? "cursor-pointer hover:bg-[var(--mk-paper)]" : ""}`}
      style={{ left, top: y, transform: `translate(-50%, ${below ? "0" : "-100%"})` }}
    >
      {card === undefined ? (
        <p className="text-[12.5px] text-[var(--mk-ink-2)]">Card No. {id}…</p>
      ) : card === null ? (
        <p className="text-[12.5px] text-[var(--mk-ink-2)]">Card No. {id} isn&apos;t available to you.</p>
      ) : (
        <>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-indigo)]">
            No. {card.id}
            {card.space ? ` · ${card.space}` : ""}
          </p>
          <p className="mt-1 line-clamp-2 text-[14px] font-bold leading-snug tracking-[-0.01em] text-[var(--mk-ink)]">{card.title || "Untitled card"}</p>
          {(roles.length > 0 || phase) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {roles.map((r) => (
                <span key={r} className="rounded-[3px] border border-[var(--mk-cyan)] bg-[var(--mk-cyan-soft)] px-1.5 text-[10.5px] font-semibold text-[var(--mk-cyan-deep)]">
                  {r}
                </span>
              ))}
              {phase && <span className="text-[11px] text-[var(--mk-ink-2)]">{phase}</span>}
            </div>
          )}
          {line && <p className="mt-1.5 line-clamp-3 text-[12.5px] leading-snug text-[var(--mk-ink-2)]">{line}</p>}
          <p className="mt-2 text-[11px] text-[#8a8ea0]">
            {card.username ? `@${card.username} · ` : ""}Click to open
          </p>
        </>
      )}
    </div>,
    document.body,
  );
}

const VIEW_CSS = `
.blk-toc{margin:0 0 1.2em;border:1px solid #d7dae4;border-radius:5px;background:#f7f8fb;font-size:.9em}
.blk-toc-head{display:flex;width:100%;align-items:center;gap:.45em;padding:.5em .8em;font-weight:700;font-size:.82em;letter-spacing:.06em;text-transform:uppercase;color:#4f50ef;background:none;border:0;cursor:pointer;text-align:left}
.blk-toc ol{margin:0;padding:0 .8em .6em;list-style:none}
.blk-toc li{margin:.15em 0}
.blk-toc a{color:#0d0e18;text-decoration:none}
.blk-toc a:hover{color:#4f50ef;text-decoration:underline;text-underline-offset:3px}
.blk-flash{animation:blkflash 1.2s ease-out}
@keyframes blkflash{0%{background:#e7e7fd}100%{background:transparent}}
`;
