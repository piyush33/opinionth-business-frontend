// collabrr.io, the clean version: five folds, lots of white, one idea each.
// 1. The big message and a quiet product window.
// 2. AI at the point of action, live.
// 3. The jelly mind: why thinking in overlap beats a meeting or a brainstorm.
// 4. Ideas up, commitment down.
// 5. Before it's knowledge, it's thinking.
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Nav, { DEMO, Logo } from "./Nav";
import HeroWindow from "./HeroWindow";
import JellyMind from "./JellyMind";
import Forces from "./Forces";
import PointOfActionDemo from "../PointOfActionDemo";
import { MEDIUM, THINKING } from "./thinking";

const wrap = "mx-auto w-full max-w-[1200px] px-4 sm:px-6";
const eyebrow = "text-[14px] font-medium text-[var(--mk-indigo)]";
const h2 = "mt-3 text-[2.25rem] font-bold leading-[1.08] tracking-[-0.035em] text-[#191919] sm:text-[3rem]";
const lede = "mt-5 text-[17px] leading-[1.55] text-[#6b6b6b] sm:text-[19px]";

function Primary({ children, href = "/login" }: { children: React.ReactNode; href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--mk-indigo)] px-5 py-3 text-[16px] font-medium text-white transition-colors hover:bg-[var(--mk-indigo-deep)]">
      {children}
    </Link>
  );
}
function Secondary({ children, href }: { children: React.ReactNode; href: string }) {
  return (
    <a href={href} className="inline-flex items-center gap-1.5 rounded-[10px] px-5 py-3 text-[16px] font-medium text-[var(--mk-indigo)] transition-colors hover:bg-[var(--mk-indigo-soft)]">
      {children}
    </a>
  );
}

const DIRECTION = [
  { t: "Ideas rise on merit", d: "Every view is a card anyone can build on, so the strongest idea leads, not the loudest voice." },
  { t: "Converge, with dissent named", d: "People vote on the open point. AI drafts the convergence card; it never decides." },
  { t: "Every decision keeps its why", d: "Trace any call back through the cards that shaped it, from the first question to the final artifact." },
];

export default function LandingV2() {
  return (
    <div className="min-h-screen bg-white text-[#191919]">
      <Nav />
      <main>
        {/* 1. Hero */}
        <section id="conversations" className="scroll-mt-16 pb-16 pt-16 sm:pb-24 sm:pt-24">
          <div className={wrap}>
            <div className="mx-auto max-w-[920px] text-center">
              <h1 className="text-[2.7rem] font-bold leading-[1.04] tracking-[-0.045em] text-[#191919] sm:text-[4rem] lg:text-[4.5rem]">
                Where your team&apos;s core thinking shapes direction, together with AI.
              </h1>
              <p className="mx-auto mt-6 max-w-[640px] text-[18px] leading-[1.5] text-[#6b6b6b] sm:text-[21px]">
                Documentation, written as linked conversations on the go, on a social whiteboard.
              </p>
              <div className="mt-9 flex flex-wrap items-center justify-center gap-2">
                <Primary>Get Collabrr free</Primary>
                <Secondary href={DEMO}>Book a demo</Secondary>
              </div>
            </div>
            <div className="mx-auto mt-14 max-w-[1080px] sm:mt-20">
              <HeroWindow />
            </div>
          </div>
        </section>

        {/* 2. AI at the point of action */}
        <section id="point-of-action" className="scroll-mt-16 py-16 sm:py-24">
          <div className={wrap}>
            <div className="mx-auto max-w-[760px] text-center">
              <p className={eyebrow}>Collabrr AI</p>
              <h2 className={h2}>Thinking at the point of action.</h2>
              <p className={lede}>
                AI lives on the card you&apos;re reading, beside the point being argued. It suggests the next card, answers from the space or
                the web, and maps where people agree. People still make the call.
              </p>
            </div>
            <div className="mt-12 rounded-[20px] bg-[#0d0e18] p-4 text-white sm:p-8 lg:p-10">
              <PointOfActionDemo />
            </div>
          </div>
        </section>

        {/* 3. Jelly mind */}
        <section id="jelly-mind" className="scroll-mt-16 bg-[#f9f9f8] py-16 sm:py-24">
          <div className={wrap}>
            <div className="mx-auto max-w-[760px] text-center">
              <p className={eyebrow}>Thinking in overlap</p>
              <h2 className={h2}>A jelly mind for your team.</h2>
              <p className={lede}>
                Brainstorms keep ideas solid and side by side. In Collabrr, views stay soft over days, so they overlap, reshape each other,
                and form a core no one brought in alone.
              </p>
            </div>
            <div className="mt-12">
              <JellyMind />
            </div>
          </div>
        </section>

        {/* 4. Ideas up, commitment down */}
        <section id="direction" className="scroll-mt-16 py-16 sm:py-24">
          <div className={wrap}>
            <div className="mx-auto max-w-[760px] text-center">
              <p className={eyebrow}>Converge and trace</p>
              <h2 className={h2}>Ideas up. Commitment down.</h2>
              <p className={lede}>
                The decision is still owned at the top. What changes is the aim: every angle pulls, so the call lands on what holds up and
                is less likely to reverse.
              </p>
            </div>
            <div className="mt-12">
              <Forces />
            </div>
            <div className="mx-auto mt-14 grid max-w-[1000px] gap-8 sm:grid-cols-3">
              {DIRECTION.map((d) => (
                <div key={d.t}>
                  <h3 className="text-[17px] font-semibold tracking-[-0.02em]">{d.t}</h3>
                  <p className="mt-2 text-[15px] leading-[1.55] text-[#6b6b6b]">{d.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Close */}
        <section className="border-t border-[#efefed] py-20 sm:py-28">
          <div className={wrap}>
            <div className="mx-auto max-w-[760px] text-center">
              <h2 className="text-[2.5rem] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[3.6rem]">Before it&apos;s knowledge, it&apos;s thinking.</h2>
              <p className={lede}>Give your team&apos;s hardest questions a place to take shape.</p>
              <div className="mt-9 flex flex-wrap items-center justify-center gap-2">
                <Primary>Get Collabrr free</Primary>
                <Secondary href={DEMO}>Book a demo</Secondary>
              </div>
            </div>

            <div className="mx-auto mt-20 max-w-[1080px]">
              <div className="flex items-end justify-between gap-4">
                <h3 className="text-[20px] font-semibold tracking-[-0.02em]">The thinking behind Collabrr</h3>
                <Link href="/thinking" className="inline-flex items-center gap-1 text-[14.5px] font-medium text-[var(--mk-indigo)] hover:underline">
                  All thinking <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {THINKING.map((t) => (
                  <Link key={t.slug} href={`/thinking/${t.slug}`} className="group rounded-[12px] border border-[#ececec] p-4 transition-colors hover:bg-[#f9f9f8]">
                    <span className="block text-[15px] font-semibold tracking-[-0.02em] group-hover:text-[var(--mk-indigo)]">{t.title}</span>
                    <span className="mt-1.5 block text-[13.5px] leading-[1.45] text-[#6b6b6b]">{t.line}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-[#efefed] py-10">
      <div className={`${wrap} flex flex-wrap items-center justify-between gap-6`}>
        <Logo size={20} />
        <nav className="flex flex-wrap gap-5 text-[14px] text-[#6b6b6b]" aria-label="Footer">
          <Link href="/thinking" className="hover:text-[#191919]">
            Thinking
          </Link>
          <a href={MEDIUM} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-[#191919]">
            Essays <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          <a href={DEMO} className="hover:text-[#191919]">
            Book a demo
          </a>
          <Link href="/login" className="hover:text-[#191919]">
            Log in
          </Link>
        </nav>
        <p className="text-[13px] text-[#9b9a97]">© {new Date().getFullYear()} Collabrr</p>
      </div>
    </footer>
  );
}
