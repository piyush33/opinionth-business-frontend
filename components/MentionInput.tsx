"use client";

// A text input (or textarea, with `multiline`) that suggests people while
// you type "@name".
// Every keystroke after "@" narrows the list to everyone in the workspace
// whose username or name contains what's typed (guests only see people in
// their spaces; the server applies that). Arrow keys move, Enter or Tab
// picks, Escape closes. Picking inserts "@username ".
import { forwardRef, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import type React from "react";
import { MembersApi, type Member } from "@/utils/api";
import { currentOrgId, sessionKey } from "@/lib/session";

// One fetch per workspace and sign-in, shared by every input (a guest sees
// fewer people, so another sign-in mustn't reuse the list).
const cache = new Map<string, Promise<Member[]>>();
export const loadMembers = (orgId: number) => {
  const key = `${sessionKey()}|${orgId}`;
  let p = cache.get(key);
  if (!p) {
    p = MembersApi.list(orgId)
      .then((r) => r.data ?? [])
      .catch(() => {
        cache.delete(key);
        return [];
      });
    cache.set(key, p);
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

/** People matching "@query": username/name prefix matches first, then anything containing it. */
export function matchMembers(members: Member[], query: string): Member[] {
  const q = query.toLowerCase();
  const list = members.filter((m) => !m.isMe);
  if (!q) return list;
  const starts = (s?: string | null) => !!s && s.toLowerCase().startsWith(q);
  const has = (s?: string | null) => !!s && s.toLowerCase().includes(q);
  return list
    .filter((m) => has(m.username) || has(m.name))
    .sort((a, b) => Number(starts(b.username) || starts(b.name)) - Number(starts(a.username) || starts(a.name)));
}

type Field = HTMLInputElement | HTMLTextAreaElement;
type Props = Omit<React.InputHTMLAttributes<HTMLInputElement> & React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange" | "onKeyDown"> & {
  value: string;
  onValueChange: (v: string) => void;
  /** Enter with no suggestion open (e.g. post the comment). Single-line only. */
  onSubmit?: () => void;
  onKeyDown?: (e: React.KeyboardEvent<Field>) => void;
  /** Render a textarea (Enter adds a line unless the list is open). */
  multiline?: boolean;
  /** Classes for the positioning wrapper. */
  wrapperClassName?: string;
};

const MentionInput = forwardRef<Field, Props>(function MentionInput(
  { value, onValueChange, onSubmit, className, onKeyDown, multiline, wrapperClassName, ...rest },
  outer,
) {
  const ref = useRef<Field>(null);
  useImperativeHandle(outer, () => ref.current as Field);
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

  const matches = useMemo(() => (tok && members ? matchMembers(members, tok.query) : []), [tok, members]);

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

  const keyDown = (e: React.KeyboardEvent<Field>) => {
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
    if (!multiline && !e.defaultPrevented && e.key === "Enter" && !e.shiftKey && onSubmit) {
      e.preventDefault();
      onSubmit();
    }
  };

  const Tag = (multiline ? "textarea" : "input") as "input";
  return (
    <div className={wrapperClassName ?? "relative min-w-0 flex-1"}>
      <Tag
        {...(rest as React.InputHTMLAttributes<HTMLInputElement>)}
        ref={ref as React.RefObject<HTMLInputElement>}
        {...(multiline ? {} : { type: "text" })}
        value={value}
        onChange={(e) => {
          onValueChange(e.target.value);
          requestAnimationFrame(refresh);
        }}
        onKeyDown={keyDown}
        onKeyUp={(e) => {
          if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key) || (multiline && !open && ["ArrowUp", "ArrowDown"].includes(e.key))) refresh();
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
});

export default MentionInput;
