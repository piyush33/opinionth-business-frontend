// One idea behind Collabrr, in a few short sections, with the full essay linked.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import Nav from "@/components/marketing/v2/Nav";
import { Footer } from "@/components/marketing/v2/LandingV2";
import { THINKING, thinkingBySlug } from "@/components/marketing/v2/thinking";

export function generateStaticParams() {
  return THINKING.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const t = thinkingBySlug((await params).slug);
  if (!t) return {};
  return { title: `${t.title} · Collabrr`, description: t.dek, alternates: { canonical: `https://collabrr.io/thinking/${t.slug}` } };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const t = thinkingBySlug((await params).slug);
  if (!t) notFound();
  const i = THINKING.indexOf(t);
  const next = THINKING[(i + 1) % THINKING.length];
  return (
    <div className="min-h-screen bg-white text-[#191919]">
      <Nav />
      <main className="mx-auto w-full max-w-[720px] px-4 pb-24 pt-12 sm:px-6 sm:pt-20">
        <Link href="/thinking" className="inline-flex items-center gap-1 text-[14px] text-[#6b6b6b] hover:text-[#191919]">
          <ArrowLeft className="h-4 w-4" /> Thinking
        </Link>
        <h1 className="mt-6 text-[2.6rem] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[3.4rem]">{t.title}</h1>
        <p className="mt-5 text-[19px] leading-[1.55] text-[#6b6b6b]">{t.dek}</p>
        <div className="mt-12 space-y-10">
          {t.sections.map((s) => (
            <section key={s.h}>
              <h2 className="text-[21px] font-semibold tracking-[-0.02em]">{s.h}</h2>
              {s.p.map((p, k) => (
                <p key={k} className="mt-3 text-[17px] leading-[1.7] text-[#37352f]">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
        {t.essay && (
          <a href={t.essay} target="_blank" rel="noopener noreferrer" className="mt-12 inline-flex items-center gap-1.5 rounded-[10px] border border-[#e9e9e7] px-4 py-2.5 text-[15px] font-medium hover:bg-[#f9f9f8]">
            Read the full essay <ArrowUpRight className="h-4 w-4" />
          </a>
        )}
        <Link href={`/thinking/${next.slug}`} className="group mt-16 block border-t border-[#efefed] pt-8">
          <span className="text-[13px] text-[#9b9a97]">Next</span>
          <span className="mt-1 flex items-center gap-2 text-[20px] font-semibold tracking-[-0.02em] group-hover:text-[var(--mk-indigo)]">
            {next.title} <ArrowRight className="h-5 w-5" />
          </span>
        </Link>
      </main>
      <Footer />
    </div>
  );
}
