// collabrr.io, the clean version: six folds, one idea each, in Collabrr's
// own look (paper and ink, pixel labels, hard offset shadows, indigo and
// cyan), with far fewer elements than before.
// 1. The big message and a quiet product window.
// 2. AI at the point of action, live.
// 3. The jelly mind: why thinking in overlap beats a meeting or a brainstorm.
// 4. Ideas up, commitment down.
// 5. Use cases: wherever a decision has a multi-day tail.
// 6. Before it's knowledge, it's thinking.
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Nav, { DEMO, Logo } from "./Nav";
import HeroWindow from "./HeroWindow";
import JellyMind from "./JellyMind";
import Forces from "./Forces";
import PointOfActionDemo from "../PointOfActionDemo";
import { DitherBand } from "../Bitmap";
import { MEDIUM, THINKING } from "./thinking";

const wrap = "mx-auto w-full max-w-6xl px-4 sm:px-6";
const h2 = "mk-display mt-4 text-[2.4rem] sm:text-[3.4rem]";
const lede = "mt-6 text-[17px] leading-[1.6] tracking-[-0.01em] text-[var(--mk-ink-2)] sm:text-[18px]";

export function Label({ children, tone = "ink" }: { children: React.ReactNode; tone?: "ink" | "light" }) {
  return (
    <p className={`mk-bit inline-flex items-center gap-2 ${tone === "light" ? "text-[#8fe3f3]" : "text-[var(--mk-indigo)]"}`}>
      <span aria-hidden className={`inline-block h-2 w-2 ${tone === "light" ? "bg-[#8fe3f3]" : "bg-[var(--mk-indigo)]"}`} />
      {children}
    </p>
  );
}

function Ctas({ dark = false }: { dark?: boolean }) {
  return (
    <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
      <Link href="/login" className="mk-btn inline-flex items-center gap-2 rounded-[4px] bg-[var(--mk-indigo)] px-6 py-3.5 text-[15px] font-semibold tracking-tight text-white">
        Get Collabrr free <ArrowRight className="h-4 w-4" />
      </Link>
      <a
        href={DEMO}
        className={
          dark
            ? "inline-flex items-center rounded-[4px] border border-white px-6 py-3.5 text-[15px] font-semibold tracking-tight text-white transition-colors hover:bg-white hover:text-[var(--mk-ink)]"
            : "mk-btn inline-flex items-center rounded-[4px] bg-white px-6 py-3.5 text-[15px] font-semibold tracking-tight text-[var(--mk-ink)]"
        }
      >
        Book a demo
      </a>
    </div>
  );
}

const USE_CASES = [
  { t: "Product discovery and development", d: "Customer problems, opportunities, ideas, requirements, trade-offs and decisions.", who: "PM, design, engineering, research, founders", tag: "Strongest fit" },
  { t: "Technical and architectural reasoning", d: "Architecture proposals, RFCs, design reviews, engineering trade-offs and incident analysis.", who: "Tech leads, architects, engineers, CTOs", tag: "Strongest fit" },
  { t: "Strategic planning and decision-making", d: "Priorities, market opportunities, resource allocation, business models and org changes.", who: "Founders, leadership, department heads", tag: "Strong fit" },
  { t: "Problem-solving and root-cause analysis", d: "Collecting evidence, testing explanations and agreeing on corrective actions.", who: "Operations, customer success, engineering" },
  { t: "Research and knowledge synthesis", d: "Research questions, hypotheses, experimental design, and synthesising findings.", who: "Research teams, R&D" },
  { t: "Creative and campaign development", d: "Developing concepts, challenging directions and refining a shared creative strategy.", who: "Marketing, brand, communications" },
  { t: "Consulting and client problem-solving", d: "Problem framing, hypotheses, evidence, recommendations and client decisions.", who: "Consultants, analysts, client teams" },
];

const DIRECTION = [
  { t: "Ideas rise on merit", d: "Every view is a card anyone can build on, so the strongest idea leads, not the loudest voice." },
  { t: "Converge, with dissent named", d: "People vote on the open point. AI drafts the convergence card; it never decides." },
  { t: "Every decision keeps its why", d: "Trace any call back through the cards that shaped it, from the first question to the final artifact." },
];

export default function LandingV2() {
  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--mk-paper)] text-[var(--mk-ink)]">
      <Nav />
      <main>
        {/* 1. Hero */}
        <section id="conversations" className="mk-grid scroll-mt-16 pb-16 pt-14 sm:pb-24 sm:pt-20">
          <div className={wrap}>
            <div className="mx-auto max-w-[940px] text-center">
              <h1 className="mk-display text-[2.8rem] sm:text-[4.2rem] lg:text-[4.8rem]">
                Where your team&apos;s core thinking shapes direction, together with AI.
                <span className="mk-cursor" aria-hidden />
              </h1>
              <p className="mx-auto mt-7 max-w-[660px] text-[18px] leading-[1.5] tracking-[-0.01em] text-[var(--mk-ink-2)] sm:text-[21px]">
                Documentation, crafted as a linked conversation in-place, on a social whiteboard.
              </p>
              <Ctas />
            </div>
            <div className="mx-auto mt-14 max-w-[1080px] sm:mt-20">
              <HeroWindow />
            </div>
          </div>
        </section>

        {/* 2. AI at the point of action */}
        <DitherBand color="var(--mk-ink)" flip className="bg-[var(--mk-paper)]" />
        <section id="point-of-action" className="mk-scan scroll-mt-16 bg-[var(--mk-ink)] py-20 text-white sm:py-28">
          <div className={wrap}>
            <div className="mx-auto max-w-[780px] text-center">
              <Label tone="light">Collabrr AI</Label>
              <h2 className="mk-display mt-4 text-[2.4rem] sm:text-[3.4rem]">Thinking at the point of action, with AI.</h2>
              <p className="mt-6 text-[17px] leading-[1.6] tracking-[-0.01em] text-white/70 sm:text-[18px]">
                AI lives on the card you&apos;re reading, beside the point being argued. It suggests the next card, answers from the space or
                the web, and maps where people agree. People still make the call.
              </p>
            </div>
            <div className="mt-14">
              <PointOfActionDemo />
            </div>
          </div>
        </section>
        <DitherBand color="var(--mk-ink)" className="bg-white" />

        {/* 3. Jelly mind */}
        <section id="jelly-mind" className="scroll-mt-16 border-b border-[var(--mk-ink)] bg-white py-20 sm:py-28">
          <div className={wrap}>
            <div className="mx-auto max-w-[780px] text-center">
              <Label>Thinking in overlap</Label>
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
        <section id="direction" className="scroll-mt-16 border-b border-[var(--mk-ink)] py-20 sm:py-28">
          <div className={wrap}>
            <div className="mx-auto max-w-[780px] text-center">
              <Label>Converge and trace</Label>
              <h2 className={h2}>Ideas up. Commitment down.</h2>
              <p className={lede}>
                The decision is still owned at the top. What changes is the aim: every angle pulls, so the call lands on what holds up and
                is less likely to reverse.
              </p>
            </div>
            <div className="mk-hard mx-auto mt-12 max-w-[900px] rounded-[6px] bg-white px-4 py-8 sm:px-8">
              <Forces />
            </div>
            <div className="mx-auto mt-14 grid max-w-[1000px] border-l border-t border-[var(--mk-ink)] sm:grid-cols-3">
              {DIRECTION.map((d) => (
                <div key={d.t} className="border-b border-r border-[var(--mk-ink)] bg-white p-6">
                  <h3 className="text-[17px] font-bold tracking-[-0.03em]">{d.t}</h3>
                  <p className="mt-2 text-[15px] leading-[1.55] tracking-tight text-[var(--mk-ink-2)]">{d.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Use cases */}
        <section id="use-cases" className="scroll-mt-16 bg-white py-20 sm:py-28">
          <div className={wrap}>
            <div className="mx-auto max-w-[780px] text-center">
              <Label>Use cases</Label>
              <h2 className={h2}>Wherever a decision has a multi-day tail.</h2>
              <p className={lede}>
                The discussions that matter recur, involve several people, run over days, have real consequences, and lose their continuity
                in today&apos;s tools.
              </p>
            </div>
            <div className="mx-auto mt-12 grid max-w-[1080px] border-l border-t border-[var(--mk-ink)] sm:grid-cols-2 lg:grid-cols-4">
              {USE_CASES.map((u, i) => (
                <div key={u.t} className="flex flex-col border-b border-r border-[var(--mk-ink)] bg-white p-6">
                  <div className="flex h-5 items-center justify-between gap-3">
                    <span className="mk-pixel text-[10px] tabular-nums text-[var(--mk-ink-2)]">{String(i + 1).padStart(2, "0")}</span>
                    {u.tag && (
                      <span className="mk-pixel border border-[var(--mk-green)] bg-[var(--mk-green-soft)] px-1.5 py-0.5 text-[9px] text-[var(--mk-green)]">{u.tag}</span>
                    )}
                  </div>
                  <h3 className="mt-3 text-[17px] font-bold leading-tight tracking-[-0.03em]">{u.t}</h3>
                  <p className="mt-2 flex-1 text-[14.5px] leading-[1.55] tracking-tight text-[var(--mk-ink-2)]">{u.d}</p>
                  <p className="mt-4 text-[12.5px] font-semibold tracking-tight">{u.who}</p>
                </div>
              ))}
              <a href={DEMO} className="group flex flex-col justify-between border-b border-r border-[var(--mk-ink)] bg-[var(--mk-indigo)] p-6 text-white">
                <span className="mk-pixel text-[10px] text-white/75">Not on the list?</span>
                <span className="mt-3 block text-[17px] font-bold leading-tight tracking-[-0.03em]">
                  If it takes days, involves several people and has real consequences, it belongs in Collabrr.
                </span>
                <span className="mt-5 inline-flex items-center gap-2 text-[14px] font-semibold tracking-tight">
                  Talk to us <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </span>
              </a>
            </div>
          </div>
        </section>

        {/* 6. Close */}
        <DitherBand color="var(--mk-ink)" flip className="bg-white" />
        <section className="mk-scan bg-[var(--mk-ink)] py-20 text-white sm:py-28">
          <div className={wrap}>
            <div className="mx-auto max-w-[780px] text-center">
              <h2 className="mk-display text-[2.6rem] sm:text-[3.8rem]">
                Before it&apos;s knowledge, it&apos;s thinking.
                <span className="mk-cursor" aria-hidden />
              </h2>
              <p className="mt-6 text-[17px] leading-[1.6] tracking-[-0.01em] text-white/70 sm:text-[18px]">
                Give your team&apos;s hardest questions a place to take shape.
              </p>
              <Ctas dark />
            </div>

            <div className="mx-auto mt-20 max-w-[1080px]">
              <div className="flex items-end justify-between gap-4">
                <Label tone="light">The thinking behind Collabrr</Label>
                <Link href="/thinking" className="inline-flex items-center gap-1 text-[14px] font-semibold tracking-tight text-[#8fe3f3] hover:underline">
                  All essays <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {THINKING.map((t) => (
                  <Link
                    key={t.slug}
                    href={`/thinking/${t.slug}`}
                    className="group rounded-[5px] border border-white/25 bg-white/[0.04] p-4 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-white hover:shadow-[3px_3px_0_var(--mk-cyan)]"
                  >
                    <span className="block text-[15px] font-bold tracking-[-0.03em] group-hover:text-[#8fe3f3]">{t.title}</span>
                    <span className="mt-1.5 block text-[13.5px] leading-[1.45] tracking-tight text-white/60">{t.line}</span>
                    <span className="mk-pixel mt-3 block text-[9.5px] text-white/45">{t.essay.minutes} min read</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
        <DitherBand color="var(--mk-ink)" className="bg-[var(--mk-paper)]" />
      </main>
      <Footer />
    </div>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-[var(--mk-ink)] bg-[var(--mk-paper)] py-10">
      <div className={`${wrap} flex flex-wrap items-center justify-between gap-6`}>
        <Logo size={22} />
        <nav className="flex flex-wrap gap-5 text-[14px] tracking-tight text-[var(--mk-ink-2)]" aria-label="Footer">
          <Link href="/thinking" className="hover:text-[var(--mk-ink)]">
            Thinking
          </Link>
          <a href={MEDIUM} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-[var(--mk-ink)]">
            Essays <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          <a href={DEMO} className="hover:text-[var(--mk-ink)]">
            Book a demo
          </a>
          <Link href="/login" className="hover:text-[var(--mk-ink)]">
            Log in
          </Link>
        </nav>
        <p className="mk-pixel text-[10.5px] text-[var(--mk-ink-2)]">© {new Date().getFullYear()} Collabrr</p>
      </div>
    </footer>
  );
}
