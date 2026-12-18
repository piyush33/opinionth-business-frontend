"use client";

import Link from "next/link";
import BlockView from "@/components/blocks/BlockView";
import { ExportMenu } from "@/components/artifacts/ArtifactActions";
import { LogoBitmap } from "@/components/marketing/Bitmap";
import { blocksOf, type Block } from "@/lib/blocks";

type Shared = {
  id: number;
  title?: string;
  description?: string;
  text?: string;
  image?: string;
  blocks?: Block[] | null;
  username?: string;
  createdAt?: string;
  organization?: string | null;
};

export default function SharedArtifact({ initial }: { token: string; initial: Shared | null }) {
  const a = initial;
  return (
    <div className="min-h-screen bg-[var(--mk-paper)] text-[var(--mk-ink)]">
      <header className="border-b border-[var(--mk-ink)] bg-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2" aria-label="Collabrr home">
            <LogoBitmap className="w-6" />
            <span className="text-[15px] font-bold tracking-[-0.03em]">Collabrr</span>
          </Link>
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-ink-2)]">Shared artifact · read only</span>
          <span className="flex-1" />
          {a && <ExportMenu doc={{ title: a.title, description: a.description, username: a.username, createdAt: a.createdAt, blocks: blocksOf(a) }} size="sm" />}
        </div>
      </header>

      {a ? (
        <main className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
          <article className="mk-hard rounded-[6px] bg-white px-5 py-8 sm:px-12 sm:py-12">
            <h1 className="mk-display text-[2rem] leading-[1.05] sm:text-[2.6rem]">{a.title || "Untitled artifact"}</h1>
            {a.description && <p className="mt-3 max-w-2xl text-[17px] leading-relaxed tracking-tight text-[var(--mk-ink-2)]">{a.description}</p>}
            <p className="mt-4 border-b border-[var(--mk-ink)] pb-5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-ink-2)]">
              {[a.username && `@${a.username}`, a.organization, a.createdAt && new Date(a.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div className="mt-6 text-[17px] leading-relaxed tracking-[-0.01em]">
              <BlockView blocks={blocksOf(a)} linkRefs={false} />
            </div>
          </article>
          <p className="mt-6 text-center text-[13px] text-[var(--mk-ink-2)]">
            Made in <Link href="/" className="font-semibold text-[var(--mk-indigo)] hover:underline">Collabrr</Link>, where teams think together.
          </p>
        </main>
      ) : (
        <main className="mx-auto grid max-w-xl place-items-center px-4 py-24 text-center">
          <div>
            <h1 className="mk-display text-[1.8rem]">This link isn&apos;t shared</h1>
            <p className="mt-2 text-[15px] text-[var(--mk-ink-2)]">The author may have turned sharing off, or the link is mistyped.</p>
            <Link href="/" className="mt-5 inline-block text-[14px] font-semibold text-[var(--mk-indigo)] hover:underline">Go to Collabrr</Link>
          </div>
        </main>
      )}
    </div>
  );
}
