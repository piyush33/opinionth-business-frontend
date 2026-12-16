// The thinking behind Collabrr: every essay, in full, on the site.
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Nav from "@/components/marketing/v2/Nav";
import { Footer } from "@/components/marketing/v2/LandingV2";
import { THINKING, essayDate } from "@/components/marketing/v2/thinking";

export const metadata: Metadata = {
  title: "Thinking · Collabrr",
  description:
    "Essays on how teams think together: thinking in the overlap, ideas up and commitment down, the async meeting, thinking at the point of action, and humans at both ends.",
  alternates: { canonical: "https://collabrr.io/thinking" },
};

export default function Page() {
  return (
    <div className="min-h-screen bg-[var(--mk-ink)] text-white">
      <Nav dark />
      <main className="mx-auto w-full max-w-[960px] px-4 pb-24 pt-16 sm:px-6 sm:pt-24">
        <h1 className="mk-display text-[2.6rem] sm:text-[3.6rem]">The thinking behind Collabrr.</h1>
        <p className="mt-5 max-w-[620px] text-[18px] leading-[1.55] text-white/65">
          How teams reason together, why meetings and brainstorms stop at the surface, and where AI belongs in the conversation.
        </p>
        <ul className="mt-14 grid gap-6">
          {THINKING.map((t) => {
            const img = t.essay.blocks.find((b) => b.t === "img");
            return (
              <li key={t.slug}>
                <Link href={`/thinking/${t.slug}`} className="group grid overflow-hidden rounded-[6px] border border-white/20 bg-white/[0.03] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-white hover:shadow-[3px_3px_0_var(--mk-cyan)] sm:grid-cols-[280px_1fr]">
                  <div className="relative aspect-[16/9] border-b border-white/15 bg-[#14161f] sm:aspect-auto sm:border-b-0 sm:border-r">
                    {img && img.t === "img" && <Image src={img.src} alt="" fill className="object-cover" sizes="(min-width: 640px) 280px, 100vw" />}
                  </div>
                  <div className="p-6">
                    <span className="mk-pixel text-[10px] text-[#8fe3f3]">{t.title}</span>
                    <span className="mt-2 block text-[22px] font-bold leading-tight tracking-[-0.03em] group-hover:text-[#8fe3f3]">{t.essay.title}</span>
                    {t.essay.subtitle && <span className="mt-2 line-clamp-3 text-[15.5px] leading-[1.55] text-white/60">{t.essay.subtitle}</span>}
                    <span className="mk-pixel mt-4 block text-[10px] text-white/45">
                      {essayDate(t.essay.date)} · {t.essay.minutes} min read
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
      <Footer />
    </div>
  );
}
