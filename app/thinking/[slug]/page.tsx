// One idea behind Collabrr: the full essay, text and figures, as first
// published on Medium.
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import Nav from "@/components/marketing/v2/Nav";
import { Footer } from "@/components/marketing/v2/LandingV2";
import { THINKING, essayDate, thinkingBySlug, type EssayBlock } from "@/components/marketing/v2/thinking";

export function generateStaticParams() {
  return THINKING.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const t = thinkingBySlug((await params).slug);
  if (!t) return {};
  const firstImg = t.essay.blocks.find((b) => b.t === "img");
  return {
    title: `${t.essay.title} · Collabrr`,
    description: t.essay.subtitle ?? t.line,
    alternates: { canonical: `https://collabrr.io/thinking/${t.slug}` },
    openGraph: { title: t.essay.title, description: t.essay.subtitle ?? t.line, type: "article", images: firstImg && firstImg.t === "img" ? [firstImg.src] : undefined },
  };
}

// The essay HTML is our own, converted at authoring time and limited to
// strong, em, code, br and links.
const prose = "[&_a]:text-[#8fe3f3] [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded-[3px] [&_code]:bg-white/10 [&_code]:px-1 [&_strong]:font-semibold [&_strong]:text-white";

function Block({ b }: { b: EssayBlock }) {
  switch (b.t) {
    case "h2":
      return <h2 className={`mt-14 text-[26px] font-bold leading-tight tracking-[-0.03em] text-white ${prose}`} dangerouslySetInnerHTML={{ __html: b.html }} />;
    case "h3":
      return <h3 className={`mt-10 text-[20px] font-semibold tracking-[-0.02em] text-white ${prose}`} dangerouslySetInnerHTML={{ __html: b.html }} />;
    case "p":
      return <p className={`mt-5 text-[18px] leading-[1.72] text-white/80 ${prose}`} dangerouslySetInnerHTML={{ __html: b.html }} />;
    case "quote":
      return <blockquote className={`mt-7 border-l-[3px] border-[#8fe3f3] pl-5 text-[19px] italic leading-[1.6] text-white ${prose}`} dangerouslySetInnerHTML={{ __html: b.html }} />;
    case "ul":
    case "ol": {
      const L = b.t === "ul" ? "ul" : "ol";
      return (
        <L className={`mt-5 space-y-2.5 pl-6 text-[18px] leading-[1.65] text-white/80 marker:text-white/40 ${b.t === "ul" ? "list-disc" : "list-decimal"} ${prose}`}>
          {b.items.map((it, i) => (
            <li key={i} dangerouslySetInnerHTML={{ __html: it }} />
          ))}
        </L>
      );
    }
    case "pre":
      return <pre className="mt-6 overflow-x-auto rounded-[4px] border border-white/15 bg-white/[0.04] p-4 text-[13.5px] text-white/85 leading-[1.55]">{b.text}</pre>;
    case "hr":
      return <hr className="my-12 border-white/15" />;
    case "img":
      return (
        <figure className="my-10 sm:-mx-10">
          <div className="overflow-hidden rounded-[5px]">
            <Image src={b.src} alt={b.alt} width={b.w} height={b.h} className="h-auto w-full" sizes="(min-width: 860px) 800px, 100vw" />
          </div>
          {b.caption && (
            <figcaption className={`mx-auto mt-3 max-w-[640px] text-center text-[14px] leading-[1.5] text-white/55 ${prose}`} dangerouslySetInnerHTML={{ __html: b.caption }} />
          )}
        </figure>
      );
  }
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const t = thinkingBySlug((await params).slug);
  if (!t) notFound();
  const { essay } = t;
  const i = THINKING.indexOf(t);
  const next = THINKING[(i + 1) % THINKING.length];
  return (
    // #181a24 is the background most essay figures were drawn on, so they
    // sit in the page instead of on it.
    <div className="min-h-screen bg-[#181a24] text-white">
      <Nav dark />
      <main className="mx-auto w-full max-w-[720px] px-4 pb-24 pt-12 sm:px-6 sm:pt-20">
        <Link href="/thinking" className="inline-flex items-center gap-1 text-[14px] text-white/60 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Thinking
        </Link>
        <article>
          <header className="mt-6">
            <h1 className="mk-display text-[2.4rem] sm:text-[3.2rem]">{essay.title}</h1>
            {essay.subtitle && <p className="mt-5 text-[20px] leading-[1.5] text-white/65">{essay.subtitle}</p>}
            <p className="mk-pixel mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-[#8fe3f3]">
              <span>Piyush Yadav</span>
              <span aria-hidden>·</span>
              <span>{essayDate(essay.date)}</span>
              <span aria-hidden>·</span>
              <span>{essay.minutes} min read</span>
            </p>
          </header>
          <div className="mt-10 border-t border-white/20 pt-4">
            {essay.blocks.map((b, k) => (
              <Block key={k} b={b} />
            ))}
          </div>
        </article>
        <a href={essay.url} target="_blank" rel="noopener noreferrer" className="mt-14 inline-flex items-center gap-1.5 text-[14px] text-white/55 hover:text-white">
          Also published on Medium <ArrowUpRight className="h-4 w-4" />
        </a>
        <Link href={`/thinking/${next.slug}`} className="group mt-10 block border-t border-white/15 pt-8">
          <span className="text-[13px] text-white/55">Next</span>
          <span className="mt-1 flex items-center gap-2 text-[20px] font-semibold tracking-[-0.02em] group-hover:text-[#8fe3f3]">
            {next.essay.title} <ArrowRight className="h-5 w-5" />
          </span>
        </Link>
      </main>
      <Footer />
    </div>
  );
}
