// Shared layout for the Terms of Service and Privacy Policy: a readable
// column, a contents list, and links between the two documents.
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/marketing/MarketingNav";
import { PixelLabel } from "@/components/app/ui";
import { LEGAL } from "@/lib/legal";

export type LegalSection = { id: string; title: string; body: ReactNode };

const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default function LegalPage({ kind, title, intro, sections }: { kind: "terms" | "privacy"; title: string; intro: ReactNode; sections: LegalSection[] }) {
  return (
    <div className="min-h-screen bg-[var(--mk-paper)] text-[var(--mk-ink)]">
      <header className="border-b border-[var(--mk-ink)] bg-white">
        <div className="mx-auto flex max-w-[1040px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" aria-label="Collabrr home">
            <Logo size={24} />
          </Link>
          <nav className="flex gap-4 text-[13.5px] font-medium tracking-tight" aria-label="Legal">
            <Link href="/terms" aria-current={kind === "terms" ? "page" : undefined} className={kind === "terms" ? "text-[var(--mk-indigo)]" : "hover:text-[var(--mk-indigo)]"}>
              Terms
            </Link>
            <Link href="/privacy-policy" aria-current={kind === "privacy" ? "page" : undefined} className={kind === "privacy" ? "text-[var(--mk-indigo)]" : "hover:text-[var(--mk-indigo)]"}>
              Privacy
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1040px] gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <nav className="sticky top-8 space-y-1 text-[13px] tracking-tight" aria-label="Contents">
            <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[var(--mk-ink-2)]">Contents</p>
            {sections.map((s, i) => (
              <a key={s.id} href={`#${s.id}`} className="block py-0.5 text-[var(--mk-ink-2)] hover:text-[var(--mk-indigo)]">
                {i + 1}. {s.title}
              </a>
            ))}
          </nav>
        </aside>

        <article className="min-w-0 max-w-[68ch]">
          <PixelLabel>{kind === "terms" ? "LEGAL" : "PRIVACY"}</PixelLabel>
          <h1 className="mt-3 text-[34px] font-bold leading-[1.1] tracking-[-0.04em] sm:text-[42px]">{title}</h1>
          <p className="mt-3 text-[13px] text-[var(--mk-ink-2)]">Last updated {fmt(LEGAL.updated)}</p>
          <div className="legal-body mt-6 space-y-4 text-[15.5px] leading-[1.65] tracking-[-0.005em] text-[var(--mk-ink)]">{intro}</div>
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-6 border-t border-[var(--mk-rule)] pt-6 mt-8">
              <h2 className="text-[20px] font-bold tracking-[-0.03em]">
                {i + 1}. {s.title}
              </h2>
              <div className="legal-body mt-3 space-y-3 text-[15.5px] leading-[1.65] tracking-[-0.005em]">{s.body}</div>
            </section>
          ))}
          <p className="mt-12 border-t border-[var(--mk-ink)] pt-4 text-[13px] text-[var(--mk-ink-2)]">
            {kind === "terms" ? (
              <>See also our <Link href="/privacy-policy" className="underline underline-offset-2 hover:text-[var(--mk-indigo)]">Privacy Policy</Link>.</>
            ) : (
              <>See also our <Link href="/terms" className="underline underline-offset-2 hover:text-[var(--mk-indigo)]">Terms of Service</Link>.</>
            )}
          </p>
        </article>
      </main>
    </div>
  );
}

/** Bulleted list with the page's spacing. */
export function Points({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-5 marker:text-[var(--mk-ink-2)]">{children}</ul>;
}
