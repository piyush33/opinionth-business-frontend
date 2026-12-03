// Share a card link: the system share sheet on phones and tablets, the
// clipboard elsewhere (with an old-school fallback when the clipboard API is
// blocked). Tells the person what happened either way.
import { toast } from "sonner";

export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

const legacyCopy = (text: string) => {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
};

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  return legacyCopy(text);
}

/** Link to a card, opened in its space. */
export const cardLink = (id: number | string) => `${window.location.origin}/event/${id}`;

export async function shareCard(card: { id: number | string; title?: string | null }): Promise<ShareResult> {
  const url = cardLink(card.id);
  const title = card.title?.trim() || `Card ${card.id}`;
  const touch = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  if (touch && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, url });
      return "shared";
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return "cancelled";
      // Share sheet unavailable: copy instead.
    }
  }
  if (await copyText(url)) {
    toast.success("Link copied", {
      description: `Card @${card.id}. Only people who can see this space can open it.`,
    });
    return "copied";
  }
  toast.error("Couldn't copy the link", { description: url, duration: 10000 });
  return "failed";
}
