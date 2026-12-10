"use client";

// Tag people into a new space: the workspace's members as chips to tap, with
// a search. Tagged people are added to the space once it's created, and each
// is notified (and the space shows in their "open spaces" floater).
import { useEffect, useMemo, useState } from "react";
import { Check, Search, UserPlus } from "lucide-react";
import { MembersApi, type Member } from "@/utils/api";
import { field, tag } from "@/components/app/ui";

const SHOWN = 24;

export default function TagPeople({
  orgId,
  me,
  selected,
  onChange,
}: {
  orgId: number | null;
  me: string;
  selected: string[];
  onChange: (usernames: string[]) => void;
}) {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!orgId) return;
    let live = true;
    MembersApi.list(orgId)
      .then((r) => live && setMembers((r.data ?? []).filter((m) => m.username !== me)))
      .catch(() => live && setMembers([]));
    return () => {
      live = false;
    };
  }, [orgId, me]);

  const shown = useMemo(() => {
    const all = members ?? [];
    const t = q.trim().toLowerCase();
    const hits = t ? all.filter((m) => m.username.toLowerCase().includes(t) || (m.name ?? "").toLowerCase().includes(t)) : all;
    // The people you've picked stay in view, first.
    return [...hits.filter((m) => selected.includes(m.username)), ...hits.filter((m) => !selected.includes(m.username))].slice(0, SHOWN);
  }, [members, q, selected]);

  if (members && !members.length) return null;
  const toggle = (u: string) => onChange(selected.includes(u) ? selected.filter((x) => x !== u) : [...selected, u]);

  return (
    <div className="mt-5 rounded-[6px] border border-[var(--mk-ink)] bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--mk-rule)] px-3 py-2">
        <UserPlus className="h-4 w-4 text-[var(--mk-indigo)]" aria-hidden />
        <span className={tag}>Tag people into this space</span>
        {selected.length > 0 && <span className="text-[12px] font-semibold text-[var(--mk-indigo-deep)]">{selected.length} tagged</span>}
        <span className="ml-auto text-[12px] text-[var(--mk-ink-2)]">They&apos;ll be added and notified</span>
      </div>
      <div className="p-3">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a8ea0]" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people" className={`${field} py-2 pl-9 text-[14px]`} aria-label="Search people to tag" />
        </label>
        {!members ? (
          <p className="mt-3 text-[13px] text-[var(--mk-ink-2)]">Loading people…</p>
        ) : (
          <div className="mt-3 flex max-h-40 flex-wrap gap-2 overflow-y-auto">
            {shown.map((m) => {
              const on = selected.includes(m.username);
              return (
                <button
                  key={m.username}
                  type="button"
                  onClick={() => toggle(m.username)}
                  aria-pressed={on}
                  className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-1 text-[13px] transition-colors ${
                    on
                      ? "border-[var(--mk-indigo)] bg-[var(--mk-indigo)] text-white"
                      : "border-[var(--mk-rule)] bg-white text-[var(--mk-ink)] hover:border-[var(--mk-ink)]"
                  }`}
                >
                  {on ? (
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <span className="grid h-4 w-4 place-items-center rounded-[2px] bg-[var(--mk-indigo-soft)] text-[9px] font-bold text-[var(--mk-indigo-deep)]" aria-hidden>
                      {(m.name || m.username).charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="font-medium">{m.name || m.username}</span>
                  {m.name && <span className={on ? "text-white/75" : "text-[var(--mk-ink-2)]"}>@{m.username}</span>}
                </button>
              );
            })}
            {!shown.length && <p className="text-[13px] text-[var(--mk-ink-2)]">No one matches “{q}”.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
