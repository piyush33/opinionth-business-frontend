"use client";

// Top bar for the clean marketing site, in Collabrr's own look: paper and
// ink, a hard-shadow button, and a Product menu (features and the thinking
// behind them). Gains an ink rule once you scroll.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown, Menu, X } from "lucide-react";
import { THINKING } from "./thinking";

// Where the landing lives.
export const HOME = "/";
export const DEMO = "/demo";

export const FEATURES = [
  { id: "conversations", title: "Linked conversations", line: "Documentation crafted in place, card by card." },
  { id: "point-of-action", title: "AI at the point of action", line: "Suggestions and answers on the card you're reading." },
  { id: "jelly-mind", title: "Jelly mind", line: "Views that overlap deeply and shape each other." },
  { id: "direction", title: "Converge and trace", line: "A decision owned at the top, aimed by everyone." },
];

/** Whether this browser has a Collabrr session (the app keeps its token in localStorage). */
export function useSignedIn() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    try {
      setSignedIn(!!localStorage.getItem("token"));
    } catch {
      /* storage blocked */
    }
  }, []);
  return signedIn;
}

/** "Open Collabrr" for someone signed in, "Log in" otherwise. */
export function AppLink({ className }: { className?: string }) {
  const signedIn = useSignedIn();
  return (
    <Link href={signedIn ? "/explore" : "/login"} className={className}>
      {signedIn ? "Open Collabrr" : "Log in"}
    </Link>
  );
}

export function Logo({ size = 26, light = false }: { size?: number; light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Image src="/brand/collabrr-logo.png" alt="" width={Math.round(size * 1.39)} height={size} priority />
      <span className={`text-[1.22rem] font-bold tracking-[-0.04em] ${light ? "text-white" : "text-[var(--mk-ink)]"}`}>Collabrr</span>
    </span>
  );
}

function ProductMenu({ onPick }: { onPick: () => void }) {
  const item = "block rounded-[4px] px-2 py-2 hover:bg-[var(--mk-indigo-soft)]";
  return (
    <div className="grid gap-6 p-5 sm:grid-cols-2">
      <div>
        <p className="mk-pixel text-[10.5px] text-[var(--mk-indigo)]">Features</p>
        <ul className="mt-2 grid gap-0.5">
          {FEATURES.map((f) => (
            <li key={f.id}>
              <Link href={`${HOME}#${f.id}`} onClick={onPick} className={item}>
                <span className="block text-[14px] font-semibold tracking-tight text-[var(--mk-ink)]">{f.title}</span>
                <span className="block text-[13px] text-[var(--mk-ink-2)]">{f.line}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mk-pixel text-[10.5px] text-[var(--mk-cyan)]">Thinking</p>
        <ul className="mt-2 grid gap-0.5">
          {THINKING.map((t) => (
            <li key={t.slug}>
              <Link href={`/thinking/${t.slug}`} onClick={onPick} className={item}>
                <span className="block text-[14px] font-semibold tracking-tight text-[var(--mk-ink)]">{t.title}</span>
                <span className="block text-[13px] text-[var(--mk-ink-2)]">{t.line}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function Nav({ dark = false }: { dark?: boolean }) {
  const signedIn = useSignedIn();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [mobile, setMobile] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setMenu(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [menu]);

  // The mobile sheet is always paper, so its links stay ink.
  const mlink = "px-3 py-2 text-[14px] font-medium tracking-tight text-[var(--mk-ink-2)] hover:text-[var(--mk-ink)]";
  const app = signedIn ? { href: "/explore", label: "Open Collabrr" } : { href: "/login", label: "Log in" };
  const link = `px-3 py-2 text-[14px] font-medium tracking-tight ${dark ? "text-white/70 hover:text-white" : "text-[var(--mk-ink-2)] hover:text-[var(--mk-ink)]"}`;

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-colors ${
        dark
          ? scrolled
            ? "border-white/15 bg-[var(--mk-ink)]/95 backdrop-blur"
            : "border-transparent bg-[var(--mk-ink)]"
          : scrolled
            ? "border-[var(--mk-ink)] bg-[var(--mk-paper)]/95 backdrop-blur"
            : "border-transparent bg-[var(--mk-paper)]"
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6" aria-label="Main">
        <Link href={HOME} aria-label="Collabrr home" className="mr-2 shrink-0">
          <Logo light={dark} />
        </Link>
        <div ref={box} className="relative hidden items-center md:flex">
          <button type="button" className={`${link} inline-flex items-center gap-1`} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            Product <ChevronDown className={`h-3.5 w-3.5 transition-transform ${menu ? "rotate-180" : ""}`} />
          </button>
          <Link href={`${HOME}#use-cases`} className={link}>
            Use cases
          </Link>
          <Link href="/thinking" className={link}>
            Thinking
          </Link>
          {menu && (
            <div className="mk-hard absolute left-0 top-[calc(100%+10px)] w-[620px] rounded-[6px] bg-white">
              <ProductMenu onPick={() => setMenu(false)} />
            </div>
          )}
        </div>
        <div className="ml-auto flex items-center gap-1">
          <a href={DEMO} className={`${link} hidden lg:inline-flex`}>
            Book a demo
          </a>
          <Link href={app.href} className={`hidden px-3 py-2 text-[14px] font-semibold tracking-tight underline-offset-4 hover:underline sm:inline-flex ${dark ? "text-white" : "text-[var(--mk-ink)]"}`}>
            {app.label}
          </Link>
          <Link href="/login" className={`ml-1 inline-flex items-center rounded-[4px] px-3.5 py-2 text-[14px] font-semibold tracking-tight ${dark ? "border border-white bg-white text-[var(--mk-ink)] shadow-[2px_2px_0_var(--mk-cyan)]" : "mk-btn bg-[var(--mk-ink)] text-white"}`}>
            Get Collabrr free
          </Link>
          <button
            type="button"
            className={`ml-2 grid h-9 w-9 place-items-center border md:hidden ${dark ? "border-white/60 text-white" : "border-[var(--mk-ink)]"}`}
            aria-label={mobile ? "Close menu" : "Open menu"}
            aria-expanded={mobile}
            onClick={() => setMobile((o) => !o)}
          >
            {mobile ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>
      {mobile && (
        <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-[var(--mk-ink)] bg-[var(--mk-paper)] md:hidden">
          <ProductMenu onPick={() => setMobile(false)} />
          <div className="flex flex-col border-t border-[var(--mk-rule)] p-4">
            <Link href={`${HOME}#use-cases`} onClick={() => setMobile(false)} className={mlink}>
              Use cases
            </Link>
            <a href={DEMO} className={mlink}>
              Book a demo
            </a>
            <Link href={app.href} className={mlink}>
              {app.label}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
