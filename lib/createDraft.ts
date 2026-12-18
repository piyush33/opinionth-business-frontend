"use client";

// Card drafts from the create page: many per person, kept on the server so
// they follow you between devices, with a copy in this browser so nothing is
// lost while offline or if a save fails. Autosave and Save as draft both
// write here.
import type { Block } from "@/lib/blocks";
import { readAuth } from "@/lib/ai/client";

export type DraftData = {
  title: string;
  description: string;
  webLink: string;
  modalText: string;
  imageUrl: string;
  hybrid: boolean;
  blocks: Block[];
  category: { id: string; name?: string } | null;
  phase: { id: string; name: string; description: string } | null;
  roleTypeIds: string[];
};

/** Where the draft will land. `card` is what the page needs to reopen it there. */
export type DraftPlace =
  | { kind: "new" }
  | { kind: "space"; layerId: number; label?: string | null; card?: unknown }
  | { kind: "edit"; cardId: number; label?: string | null; card?: unknown };

export type DraftSummary = { id: string; title: string; snippet: string; place: DraftPlace; updatedAt: string };
export type Draft = DraftSummary & { data: DraftData };
type Local = Draft & { synced: boolean };

const LOCAL_KEY = "cardDrafts";

export const newDraftId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ ((Math.random() * 16) >> (Number(c) / 4))).toString(16));

export const hasContent = (d: Pick<DraftData, "title" | "description" | "webLink" | "modalText" | "imageUrl" | "blocks">) =>
  !!(d.title.trim() || d.description.trim() || d.webLink.trim() || d.modalText.trim() || d.imageUrl || d.blocks.length);

/** A line of what the draft says, for the list. */
export function snippetOf(d: DraftData) {
  const fromBlocks = d.blocks
    .map((b) => (b.type === "text" ? b.md : b.type === "chart" ? b.title ?? "Chart" : b.type === "image" ? b.caption ?? "Image" : ""))
    .join(" ");
  return (d.description || d.modalText || fromBlocks || d.webLink || "")
    .replace(/[#*_>`[\]()-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

// ---- this browser's copy ------------------------------------------------------

function me() {
  try {
    return (JSON.parse(localStorage.getItem("profileUser") || "null")?.username as string) || "me";
  } catch {
    return "me";
  }
}
function localAll(): Record<string, Local> {
  try {
    const { orgId } = readAuth();
    const all = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
    return all?.[`${orgId}:${me()}`] ?? {};
  } catch {
    return {};
  }
}
function localPut(fn: (m: Record<string, Local>) => void) {
  try {
    const { orgId } = readAuth();
    const all = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}") || {};
    const k = `${orgId}:${me()}`;
    const m = all[k] ?? {};
    fn(m);
    all[k] = m;
    localStorage.setItem(LOCAL_KEY, JSON.stringify(all));
  } catch {
    /* full or blocked: the server copy still counts */
  }
}

// ---- server -------------------------------------------------------------------

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const { token, orgId } = readAuth();
  if (!token || orgId == null) throw new Error("Please sign in again.");
  const res = await fetch(`/nest-api/orgs/${orgId}/homefeed/drafts${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.body ? { "Content-Type": "application/json" } : {}) },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = Array.isArray(json?.message) ? json.message[0] : json?.message;
    throw new Error(msg || `Couldn't reach drafts (${res.status}).`);
  }
  return json as T;
}

const putServer = (d: Draft) =>
  call<{ id: string; updatedAt: string }>(`/${d.id}`, {
    method: "PUT",
    body: JSON.stringify({ title: d.title, snippet: d.snippet, place: d.place, data: d.data }),
  });

// ---- API ----------------------------------------------------------------------

/**
 * Save a draft: to this browser at once, then to the server. Resolves with
 * where it landed ("server", or "device" when the server couldn't be reached).
 */
export async function saveDraft(id: string, place: DraftPlace, data: DraftData): Promise<"server" | "device"> {
  const d: Draft = {
    id,
    title: data.title.trim().slice(0, 200),
    snippet: snippetOf(data),
    place,
    data,
    updatedAt: new Date().toISOString(),
  };
  localPut((m) => {
    m[id] = { ...d, synced: false };
  });
  try {
    await putServer(d);
    localPut((m) => {
      if (m[id] && m[id].updatedAt === d.updatedAt) m[id].synced = true;
    });
    return "server";
  } catch {
    return "device";
  }
}

/** Every draft, newest first: the server's and any only in this browser (which get sent up). */
export async function listDrafts(): Promise<DraftSummary[]> {
  const local = localAll();
  let server: DraftSummary[] | null = null;
  try {
    server = await call<DraftSummary[]>("");
  } catch {
    /* offline or not deployed yet: show this browser's */
  }
  const byId = new Map<string, DraftSummary>();
  for (const s of server ?? []) byId.set(s.id, s);
  const serverIds = new Set((server ?? []).map((s) => s.id));
  for (const l of Object.values(local)) {
    // Sent up before and gone from the server: deleted on another device.
    if (server && l.synced && !serverIds.has(l.id)) {
      localPut((m) => delete m[l.id]);
      continue;
    }
    const s = byId.get(l.id);
    if (!s || new Date(l.updatedAt) > new Date(s.updatedAt)) {
      byId.set(l.id, { id: l.id, title: l.title, snippet: l.snippet, place: l.place, updatedAt: l.updatedAt });
      if (server && !l.synced)
        void putServer(l)
          .then(() => localPut((m) => m[l.id] && (m[l.id].synced = true)))
          .catch(() => undefined);
    }
  }
  return [...byId.values()].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
}

/** One draft to reopen: whichever copy is newer. */
export async function getDraft(id: string): Promise<Draft | null> {
  const l = localAll()[id] ?? null;
  try {
    const s = await call<Draft>(`/${id}`);
    return l && new Date(l.updatedAt) > new Date(s.updatedAt) ? l : s;
  } catch {
    return l;
  }
}

export async function deleteDraft(id: string | null) {
  if (!id) return;
  localPut((m) => delete m[id]);
  await call(`/${id}`, { method: "DELETE" }).catch(() => undefined);
}

export function placeLabel(p: DraftPlace) {
  if (p.kind === "space") return p.label ? `In ${p.label}` : "In a space";
  if (p.kind === "edit") return `Editing card ${p.cardId}${p.label ? ` · ${p.label}` : ""}`;
  return "New space";
}

export function ago(at: string | number) {
  const s = Math.max(0, Math.round((Date.now() - new Date(at).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}
