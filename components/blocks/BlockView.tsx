"use client";

// A hybrid card's body in one plane: text, images, charts and interactive
// HTML, top to bottom. Rendering goes through lib/blocks, the same functions
// the exports and the public link use.
import { useMemo } from "react";
import { BLOCK_CSS, chartSvg, mdToHtml, type Block } from "@/lib/blocks";

export default function BlockView({
  blocks,
  onRef,
  className = "",
}: {
  blocks: Block[];
  /** Called with a card id when a @ref is clicked; without it refs are plain text. */
  onRef?: (id: number) => void;
  className?: string;
}) {
  const refs = onRef ? "link" : "text";
  const html = useMemo(
    () =>
      blocks.map((b) =>
        b.type === "text" ? mdToHtml(b.md, refs) : b.type === "chart" ? chartSvg(b) : "",
      ),
    [blocks, refs],
  );

  return (
    <div
      className={`blk ${className}`}
      onClick={(e) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>("[data-ref]");
        if (el && onRef) {
          e.preventDefault();
          onRef(Number(el.dataset.ref));
        }
      }}
    >
      <style>{BLOCK_CSS}</style>
      {blocks.map((b, i) => {
        switch (b.type) {
          case "text":
            return <div key={b.id} className="blk-text" dangerouslySetInnerHTML={{ __html: html[i] }} />;
          case "image":
            return b.url ? (
              <figure key={b.id} className="blk-figure">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.url} alt={b.caption || ""} loading="lazy" />
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            ) : null;
          case "chart":
            return (
              <figure key={b.id} className="blk-figure">
                {b.title && <div className="blk-chart-title">{b.title}</div>}
                <div dangerouslySetInnerHTML={{ __html: html[i] }} />
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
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
    </div>
  );
}
