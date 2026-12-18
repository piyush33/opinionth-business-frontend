"use client";

// Your open spaces: a floater, bottom right on every app page, listing the
// spaces you're part of (tagged in, or posted in) that haven't reached the
// Artifact stage, so discussions still in progress keep pulling you back.
// Spaces you were tagged in but haven't added a card to come first.
// Collapsed to a small pill; open it to see the list.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Layers } from "lucide-react";
import { api } from "@/utils/api";
import { currentOrgId, sessionKey } from "@/lib/session";
import { getPhaseById } from "@/lib/phases";
import { tag } from "@/components/app/ui";

type OpenSpace = {
  layerId: number;
  cardId: number;
  topic: string | null;
  phase: string | null;
  cards: number;
  people: number;
  yours: number;
  lastActivity: string;
};

const REFRESH_MS = 120_000;
// Shared across page changes, so moving around the app doesn't refetch or
// flash; kept per sign-in and workspace, so it never shows someone else's.
let cache: { key: string; at: number; spaces: OpenSpace[] } | null = null;
const keyFor = (org: number) => `${sessionKey()}|${org}`;
const cached = () => {
  const org = currentOrgId();
  return org && cache?.key === keyFor(org) ? cache : null;
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function OpenSpacesDock() {
  const path = usePathname();
  const [spaces, setSpaces] = useState<OpenSpace[]>(() => (typeof window === "undefined" ? [] : (cached()?.spaces ?? [])));
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const org = currentOrgId();
    if (!org) return;
    let live = true;
    const load = async () => {
      try {
        const r = await api.get<OpenSpace[]>(`/orgs/${org}/homefeed/open-spaces`);
        cache = { key: keyFor(org), at: Date.now(), spaces: r.data ?? [] };
        if (live) setSpaces(cache.spaces);
      } catch {
        /* leave it as it was */
      }
    };
    const hit = cached();
    if (!hit || Date.now() - hit.at > REFRESH_MS) {
      if (!hit) setSpaces([]);
      void load();
    } else setSpaces(hit.spaces);
    const t = window.setInterval(load, REFRESH_MS);
    const onFocus = () => {
      const hit = cached();
      if (!hit || Date.now() - hit.at > 30_000) void load();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      live = false;
      window.clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  // Close on a click elsewhere, Escape, or moving to another page.
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!spaces.length || path?.startsWith("/create")) return null;
  const waiting = spaces.filter((s) => s.yours === 0).length;
  // In a space, sit to the left of its "Add a card" button; on a phone the
  // space's bottom row is taken (Trace, "Add a card"), so it shows on other pages.
  const inSpace = path?.startsWith("/event/");

  return (
    <div ref={box} className={`fixed bottom-6 z-30 flex-col items-end gap-2 ${inSpace ? "hidden right-[calc(var(--dock-x)+13.75rem)] sm:flex" : "flex right-[calc(var(--dock-x)+3.75rem)]"}`}>
      {open && (
        <div
          id="open-spaces"
          className="mk-hard w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-[6px] bg-white"
          role="dialog"
          aria-label="Your open spaces"
        >
          <div className="flex items-center justify-between border-b border-[var(--mk-ink)] px-3 py-2">
            <span className={tag}>Your open spaces</span>
            <button onClick={() => setOpen(false)} className="text-[var(--mk-ink-2)] hover:text-[var(--mk-ink)]" aria-label="Close">
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
          <p className="border-b border-[var(--mk-rule)] bg-[var(--mk-paper)] px-3 py-1.5 text-[12px] text-[var(--mk-ink-2)]">
            Spaces you&apos;re in that haven&apos;t reached Artifact yet.
          </p>
          <ul className="max-h-[min(24rem,60vh)] divide-y divide-[var(--mk-rule)] overflow-y-auto overscroll-contain">
            {spaces.map((s) => (
              <li key={s.layerId}>
                <Link href={`/event/${s.cardId}`} className="block px-3 py-2.5 transition-colors hover:bg-[var(--mk-indigo-soft)]">
                  <span className="line-clamp-1 text-[13.5px] font-semibold text-[var(--mk-ink)]">{s.topic || "Untitled space"}</span>
                  <span className="mt-0.5 block text-[11.5px] text-[var(--mk-ink-2)]">
                    {s.phase ? `${getPhaseById(s.phase)?.name ?? s.phase} · ` : ""}
                    {plural(s.cards, "card")} · {plural(s.people, "person", "people")}
                  </span>
                  {s.yours === 0 ? (
                    <span className="mt-1 inline-block rounded-[3px] bg-[var(--mk-amber-soft)] px-1.5 py-[1px] text-[11px] font-semibold text-[var(--mk-amber)]">
                      You&apos;re tagged · add your first card
                    </span>
                  ) : (
                    <span className="mt-1 inline-block text-[11px] text-[var(--mk-ink-2)]">{plural(s.yours, "card")} from you</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="open-spaces"
        className="mk-btn inline-flex items-center gap-2 rounded-[4px] bg-white px-3 py-3 text-[14px] font-semibold tracking-tight text-[var(--mk-ink)]"
        title="Spaces you're in that haven't reached Artifact yet"
      >
        <Layers className="h-4 w-4 text-[var(--mk-indigo)]" />
        <span className="hidden sm:inline">{plural(spaces.length, "open space")}</span>
        <span className="sm:hidden">{spaces.length}</span>
        {waiting > 0 && (
          <span className="rounded-[3px] bg-[var(--mk-amber)] px-1.5 text-[11px] font-bold text-white" aria-label={`${waiting} waiting for you`}>
            {waiting}
          </span>
        )}
      </button>
    </div>
  );
}
