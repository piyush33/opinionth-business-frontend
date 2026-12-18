"use client";

// Converge timers from every space you're in, on every page: the same pill
// a space page shows, naming the space. Clicking it opens that space with
// the Converge panel on the point. Inside a space (and in the editor) the
// space page's own pill takes over.
import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import ConvergeTimerDock from "@/components/ai/ConvergeTimerDock";
import { ACROSS } from "@/lib/ai/useConvergence";
import { convergeApi, type ActiveTimer } from "@/lib/ai/think";
import { readAuth } from "@/lib/ai/client";

const POLL_MS = 60_000;

export default function GlobalConvergeTimers() {
  const pathname = usePathname();
  const router = useRouter();
  const [timers, setTimers] = useState<ActiveTimer[]>([]);
  const hidden = !pathname || pathname.startsWith("/event/") || pathname.startsWith("/create");

  const load = useCallback(async () => {
    const { token, orgId } = readAuth();
    if (!token || orgId == null) return setTimers([]);
    try {
      setTimers(await convergeApi.activeTimers());
    } catch {
      /* an older backend, or offline: show nothing */
    }
  }, []);

  useEffect(() => {
    if (hidden) return;
    void load();
    const t = window.setInterval(load, POLL_MS);
    const onFocus = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [hidden, load]);

  if (hidden || !timers.length) return null;
  const byPoint = new Map(timers.map((t) => [`${t.layerId}:${t.pointId}`, t]));

  return (
    <ConvergeTimerDock
      clickOpens
      items={timers.map((t) => ({
        point: { id: `${t.layerId}:${t.pointId}`, phase: t.phase, question: t.question },
        timer: t.timer,
        space: t.space,
      }))}
      onOpen={(p) => {
        const t = byPoint.get(p.id);
        if (!t) return;
        try {
          localStorage.setItem("lastVisitedCardLayerid", String(t.layerId));
        } catch {
          /* storage blocked */
        }
        const scope = t.phase === ACROSS ? "all" : t.phase;
        router.push(`/event/${t.openCardId}?converge=${encodeURIComponent(scope)}&point=${encodeURIComponent(t.pointId)}`);
      }}
      onTimer={async (id, op) => {
        const t = byPoint.get(id);
        if (!t) return;
        try {
          await convergeApi.post(t.layerId, "/timer", { pointId: t.pointId, op });
        } finally {
          void load();
        }
      }}
    />
  );
}
