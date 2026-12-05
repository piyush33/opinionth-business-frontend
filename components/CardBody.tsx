"use client";
// A card's body text, laid out like the details page: paragraphs, headings,
// lists, quotes and emphasis (the same safe markdown subset), with @card and
// @person mentions clickable. Hybrid docs use their text blocks, so headings
// and lists survive; long bodies are cut off with a fade.
import { useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { mdToHtml, type Block } from "@/lib/blocks";

// @person mentions in rendered text (mdToHtml already handles @123 card refs).
const USER_RE = /(^|[\s>(])@([A-Za-z][\w.-]{0,38}[\w])(?=[\s<.,;:!?)]|$)/g;

export function cardBodyHtml(text: string | null | undefined, blocks?: Block[] | null): string {
  const md = Array.isArray(blocks) && blocks.length
    ? blocks
        .map((b) => (b.type === "text" ? b.md : b.type === "chart" ? `*Chart${b.title ? `: ${b.title}` : ""}*` : ""))
        .filter((s) => s.trim())
        .join("\n\n")
    : text ?? "";
  if (!md.trim()) return "";
  return mdToHtml(md, "link").replace(USER_RE, '$1<button type="button" class="blk-user" data-user="$2">@$2</button>');
}

export default function CardBody({
  text,
  blocks,
  onCardRef,
  onUserRef,
  maxHeight = "34rem",
}: {
  text?: string | null;
  blocks?: Block[] | null;
  onCardRef: (id: number) => void;
  onUserRef: (username: string) => void;
  maxHeight?: string;
}) {
  const html = useMemo(() => cardBodyHtml(text, blocks), [text, blocks]);
  const ref = useRef<HTMLDivElement>(null);
  const [cut, setCut] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setCut(el.scrollHeight > el.clientHeight + 2);
    check();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(check) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [html]);

  if (!html) return null;

  const click = (e: MouseEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    const card = t.closest<HTMLElement>("[data-ref]");
    const user = t.closest<HTMLElement>("[data-user]");
    if (card || user) {
      e.preventDefault();
      e.stopPropagation();
      if (card) onCardRef(Number(card.dataset.ref));
      else if (user?.dataset.user) onUserRef(user.dataset.user);
      return;
    }
    // Links open on their own; don't also open the card.
    if (t.closest("a")) e.stopPropagation();
  };

  return (
    <div
      ref={ref}
      onClick={click}
      className={`card-md mt-2.5 overflow-hidden break-words text-[13.5px] leading-[1.6] tracking-[-0.01em] text-[var(--mk-ink)] sm:text-[14px] ${cut ? "card-md-cut" : ""}`}
      style={{ maxHeight }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
