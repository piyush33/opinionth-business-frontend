// Book a demo: the in-house form, saved to the backend with source "demo".
import type { Metadata } from "next";
import Nav from "@/components/marketing/v2/Nav";
import { Footer, Label } from "@/components/marketing/v2/LandingV2";
import DemoForm from "@/components/marketing/v2/DemoForm";

export const metadata: Metadata = {
  title: "Book a demo · Collabrr",
  description: "See Collabrr on a decision your team is working through: linked cards, AI at the point of action, and a decision that keeps its why.",
  alternates: { canonical: "https://collabrr.io/demo" },
};

const POINTS = [
  { t: "Bring a real decision", d: "If you like, we'll run the demo on something your team is deciding now." },
  { t: "See the whole loop", d: "Linked cards, AI on the card you're reading, and how a decision converges and keeps its why." },
  { t: "Ask anything", d: "Distributed teams, privacy, pricing, or how it sits next to the tools you already use." },
];

export default function Page() {
  return (
    <div className="min-h-screen bg-[var(--mk-paper)] text-[var(--mk-ink)]">
      <Nav />
      <main className="mk-grid">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 pb-24 pt-14 sm:px-6 sm:pt-20 gap-y-10 lg:grid-cols-[1fr_440px] lg:items-start">
          <div>
            <Label>Book a demo</Label>
            <h1 className="mk-display mt-4 text-[2.6rem] sm:text-[3.6rem]">
              See it on a decision you&apos;re making.
              <span className="mk-cursor" aria-hidden />
            </h1>
            <p className="mt-6 max-w-[520px] text-[18px] leading-[1.6] tracking-[-0.01em] text-[var(--mk-ink-2)]">
              Leave your name and work email. We&apos;ll email you to find a time.
            </p>
          </div>
          {/* The form comes straight after the headline on phones, and sits in
              the right column on wide screens. */}
          <div className="relative lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <DemoForm />
          </div>
          <div className="lg:col-start-1">
            <ul className="grid max-w-[520px] gap-5">
              {POINTS.map((p, i) => (
                <li key={p.t} className="flex gap-4">
                  <span className="grid h-7 w-7 shrink-0 place-items-center border-2 border-[var(--mk-ink)] bg-white text-[12px] font-bold">{i + 1}</span>
                  <span>
                    <span className="block text-[16px] font-bold tracking-[-0.02em]">{p.t}</span>
                    <span className="mt-0.5 block text-[15px] leading-[1.5] text-[var(--mk-ink-2)]">{p.d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
