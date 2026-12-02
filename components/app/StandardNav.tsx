"use client";

// The top bar with everything wired: notifications (with the unread dot),
// messages and settings popups, for pages that don't manage these
// themselves. Takes the same props as AppNav otherwise.
import { useEffect, useState } from "react";
import type { ComponentProps } from "react";
import AppNav from "@/components/app/AppNav";
import InboxPopup from "@/components/popups/inbox-popup";
import SettingsPopup from "@/components/popups/settings-popup";
import NotificationsPopup from "@/components/popups/notifications-popup";
import { readAuth } from "@/lib/ai/client";

type Props = Omit<ComponentProps<typeof AppNav>, "unreadCount" | "onNotifications" | "onInbox" | "onSettings">;

export default function StandardNav(props: Props) {
  const [open, setOpen] = useState<null | "inbox" | "settings" | "notifications">(null);
  const [unread, setUnread] = useState(0);

  // Unread notifications: on arrival, then every 30s (as on Home).
  useEffect(() => {
    let username: string | undefined;
    try {
      username = JSON.parse(localStorage.getItem("profileUser") || "null")?.username;
    } catch {
      /* unreadable */
    }
    const { orgId, token } = readAuth();
    if (!username || !orgId) return;
    const refresh = () =>
      fetch(`/nest-api/orgs/${orgId}/notifications/user/${username}/unread-count`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && setUnread(Number(j.count) || 0))
        .catch(() => undefined);
    refresh();
    const id = setInterval(refresh, 30000);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      <AppNav
        {...props}
        unreadCount={unread}
        onNotifications={() => setOpen("notifications")}
        onInbox={() => setOpen("inbox")}
        onSettings={() => setOpen("settings")}
      />
      <InboxPopup isOpen={open === "inbox"} onClose={() => setOpen(null)} />
      <SettingsPopup isOpen={open === "settings"} onClose={() => setOpen(null)} />
      <NotificationsPopup isOpen={open === "notifications"} onClose={() => setOpen(null)} onAllRead={() => setUnread(0)} />
    </>
  );
}
