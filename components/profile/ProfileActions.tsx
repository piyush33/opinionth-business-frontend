"use client";

// Share and More on a profile. Share opens the device's share sheet where
// there is one (phones), else copies the profile link. More has copy link,
// copy @username, and Edit profile (yours) or Send a message (theirs).
import { useEffect, useRef, useState } from "react";
import { AtSign, Link2, MapPin, MessageCircle, MoreHorizontal, Pencil, Share } from "lucide-react";
import { toast } from "sonner";

const iconBtn =
  "grid h-9 w-9 place-items-center rounded-[4px] border border-[var(--mk-ink)] bg-white text-[var(--mk-ink)] transition-colors hover:bg-[var(--mk-indigo-soft)]";

export const profileLink = (username: string) =>
  `${window.location.origin}/profile/user?u=${encodeURIComponent(username)}`;

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Couldn't copy. Your browser blocked the clipboard.");
  }
}

export default function ProfileActions({
  username,
  name,
  own,
  onEdit,
  onMessage,
}: {
  username: string;
  name?: string;
  own: boolean;
  onEdit?: () => void;
  onMessage?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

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

  const share = async () => {
    const url = profileLink(username);
    // The share sheet on touch devices; a copied link everywhere else.
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: name ? `${name} on Collabrr` : `@${username} on Collabrr`, url });
        return;
      } catch (e) {
        if ((e as { name?: string })?.name === "AbortError") return;
      }
    }
    copy(url, "Profile link copied");
  };

  const item =
    "flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13.5px] tracking-tight text-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]";
  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <>
      <button type="button" aria-label="Share profile" title="Share profile" onClick={share} className={iconBtn}>
        <Share className="h-4 w-4" />
      </button>
      <div ref={box} className="relative">
        <button
          type="button"
          aria-label="More options"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={`${iconBtn} ${open ? "bg-[var(--mk-indigo-soft)]" : ""}`}
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
        {open && (
          <div role="menu" className="absolute right-0 top-[calc(100%+6px)] z-50 w-56 overflow-hidden rounded-[5px] border border-[var(--mk-ink)] bg-white py-1 shadow-[3px_3px_0_var(--mk-ink)]">
            <button role="menuitem" type="button" className={item} onClick={pick(() => copy(profileLink(username), "Profile link copied"))}>
              <Link2 className="h-4 w-4 text-[var(--mk-ink-2)]" /> Copy profile link
            </button>
            <button role="menuitem" type="button" className={item} onClick={pick(() => copy(`@${username}`, `Copied @${username}`))}>
              <AtSign className="h-4 w-4 text-[var(--mk-ink-2)]" /> Copy @{username}
            </button>
            {own && onEdit && (
              <button role="menuitem" type="button" className={`${item} border-t border-[var(--mk-rule)]`} onClick={pick(onEdit)}>
                <Pencil className="h-4 w-4 text-[var(--mk-ink-2)]" /> Edit profile
              </button>
            )}
            {!own && onMessage && (
              <button role="menuitem" type="button" className={`${item} border-t border-[var(--mk-rule)]`} onClick={pick(onMessage)}>
                <MessageCircle className="h-4 w-4 text-[var(--mk-ink-2)]" /> Send a message
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}

/** Bio, location and website under a profile's name, when set. */
export function ProfileAbout({ bio, location, website }: { bio?: string | null; location?: string | null; website?: string | null }) {
  if (!bio && !location && !website) return null;
  const host = (() => {
    try {
      return website ? new URL(website).host.replace(/^www\./, "") : "";
    } catch {
      return website ?? "";
    }
  })();
  return (
    <div className="mt-2 max-w-xl space-y-1.5">
      {bio && <p className="whitespace-pre-line text-[14px] leading-relaxed tracking-[-0.01em] text-[var(--mk-ink)]">{bio}</p>}
      {(location || website) && (
        <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[13px] tracking-tight text-[var(--mk-ink-2)] lg:justify-start">
          {location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {location}
            </span>
          )}
          {website && /^https?:\/\//i.test(website) && (
            <a href={website} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-[var(--mk-indigo)] hover:underline">
              {host}
            </a>
          )}
        </p>
      )}
    </div>
  );
}
