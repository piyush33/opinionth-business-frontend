"use client";

// The author's thinking shape on a card's footer: seven tiny bars (one per
// persona) and the persona's name, with the full shape on hover. Every chip
// on the page shares one loader, so a space of 40 cards by 6 people makes a
// single request (and a person seen once isn't fetched again this session).
import { useEffect, useState } from "react";
import { sessionKey } from "@/lib/session";

type Shape = { id: string; name: string; share: number };
export type CardPersona = { id: string | null; name: string | null; secondary: { id: string; name: string } | null; shape: Shape[] };

// Keyed `${session}|${org}:${username}`: a persona is counted from the cards
// the viewer can see, so each sign-in keeps its own.
const known = new Map<string, CardPersona | null>();
const waiting = new Map<string, ((p: CardPersona | null) => void)[]>();
let queued: { org: number; session: string; names: Set<string> } | null = null;

const activeOrg = (): number | null => {
  try {
    const raw = localStorage.getItem("activeOrg");
    if (!raw) return null;
    const v = JSON.parse(raw) as { id?: number } | number;
    return typeof v === "number" ? v : (v?.id ?? null);
  } catch {
    return null;
  }
};

async function flush() {
  const q = queued;
  queued = null;
  if (!q) return;
  const names = [...q.names];
  const settle = (name: string, p: CardPersona | null) => {
    const key = `${q.session}|${q.org}:${name}`;
    known.set(key, p);
    (waiting.get(key) ?? []).forEach((f) => f(p));
    waiting.delete(key);
  };
  // The server takes up to 60 people per request.
  for (let i = 0; i < names.length; i += 60) {
    const batch = names.slice(i, i + 60);
    try {
      const token = localStorage.getItem("token");
      const r = await fetch(`/nest-api/orgs/${q.org}/profileusers/personas?u=${batch.map(encodeURIComponent).join(",")}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data: Record<string, CardPersona> = r.ok ? await r.json() : {};
      batch.forEach((n) => settle(n, data[n] ?? null));
    } catch {
      batch.forEach((n) => settle(n, null));
    }
  }
}

function load(org: number, username: string): Promise<CardPersona | null> {
  const session = sessionKey();
  const key = `${session}|${org}:${username}`;
  if (known.has(key)) return Promise.resolve(known.get(key)!);
  return new Promise((resolve) => {
    const first = !waiting.has(key);
    waiting.set(key, [...(waiting.get(key) ?? []), resolve]);
    if (!first) return;
    if (!queued || queued.org !== org || queued.session !== session) {
      if (queued) void flush();
      queued = { org, session, names: new Set() };
      window.setTimeout(() => void flush(), 40);
    }
    queued.names.add(username);
  });
}

export default function PersonaChip({ username }: { username: string }) {
  const [p, setP] = useState<CardPersona | null>(null);

  useEffect(() => {
    const org = activeOrg();
    if (!org || !username) return;
    let live = true;
    void load(org, username).then((x) => live && setP(x));
    return () => {
      live = false;
    };
  }, [username]);

  // Nothing until there is a persona (a few typed cards in).
  if (!p?.name) return null;
  const max = Math.max(...p.shape.map((s) => s.share), 0.0001);
  const label = `${p.name}${p.secondary ? ` + ${p.secondary.name}` : ""}`;
  const detail = p.shape
    .filter((s) => s.share > 0)
    .map((s) => `${s.name} ${Math.round(s.share * 100)}%`)
    .join(" · ");
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5" title={`${label}. Thinking shape: ${detail}`} aria-label={`Thinker: ${label}. ${detail}`}>
      <span aria-hidden>·</span>
      <span aria-hidden className="flex h-3 items-end gap-[1px]">
        {p.shape.map((s) => (
          <span
            key={s.id}
            className="block w-[3px]"
            style={{
              height: `${Math.max(2, Math.round((s.share / max) * 12))}px`,
              background: s.id === p.id ? "var(--mk-indigo)" : s.id === p.secondary?.id ? "var(--mk-indigo-bright)" : "var(--mk-rule)",
            }}
          />
        ))}
      </span>
      {/* Just the main persona here; a close second is in the hover text. */}
      <span className="font-medium text-[var(--mk-indigo-deep)]">{p.name}</span>
    </span>
  );
}
