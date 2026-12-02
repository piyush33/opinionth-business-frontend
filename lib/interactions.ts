"use client";

// Likes, saves and reposts on cards (one per person per card, stored on the
// card), and real counts. Setting one is idempotent on the server, so a
// repeat or a race can't leave things out of step.
import { readAuth } from "@/lib/ai/client";

export type Kind = "like" | "save" | "repost";
export type CardStats = { id: number; likes: number; reposts: number; comments: number; liked: boolean; saved: boolean; reposted: boolean };

const ROUTE: Record<Kind, string> = { like: "likes", save: "saves", repost: "reposts" };

function me(): string | null {
  try {
    return JSON.parse(localStorage.getItem("profileUser") || "null")?.username ?? null;
  } catch {
    return null;
  }
}

/** Turn one on/off; returns the card's fresh stats. */
export async function setInteraction(kind: Kind, cardId: number, on: boolean): Promise<CardStats | null> {
  const username = me();
  if (!username) throw new Error("Please sign in again.");
  const res = await fetch(`/nest-api/${ROUTE[kind]}/homefeed/${encodeURIComponent(username)}/${cardId}`, { method: on ? "POST" : "DELETE" });
  if (!res.ok) throw new Error(res.status === 404 ? "This card isn't available." : "Couldn't update. Try again.");
  const j = await res.json().catch(() => null);
  return j?.stats ?? null;
}

/** Counts and your own state for these cards (ones you can't see are left out). */
export async function loadStats(ids: number[]): Promise<Record<number, CardStats>> {
  const { orgId } = readAuth();
  const out: Record<number, CardStats> = {};
  const unique = [...new Set(ids)].filter((n) => Number.isInteger(n) && n > 0);
  for (let i = 0; i < unique.length; i += 200) {
    const res = await fetch(`/nest-api/orgs/${orgId}/homefeed/items/stats?ids=${unique.slice(i, i + 200).join(",")}`);
    if (!res.ok) continue;
    for (const s of (await res.json()) as CardStats[]) out[s.id] = s;
  }
  return out;
}

/** Who liked or reposted a card. */
export async function loadPeople(cardId: number, kind: "like" | "repost") {
  const { orgId } = readAuth();
  const res = await fetch(`/nest-api/orgs/${orgId}/homefeed/item/${cardId}/people/${kind}`);
  return res.ok ? ((await res.json()) as { username: string; name: string | null; image: string | null }[]) : [];
}

/** Apply a toggle to a stats entry before the server answers. */
export function optimistic(s: CardStats | undefined, kind: Kind, on: boolean, id: number): CardStats {
  const base: CardStats = s ?? { id, likes: 0, reposts: 0, comments: 0, liked: false, saved: false, reposted: false };
  if (kind === "like") return { ...base, liked: on, likes: Math.max(0, base.likes + (on === base.liked ? 0 : on ? 1 : -1)) };
  if (kind === "repost") return { ...base, reposted: on, reposts: Math.max(0, base.reposts + (on === base.reposted ? 0 : on ? 1 : -1)) };
  return { ...base, saved: on };
}
