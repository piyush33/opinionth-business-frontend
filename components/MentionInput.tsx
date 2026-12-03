"use client";

// A one-line text input that suggests people while you type "@name".
// Every keystroke after "@" narrows the list to everyone in the workspace
// whose username or name contains what's typed (guests only see people in
// their spaces; the server applies that). Arrow keys move, Enter or Tab
// picks, Escape closes. Picking inserts "@username ".
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type React from "react";
import { MembersApi, type Member } from "@/utils/api";
import { currentOrgId } from "@/lib/session";

// One fetch per workspace per page load, shared by every input.
const cache = new Map<number, Promise<Member[]>>();
const loadMembers = (orgId: number) => {
  let p = cache.get(orgId);
  if (!p) {
    p = MembersApi.list(orgId)
      .then((r) => r.data ?? [])
      .catch(() => {
        cache.delete(orgId);
        return [];
      });
    cache.set(orgId, p);
  }
  return p;
};

/** The "@partial" right before the caret, if the caret is in one. */
const tokenAt = (text: string, caret: number) => {
  const m = /(^|[^\w@])@([\w.-]*)$/.exec(text.slice(0, caret));
  if (!m) return null;
  const query = m[2];
  if (/^\d+$/.test(query)) return null; // @123 is a card link, not a person
  return { start: caret - query.length - 1, query };
};

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: string;
  onValueChange: (v: string) => void;
  /** Enter with no suggestion open (e.g. post the comment). */
  onSubmit?: () => void;
};

export default function MentionInput({ value, onValueChange, onSubmit, className, onKeyDown, ...rest }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [tok, setTok] = useState<{ start: number; query: string } | null>(null);
  const [active, setActive] = useState(0);

  const refresh = () => {
    const el = ref.current;
    if (!el) return;
    const t = tokenAt(el.value, el.selectionStart ?? el.value.length);
    setTok(t);
    setActive(0);
    if (t && members === null) {
      const org = currentOrgId();
      if (org) loadMembers(org).then(setMembers);
    }
  };

  const matches = useMemo(() => {
    if (!tok || !members) return [];
    const q = tok.query.toLowerCase();
    const list = members.filter((m) => !m.isMe);
    if (!q) return list;
    const starts = (s?: string | null) => !!s && s.toLowerCase().startsWith(q);
    const has = (s?: string | null) => !!s && s.toLowerCase().includes(q);
    // Username/name prefix matches first, then anything containing it.
    return list
      .filter((m) => has(m.username) || has(m.name))
      .sort((a, b) => Number(starts(b.username) || starts(b.name)) - Number(starts(a.username) || starts(a.name)));
  }, [tok, members]);

  const open = !!tok && matches.length > 0;

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, listId]);

  const pick = (m: Member) => {
    if (!tok) return;
    const el = ref.current;
    const caret = el?.selectionStart ?? value.length;
    const before = value.slice(0, tok.start);
    const after = value.slice(caret).replace(/^[\w.-]*/, "");
    const insert = `@${m.username} `;
    const next = before + insert + after.replace(/^ /, "");
    onValueChange(next);
    setTok(null);
    requestAnimationFrame(() => {
      el?.focus();
      const pos = before.length + insert.length;
      el?.setSelectionRange(pos, pos);
    });
  };

  const keyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (open) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((i) => (i + 1) % matches.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((i) => (i - 1 + matches.length) % matches.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        pick(matches[Math.min(active, matches.length - 1)]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setTok(null);
        return;
      }
    }
    onKeyDown?.(e);
    if (!e.defaultPrevented && e.key === "Enter" && !e.shiftKey && onSubmit) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <div className="relative min-w-0 flex-1">
      <input
        {...rest}
        ref={ref}
        type="text"
        value={value}
        onChange={(e) => {
          onValueChange(e.target.value);
          requestAnimationFrame(refresh);
        }}
        onKeyDown={keyDown}
        onKeyUp={(e) => {
          if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) refresh();
        }}
        onClick={refresh}
        onBlur={() => setTimeout(() => setTok(null), 120)}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        className={className}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="People to mention"
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-[4px] border border-[var(--mk-ink)] bg-white py-1 shadow-[3px_3px_0_var(--mk-ink)]"
        >
          {matches.map((m, i) => (
            <li
              key={m.username}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(m);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-2 px-3 py-1.5 text-[14px] tracking-tight ${
                i === active ? "bg-[var(--mk-indigo-soft)] text-[var(--mk-indigo-deep)]" : "text-[var(--mk-ink)]"
              }`}
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded-[3px] border border-[var(--mk-ink)] bg-[var(--mk-indigo-soft)] text-[11px] font-bold">
                {m.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.image} alt="" className="h-full w-full object-cover" />
                ) : (
                  m.username.slice(0, 1).toUpperCase()
                )}
              </span>
              <span className="font-semibold">@{m.username}</span>
              {m.name && m.name !== m.username && (
                <span className="truncate text-[var(--mk-ink-2)]">{m.name}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
