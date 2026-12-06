"use client";
// Writing that looks like the card it becomes: bold is bold, headings are
// headings, lists are lists, as you type. Underneath it is still markdown (the
// same subset cards render), so the card, the details page, the AI and the
// exports read it unchanged. Markdown habits still work (type "- ", "1. ",
// "## " or **bold**), pasting from Docs or Word keeps the structure, pasted
// markdown is formatted, and "@" suggests people.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EditorContent, Extension, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import Suggestion, { type SuggestionProps } from "@tiptap/suggestion";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PmNode } from "@tiptap/pm/model";
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Strikethrough,
  Undo2,
  Redo2,
  type LucideIcon,
} from "lucide-react";
import { BLOCK_CSS } from "@/lib/blocks";
import { editorJsonToMd, mdToEditorHtml } from "@/lib/richText";
import { loadMembers, matchMembers } from "@/components/MentionInput";
import { currentOrgId } from "@/lib/session";
import type { Member } from "@/utils/api";

// ---------- @mentions ----------

type MentionUi = { items: Member[]; active: number; rect: DOMRect | null; pick: (m: Member) => void } | null;

const mentionKey = new PluginKey("mention-suggest");
const MentionSuggest = (bridge: { current: (ui: MentionUi) => void }, state: { current: MentionUi }) =>
  Extension.create({
    name: "mentionSuggest",
    addProseMirrorPlugins() {
      return [
        Suggestion<Member>({
          editor: this.editor,
          pluginKey: mentionKey,
          char: "@",
          allowedPrefixes: [" ", "(", "\n"],
          items: async ({ query }) => {
            if (/^\d+$/.test(query)) return []; // @123 cites a card
            const org = currentOrgId();
            return org ? matchMembers(await loadMembers(org), query).slice(0, 8) : [];
          },
          command: ({ editor, range, props }) => {
            editor.chain().focus().insertContentAt(range, `@${props.username} `).run();
          },
          render: () => {
            const show = (p: SuggestionProps<Member>, active = 0) =>
              bridge.current(p.items.length ? { items: p.items, active, rect: p.clientRect?.() ?? null, pick: (m) => p.command(m) } : null);
            return {
              onStart: (p) => show(p),
              onUpdate: (p) => show(p),
              onKeyDown: ({ event }) => {
                const ui = state.current;
                if (!ui) return false;
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  const d = event.key === "ArrowDown" ? 1 : -1;
                  bridge.current({ ...ui, active: (ui.active + d + ui.items.length) % ui.items.length });
                  return true;
                }
                if (event.key === "Enter" || event.key === "Tab") {
                  ui.pick(ui.items[Math.min(ui.active, ui.items.length - 1)]);
                  return true;
                }
                if (event.key === "Escape") {
                  bridge.current(null);
                  return true;
                }
                return false;
              },
              onExit: () => bridge.current(null),
            };
          },
        }),
      ];
    },
  });

// @person and @123 tinted while writing, as they will be on the card.
const MENTION_RE = /(^|[\s(])@([A-Za-z][\w.-]{0,38}[\w]|\d{1,9})\b/g;
const refDecorations = (doc: PmNode) => {
  const out: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText || !node.text || node.marks.some((m) => m.type.name === "code")) return;
    for (const m of node.text.matchAll(MENTION_RE)) {
      const from = pos + (m.index ?? 0) + m[1].length;
      out.push(Decoration.inline(from, from + m[2].length + 1, { class: /^\d/.test(m[2]) ? "rte-ref" : "rte-user" }));
    }
  });
  return DecorationSet.create(doc, out);
};
const refKey = new PluginKey<DecorationSet>("ref-highlight");
const RefHighlight = Extension.create({
  name: "refHighlight",
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: refKey,
        state: { init: (_c, s) => refDecorations(s.doc), apply: (tr, old) => (tr.docChanged ? refDecorations(tr.doc) : old) },
        props: { decorations: (s) => refKey.getState(s) },
      }),
    ];
  },
});

// Plain text that is clearly markdown gets formatted when pasted.
const looksLikeMd = (t: string) => /^(#{1,4}\s|\s*[-*•]\s|\s*\d{1,3}[.)]\s|>\s|```)/m.test(t) || /\*\*[^*\n]+\*\*|\[[^\]\n]+\]\(https?:\/\//.test(t);

// ---------- toolbar ----------

function Toolbar({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      ul: e.isActive("bulletList"),
      ol: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      href: (e.getAttributes("link").href as string | undefined) ?? "",
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });
  const [linking, setLinking] = useState<string | null>(null);

  const B = ({ on, label, Icon, run, disabled }: { on?: boolean; label: string; Icon: LucideIcon; run: () => void; disabled?: boolean }) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on}
      disabled={disabled}
      // Keep the selection: act on mousedown without stealing focus.
      onMouseDown={(e) => {
        e.preventDefault();
        run();
      }}
      className={`grid h-7 w-7 shrink-0 place-items-center rounded-[4px] transition-colors disabled:opacity-30 ${
        on ? "bg-[var(--mk-ink)] text-white" : "text-[var(--mk-ink-2)] hover:bg-[var(--mk-indigo-soft)] hover:text-[var(--mk-ink)]"
      }`}
    >
      <Icon className="h-[15px] w-[15px]" />
    </button>
  );
  const sep = <span className="mx-0.5 h-4 w-px shrink-0 bg-[var(--mk-rule)]" />;
  const c = () => editor.chain().focus();

  const applyLink = () => {
    const raw = (linking ?? "").trim();
    if (!raw) c().extendMarkRange("link").unsetLink().run();
    else {
      const href = /^(https?:\/\/|mailto:|\/)/i.test(raw) ? raw : `https://${raw}`;
      if (editor.state.selection.empty && !s.link) c().insertContent({ type: "text", text: raw, marks: [{ type: "link", attrs: { href } }] }).run();
      else c().extendMarkRange("link").setLink({ href }).run();
    }
    setLinking(null);
  };

  return (
    <div className="sticky top-0 z-10 border-b border-[var(--mk-rule)] bg-white/95 backdrop-blur">
      <div className="flex items-center gap-0.5 overflow-x-auto px-1.5 py-1" role="toolbar" aria-label="Formatting">
        <B label="Bold (Ctrl/⌘ B)" Icon={Bold} on={s.bold} run={() => c().toggleBold().run()} />
        <B label="Italic (Ctrl/⌘ I)" Icon={Italic} on={s.italic} run={() => c().toggleItalic().run()} />
        <B label="Strikethrough" Icon={Strikethrough} on={s.strike} run={() => c().toggleStrike().run()} />
        <B label="Inline code" Icon={Code} on={s.code} run={() => c().toggleCode().run()} />
        {sep}
        <B label="Heading" Icon={Heading2} on={s.h2} run={() => c().toggleHeading({ level: 2 }).run()} />
        <B label="Subheading" Icon={Heading3} on={s.h3} run={() => c().toggleHeading({ level: 3 }).run()} />
        {sep}
        <B label="Bulleted list" Icon={List} on={s.ul} run={() => c().toggleBulletList().run()} />
        <B label="Numbered list" Icon={ListOrdered} on={s.ol} run={() => c().toggleOrderedList().run()} />
        <B label="Quote" Icon={Quote} on={s.quote} run={() => c().toggleBlockquote().run()} />
        <B label="Divider" Icon={Minus} run={() => c().setHorizontalRule().run()} />
        <B label="Link" Icon={Link2} on={s.link || linking !== null} run={() => setLinking(linking === null ? s.href : null)} />
        <span className="flex-1" />
        <B label="Undo" Icon={Undo2} disabled={!s.undo} run={() => c().undo().run()} />
        <B label="Redo" Icon={Redo2} disabled={!s.redo} run={() => c().redo().run()} />
      </div>
      {linking !== null && (
        <div className="flex items-center gap-1.5 border-t border-[var(--mk-rule)] px-2 py-1.5">
          <Link2 className="h-3.5 w-3.5 shrink-0 text-[var(--mk-ink-2)]" />
          <input
            autoFocus
            value={linking}
            onChange={(e) => setLinking(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              } else if (e.key === "Escape") {
                e.preventDefault();
                setLinking(null);
                editor.commands.focus();
              }
            }}
            placeholder="Paste a link, Enter to apply (empty removes it)"
            aria-label="Link address"
            className="min-w-0 flex-1 bg-transparent text-[13px] outline-none"
          />
          <button type="button" onClick={applyLink} className="rounded-[3px] px-2 py-0.5 text-[12px] font-semibold text-[var(--mk-indigo)] hover:bg-[var(--mk-indigo-soft)]">
            Apply
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- editor ----------

export default function RichTextEditor({
  value,
  onChange,
  placeholder = "Write here…",
  minHeight = 120,
  className = "",
  bare = false,
  autoFocus = false,
  label = "Text",
}: {
  /** Markdown. */
  value: string;
  onChange: (md: string) => void;
  placeholder?: string;
  minHeight?: number | string;
  className?: string;
  /** No border (the box around it provides one). */
  bare?: boolean;
  autoFocus?: boolean;
  label?: string;
}) {
  // What this editor last emitted, so a new value from outside (the AI fills
  // the doc, a draft loads) replaces the content, but our own echo doesn't.
  const emitted = useRef(value);
  const [mention, setMention] = useState<MentionUi>(null);
  const mentionState = useRef<MentionUi>(null);
  const bridge = useRef((ui: MentionUi) => {
    mentionState.current = ui;
    setMention(ui);
  });
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    immediatelyRender: false,
    autofocus: autoFocus ? "end" : false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        underline: false, // markdown has no underline
        link: { openOnClick: false, autolink: true, linkOnPaste: true, defaultProtocol: "https" },
      }),
      Placeholder.configure({ placeholder }),
      RefHighlight,
      MentionSuggest(bridge, mentionState),
    ],
    content: mdToEditorHtml(value),
    editorProps: {
      attributes: { class: "rte-body blk-text", "aria-label": label, "aria-multiline": "true", role: "textbox", spellcheck: "true" },
      handlePaste: (view, event) => {
        const dt = event.clipboardData;
        if (!dt || dt.getData("text/html")) return false; // Docs, Word, web pages: keep their structure
        const text = dt.getData("text/plain");
        if (!text || !looksLikeMd(text)) return false;
        event.preventDefault();
        editorRef.current?.chain().focus().insertContent(mdToEditorHtml(text)).run();
        return true;
      },
    },
    onUpdate: ({ editor: e }) => {
      const md = editorJsonToMd(e.getJSON());
      if (md === emitted.current) return;
      emitted.current = md;
      onChangeRef.current(md);
    },
  });
  const editorRef = useRef<Editor | null>(null);
  editorRef.current = editor;

  useEffect(() => {
    if (!editor || value === emitted.current) return;
    emitted.current = value;
    editor.commands.setContent(mdToEditorHtml(value), { emitUpdate: false });
  }, [value, editor]);

  return (
    <div
      className={`rte relative min-w-0 rounded-[4px] bg-white ${bare ? "" : "border border-[var(--mk-ink)] focus-within:shadow-[2px_2px_0_var(--mk-indigo)]"} ${className}`}
      style={{ ["--rte-min" as string]: typeof minHeight === "number" ? `${minHeight}px` : minHeight }}
    >
      <style>{BLOCK_CSS}</style>
      {editor && <Toolbar editor={editor} />}
      <EditorContent editor={editor} />
      {!editor && <div className="px-3 py-2.5 text-[14.5px] text-[#8a8ea0]" style={{ minHeight }}>{placeholder}</div>}
      {mention &&
        mention.rect &&
        typeof document !== "undefined" &&
        createPortal(
          <ul
            role="listbox"
            aria-label="People to mention"
            className="fixed z-[80] max-h-64 w-64 overflow-y-auto rounded-[4px] border border-[var(--mk-ink)] bg-white py-1 shadow-[3px_3px_0_var(--mk-ink)]"
            style={{ left: Math.min(mention.rect.left, window.innerWidth - 264), top: mention.rect.bottom + 6 }}
          >
            {mention.items.map((m, i) => (
              <li
                key={m.username}
                role="option"
                aria-selected={i === mention.active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  mention.pick(m);
                }}
                onMouseEnter={() => bridge.current({ ...mention, active: i })}
                className={`flex cursor-pointer items-center gap-2 px-3 py-1.5 text-[14px] tracking-tight ${
                  i === mention.active ? "bg-[var(--mk-indigo-soft)] text-[var(--mk-indigo-deep)]" : "text-[var(--mk-ink)]"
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
                {m.name && m.name !== m.username && <span className="truncate text-[var(--mk-ink-2)]">{m.name}</span>}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </div>
  );
}
