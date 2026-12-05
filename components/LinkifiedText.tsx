"use client";
// Plain text with its web addresses turned into links. Links to this site
// open in place (and call onNavigate, e.g. to close a popup); other sites
// open in a new tab.
import { Fragment, type MouseEvent } from "react";
import { useRouter } from "next/navigation";

const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;
// Punctuation that usually ends a sentence rather than the address. A ")"
// stays when it closes a "(" inside the address, as in wiki links.
const TRAIL = ".,!?;:'\")]}";
const trimEnd = (raw: string) => {
  let s = raw;
  while (s && TRAIL.includes(s.slice(-1))) {
    if (s.endsWith(")") && (s.match(/\(/g)?.length ?? 0) >= (s.match(/\)/g)?.length ?? 0)) break;
    s = s.slice(0, -1);
  }
  return s;
};

export function splitLinks(text: string): { text: string; href?: string }[] {
  const out: { text: string; href?: string }[] = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    const raw = trimEnd(m[0]);
    if (!raw) continue;
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at) });
    out.push({ text: raw, href: /^www\./i.test(raw) ? `https://${raw}` : raw });
    last = at + raw.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

export default function LinkifiedText({ text, onNavigate, className }: { text: string; onNavigate?: () => void; className?: string }) {
  const router = useRouter();
  const sameSite = (href: string) => {
    try {
      const u = new URL(href);
      return typeof window !== "undefined" && u.origin === window.location.origin ? u.pathname + u.search + u.hash : null;
    } catch {
      return null;
    }
  };
  return (
    <>
      {splitLinks(text).map((part, i) => {
        if (!part.href) return <Fragment key={i}>{part.text}</Fragment>;
        const local = sameSite(part.href);
        const open = (e: MouseEvent<HTMLAnchorElement>) => {
          if (!local || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          onNavigate?.();
          router.push(local);
        };
        return (
          <a
            key={i}
            href={part.href}
            onClick={open}
            {...(local ? {} : { target: "_blank", rel: "noopener noreferrer nofollow" })}
            className={className ?? "break-all underline underline-offset-2 hover:opacity-80"}
          >
            {part.text}
          </a>
        );
      })}
    </>
  );
}
