// The thinking behind Collabrr: one short page per idea.
import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/marketing/v2/Nav";
import { Footer } from "@/components/marketing/v2/LandingV2";
import { THINKING } from "@/components/marketing/v2/thinking";

export const metadata: Metadata = {
  title: "Thinking · Collabrr",
  description: "The ideas behind Collabrr: thinking in overlap, ideas up and commitment down, humans at both ends, thinking at the point of action, and the async meeting.",
  alternates: { canonical: "https://collabrr.io/thinking" },
};

export default function Page() {
  return (
    <div className="min-h-screen bg-[var(--mk-paper)] text-[var(--mk-ink)]">
      <Nav />
      <main className="mx-auto w-full max-w-[880px] px-4 pb-24 pt-16 sm:px-6 sm:pt-24">
        <h1 className="mk-display text-[2.6rem] sm:text-[3.6rem]">The thinking behind Collabrr.</h1>
        <p className="mt-5 max-w-[620px] text-[18px] leading-[1.55] text-[var(--mk-ink-2)]">
          How teams reason together, why meetings and brainstorms stop at the surface, and where AI belongs in the conversation.
        </p>
        <ul className="mt-14 divide-y divide-[var(--mk-rule)] border-y border-[var(--mk-rule)]">
          {THINKING.map((t) => (
            <li key={t.slug}>
              <Link href={`/thinking/${t.slug}`} className="group block py-7">
                <span className="block text-[22px] font-semibold tracking-[-0.025em] group-hover:text-[var(--mk-indigo)]">{t.title}</span>
                <span className="mt-2 block text-[16px] leading-[1.55] text-[var(--mk-ink-2)]">{t.dek}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </div>
  );
}
