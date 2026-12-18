"use client";

// Client for the AI command bar (Cmd/Ctrl+K) on the backend: send a message
// (a background task, polled like Ask AI), the person's saved conversations,
// and applying a drafted card or edit through the normal card endpoints.
import { readAuth } from "@/lib/ai/client";

export type CmdCardRef = { id: number; title: string | null; username: string; layerId: number | null; space: string | null };
export type CmdSpace = { layerId: number; key: number; category: string | null; label: string; cardCount: number; locked: boolean };
export type AddDraft = {
  kind: "add";
  layerId: number | null;
  spaces: CmdSpace[];
  title: string;
  description: string;
  text: string;
  phase: string;
  roleTypes: string[];
  relatedCardIds: number[];
  rationale: string;
  respondsTo?: number | null;
};
export type EditDraft = {
  kind: "edit";
  cardId: number;
  layerId: number | null;
  space: string | null;
  summary: string;
  before: { title: string; description: string; text: string; phase: string | null };
  after: { title: string; description: string; text: string; phase: string | null };
  blocks: unknown[] | null;
};
export type CmdConvergePoint = {
  id: string;
  phase: string;
  question: string;
  status: "decided" | "deferred" | "converged" | "open";
  stance: string | null;
  positions: { stance: string; votes: number; cardIds: number[] }[];
  need: number;
  eligible: number;
  leaning: string;
  reason: string | null;
  decidedBy: string | null;
};
export type CmdConvergence = { layerId: number; space: string; openCardId: number; readAt: string | null; points: CmdConvergePoint[] };
export type CmdMsg = {
  role: "user" | "ai";
  text: string;
  at: string;
  intent?: "answer" | "add" | "update" | "chat";
  cards?: CmdCardRef[];
  draft?: AddDraft | EditDraft;
  convergence?: CmdConvergence[];
  applied?: { cardId: number; at: string };
  layerId?: number | null;
};
export type ThreadSummary = { id: string; title: string; updatedAt: string };
export type Thread = ThreadSummary & { messages: CmdMsg[] };

const POLL_MS = 1000;
const MAX_WAIT_MS = 150_000;

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });

function auth() {
  const { token, orgId } = readAuth();
  if (!token || orgId == null) throw new Error("Please sign in again.");
  return { token, orgId };
}

async function call<T>(path: string, init?: RequestInit, signal?: AbortSignal): Promise<T> {
  const { token, orgId } = auth();
  let res: Response;
  try {
    res = await fetch(`/nest-api/orgs/${orgId}/homefeed${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, ...(init?.body ? { "Content-Type": "application/json" } : {}), ...(init?.headers ?? {}) },
      signal,
    });
  } catch (e) {
    if ((e as { name?: string })?.name === "AbortError") throw e;
    throw new Error("Couldn't reach the server. Check your connection.");
  }
  const json = await res.json().catch(() => null);
  if (res.status === 401) throw new Error("Session expired. Please sign in again.");
  if (!res.ok) {
    const msg = Array.isArray(json?.message) ? json.message[0] : json?.message;
    throw new Error(msg || "Something went wrong.");
  }
  return json as T;
}

export const commandApi = {
  /** Send a message; resolves with the saved user message and the AI's reply. */
  async send(
    input: { text: string; threadId?: string | null; layerId?: number | null },
    signal?: AbortSignal,
    onThread?: (threadId: string) => void,
  ): Promise<{ threadId: string; index: number; user: CmdMsg; message: CmdMsg }> {
    const started = await call<{ id: string; threadId: string }>(
      "/command",
      { method: "POST", body: JSON.stringify({ text: input.text, threadId: input.threadId ?? undefined, layerId: input.layerId ?? undefined }) },
      signal,
    );
    onThread?.(started.threadId);
    const t0 = Date.now();
    for (;;) {
      await sleep(POLL_MS, signal);
      const v = await call<{ status: string; result?: { threadId: string; index: number; user: CmdMsg; message: CmdMsg }; error?: string }>(
        `/think/tasks/${started.id}`,
        undefined,
        signal,
      );
      if (v.status === "done" && v.result) return v.result;
      if (v.status === "error") throw new Error(v.error || "The AI request failed.");
      if (Date.now() - t0 > MAX_WAIT_MS) throw new Error("The AI is taking too long. Try again.");
    }
  },
  threads: (signal?: AbortSignal) => call<ThreadSummary[]>("/command/threads", undefined, signal),
  thread: (id: string, signal?: AbortSignal) => call<Thread>(`/command/threads/${id}`, undefined, signal),
  remove: (id: string) => call<{ ok: true }>(`/command/threads/${id}`, { method: "DELETE" }),
  applied: (id: string, index: number, cardId: number) =>
    call<{ ok: true; applied: { cardId: number; at: string } }>(`/command/threads/${id}/applied`, {
      method: "POST",
      body: JSON.stringify({ index, cardId }),
    }),
};

function me(): { username: string; image?: string } | null {
  try {
    const u = JSON.parse(localStorage.getItem("profileUser") || localStorage.getItem("user") || "null");
    return u?.username ? u : null;
  } catch {
    return null;
  }
}

/** Post a drafted card into its space, as the signed-in person. Returns the new card's id. */
export async function addDraftedCard(d: AddDraft & { layerId: number }): Promise<number> {
  const user = me();
  if (!user) throw new Error("Please sign in again.");
  const card = await call<{ id: number }>(`/user/${encodeURIComponent(user.username)}`, {
    method: "POST",
    body: JSON.stringify({
      title: d.title.trim(),
      description: d.description,
      text: d.text,
      layerId: d.layerId,
      username: user.username,
      picture: user.image,
      visibility: "org",
      phase: d.phase || null,
      roleTypes: d.roleTypes,
    }),
  });
  if (!card?.id) throw new Error("The card wasn't created.");
  return card.id;
}

/** Save a drafted edit to one of the person's cards (the server checks they wrote it). */
export async function saveDraftedEdit(d: EditDraft): Promise<void> {
  await call(`/item/${d.cardId}`, {
    method: "PATCH",
    body: JSON.stringify({
      title: d.after.title.trim(),
      description: d.after.description,
      ...(d.after.phase ? { phase: d.after.phase } : {}),
      ...(d.blocks ? { blocks: d.blocks } : { text: d.after.text }),
    }),
  });
}
