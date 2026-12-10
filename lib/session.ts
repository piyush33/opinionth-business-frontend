// Who's signed in and in which workspace, from what login saved.
export type Me = { username: string; name?: string; image?: string | null };

export const currentUser = (): Me | null => {
  try {
    const p = JSON.parse(localStorage.getItem("profileUser") || "null");
    return p?.username ? p : null;
  } catch {
    return null;
  }
};

export const currentOrgId = (): number | null => {
  try {
    const org = JSON.parse(localStorage.getItem("activeOrg") || "null");
    const id = typeof org === "number" ? org : org?.id;
    return Number.isFinite(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
};

/**
 * Changes with every sign-in (the end of the session token). In-memory
 * caches of what one person can see are keyed by it, so after logging out
 * and in, as anyone, nothing cached for the last session shows.
 */
export const sessionKey = (): string => {
  try {
    return (localStorage.getItem("token") || "").slice(-24);
  } catch {
    return "";
  }
};

/** Fired when messages are read so badges refresh straight away. */
export const MESSAGES_READ = "collabrr:messages-read";

export const timeAgo = (iso: string) => {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 45) return "now";
  if (s < 3600) return `${Math.floor(s / 60) || 1}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};
