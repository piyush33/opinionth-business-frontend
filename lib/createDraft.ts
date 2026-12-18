"use client";

// Unsaved work on the create page, kept in this browser so a crash, reload,
// accidental navigation or closed tab doesn't lose it. One draft per place:
// a new space, a given space, or a given card being edited.
import type { Block } from "@/lib/blocks";

export type CreateDraft = {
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
  savedAt: number;
};

const KEEP_MS = 14 * 24 * 60 * 60 * 1000;
const PREFIX = "createDraft:";

export function draftKey(username: string | null | undefined, place: string) {
  return `${PREFIX}${username || "me"}:${place}`;
}

export function readDraft(key: string): CreateDraft | null {
  try {
    const d = JSON.parse(localStorage.getItem(key) || "null") as CreateDraft | null;
    if (!d || typeof d.savedAt !== "number" || Date.now() - d.savedAt > KEEP_MS) {
      localStorage.removeItem(key);
      return null;
    }
    return d;
  } catch {
    return null;
  }
}

export function writeDraft(key: string, d: Omit<CreateDraft, "savedAt">) {
  try {
    localStorage.setItem(key, JSON.stringify({ ...d, savedAt: Date.now() }));
    return true;
  } catch {
    return false; // full or blocked: nothing to do
  }
}

export function clearDraft(key: string | null) {
  if (!key) return;
  try {
    localStorage.removeItem(key);
  } catch {
    /* blocked */
  }
}

export const hasContent = (d: Pick<CreateDraft, "title" | "description" | "webLink" | "modalText" | "imageUrl" | "blocks">) =>
  !!(d.title.trim() || d.description.trim() || d.webLink.trim() || d.modalText.trim() || d.imageUrl || d.blocks.length);

export function ago(ms: number) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}
