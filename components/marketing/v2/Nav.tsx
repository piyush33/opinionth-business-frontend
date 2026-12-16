"use client";

// Top bar for the clean marketing site: logo, a Product menu (features and
// the thinking behind them), essays, and sign-in. Quiet until you scroll.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown, Menu, X } from "lucide-react";
import { MEDIUM, THINKING } from "./thinking";

// Where the new landing lives. While it's in preview this is the preview
// route; at launch it becomes "/".
export const HOME = "/landing-preview";
export const DEMO = "mailto:sales@collabrr.io?subject=Collabrr%20demo";

export const FEATURES = [
  { id: "conversations", title: "Linked conversations", line: "Documentation written as you talk, card by card." },
  { id: "point-of-action", title: "AI at the point of action", line: "Suggestions and answers on the card you're reading." },
  { id: "jelly-mind", title: "Jelly mind", line: "Views that overlap deeply and shape each other." },
  { id: "direction", title: "Converge and trace", line: "A decision owned at the top, aimed by everyone." },
];

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Image src="/brand/collabrr-logo.png" alt="" width={Math.round(size * 1.39)} height={size} priority />
      <span className="text-[1.12rem] font-semibold tracking-[-0.03em] text-[#191919]">Collabrr</span>
    </span>
  );
}

function ProductMenu({ onPick }: { onPick: () => void }) {
  return (
    <div className="grid gap-8 p-6 sm:grid-cols-2">
      <div>
        <p className="text-[12px] font-medium text-[#8a8a8a]">Features</p>
        <ul className="mt-3 grid gap-1">
          {FEATURES.map((f) => (
            <li key={f.id}>
              <Link href={`${HOME}#${f.id}`} onClick={onPick} className="block rounded-[8px] px-2 py-2 hover:bg-[#f6f5f4]">
                <span className="block text-[14px] font-medium text-[#191919]">{f.title}</span>
                <span className="block text-[13px] text-[#6b6b6b]">{f.line}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="text-[12px] font-medium text-[#8a8a8a]">Thinking</p>
        <ul className="mt-3 grid gap-1">
          {THINKING.map((t) => (
            <li key={t.slug}>
              <Link href={`/thinking/${t.slug}`} onClick={onPick} className="block rounded-[8px] px-2 py-2 hover:bg-[#f6f5f4]">
                <span className="block text-[14px] font-medium text-[#191919]">{t.title}</span>
                <span className="block text-[13px] text-[#6b6b6b]">{t.line}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/thinking" onClick={onPick} className="mt-2 inline-block px-2 text-[13px] font-medium text-[var(--mk-indigo)] hover:underline">
          All thinking →
        </Link>
      </div>
    </div>
  );
}

export default function Nav() {
  const [signedIn, setSignedIn] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [mobile, setMobile] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setSignedIn(!!localStorage.getItem("token"));
    } catch {
      /* storage blocked */
    }
    const onScroll = () => setScrolled(window.scrollY > 4);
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

  const app = signedIn ? { href: "/explore", label: "Open Collabrr" } : { href: "/login", label: "Log in" };
  const link = "rounded-[8px] px-3 py-1.5 text-[14.5px] font-medium text-[#37352f] hover:bg-[#f6f5f4]";

  return (
    <header className={`sticky top-0 z-40 bg-white/90 backdrop-blur transition-shadow ${scrolled ? "shadow-[0_1px_0_rgba(0,0,0,0.08)]" : ""}`}>
      <nav className="mx-auto flex h-16 max-w-[1200px] items-center gap-4 px-4 sm:px-6" aria-label="Main">
        <Link href={HOME} aria-label="Collabrr home" className="mr-2 shrink-0">
          <Logo />
        </Link>
        <div ref={box} className="relative hidden items-center gap-1 md:flex">
          <button type="button" className={`${link} inline-flex items-center gap-1`} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            Product <ChevronDown className={`h-3.5 w-3.5 transition-transform ${menu ? "rotate-180" : ""}`} />
          </button>
          <Link href="/thinking" className={link}>
            Thinking
          </Link>
          <a href={MEDIUM} target="_blank" rel="noopener noreferrer" className={link}>
            Essays
          </a>
          {menu && (
            <div className="absolute left-0 top-[calc(100%+8px)] w-[640px] rounded-[12px] border border-[#ececec] bg-white shadow-[0_12px_40px_rgba(0,0,0,0.12)]">
              <ProductMenu onPick={() => setMenu(false)} />
            </div>
          )}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <a href={DEMO} className={`${link} hidden lg:inline-flex`}>
            Book a demo
          </a>
          <Link href={app.href} className={`${link} hidden sm:inline-flex`}>
            {app.label}
          </Link>
          <Link href="/login" className="rounded-[8px] bg-[#191919] px-3.5 py-1.5 text-[14.5px] font-medium text-white hover:bg-black">
            Get Collabrr free
          </Link>
          <button
            type="button"
            className="ml-1 grid h-9 w-9 place-items-center rounded-[8px] hover:bg-[#f6f5f4] md:hidden"
            aria-label={mobile ? "Close menu" : "Open menu"}
            aria-expanded={mobile}
            onClick={() => setMobile((o) => !o)}
          >
            {mobile ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>
      {mobile && (
        <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-[#ececec] bg-white md:hidden">
          <ProductMenu onPick={() => setMobile(false)} />
          <div className="flex flex-col gap-1 border-t border-[#ececec] p-4">
            <a href={MEDIUM} target="_blank" rel="noopener noreferrer" className={link}>
              Essays
            </a>
            <a href={DEMO} className={link}>
              Book a demo
            </a>
            <Link href={app.href} className={link}>
              {app.label}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
