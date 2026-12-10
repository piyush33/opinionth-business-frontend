"use client";

// The app's top bar in the bitmap theme: one component for every page.
// Desktop: a fixed 64px bar. Phones: a fixed header (logo row, then search
// when the page has one) and a slide-in menu. Heights match the old bars, so
// page offsets stay the same.
import OpenSpacesDock from "@/components/spaces/OpenSpacesDock";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, ChevronDown, Home, Compass, Menu, MessageCircle, Plus, Search, User, X, LogOut } from "lucide-react";
import { LogoBitmap } from "@/components/marketing/Bitmap";
import { MessagesApi } from "@/utils/api";
import { MESSAGES_READ, currentOrgId } from "@/lib/session";

type Props = {
  active?: "home" | "explore" | "create" | "profile" | null;
  search?: { value: string; onChange: (v: string) => void; placeholder?: string };
  unreadCount?: number;
  onNotifications?: () => void;
  onInbox?: () => void;
  onSettings?: () => void;
  /** Extra phone-only content under the header (e.g. a category picker). */
  mobileExtra?: React.ReactNode;
  /**
   * Called when Create is clicked. A space page uses it to open Create inside
   * that space; return false to stay put. Without it, Create starts a new space.
   */
  onCreate?: () => boolean | void;
  /**
   * Search everything (the /search page): a field on pages without their own
   * search, an icon beside a page's own search, and Cmd/Ctrl+K. Off on /search.
   */
  globalSearch?: boolean;
};

const LINKS = [
  { key: "home", label: "Home", href: "/home", icon: Home },
  { key: "explore", label: "Explore", href: "/explore", icon: Compass },
  { key: "create", label: "Create", href: "/create", icon: Plus },
] as const;

const iconBtn =
  "relative grid h-9 w-9 place-items-center rounded-[4px] text-[var(--mk-ink)] transition-colors hover:bg-[var(--mk-indigo-soft)]";

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoBitmap className={compact ? "h-5 w-[28px]" : "h-6 w-[34px]"} />
      <span className={`font-bold tracking-[-0.04em] text-[var(--mk-ink)] ${compact ? "text-[1.08rem]" : "text-[1.2rem]"}`}>Collabrr</span>
    </span>
  );
}

/**
 * A page's own search (it filters what the page shows as you type), with a
 * way out to search everything: a row under the field while typing, and
 * Enter opens the search page with the same words.
 */
function SearchField({ search, className = "", everything = true }: { search: NonNullable<Props["search"]>; className?: string; everything?: boolean }) {
  const router = useRouter();
  const [focused, setFocused] = useState(false);
  const q = search.value.trim();
  const goEverywhere = () => router.push(`/search?q=${encodeURIComponent(q)}`);
  return (
    <div className={`relative ${className}`}>
      <label className="relative block">
        <span className="sr-only">Search</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mk-ink-2)]" />
        <input
          type="text"
          value={search.value}
          onChange={(e) => search.onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          // Let a click on the row below land before it disappears.
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && everything && q) {
              e.preventDefault();
              goEverywhere();
            }
          }}
          placeholder={search.placeholder ?? "Search whiteboards, people, topics…"}
          className="w-full rounded-[4px] border border-[var(--mk-ink)] bg-white py-2 pl-9 pr-3 text-[14px] tracking-tight text-[var(--mk-ink)] placeholder:text-[#8a8ea0] transition-shadow focus:outline-none focus:shadow-[3px_3px_0_var(--mk-indigo)]"
        />
      </label>
      {everything && focused && q && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={goEverywhere}
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 flex items-center gap-2 rounded-[4px] border border-[var(--mk-ink)] bg-white px-3 py-2.5 text-left text-[13.5px] tracking-tight shadow-[3px_3px_0_var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]"
        >
          <Search className="h-4 w-4 shrink-0 text-[var(--mk-indigo)]" />
          <span className="min-w-0 flex-1 truncate">
            Search everything for <span className="font-semibold">“{q}”</span>
          </span>
          <kbd className="shrink-0 rounded-[3px] border border-[var(--mk-rule)] px-1.5 text-[11px] text-[#8a8ea0]">Enter</kbd>
        </button>
      )}
    </div>
  );
}

/** A field that opens the search page with what was typed. */
function GlobalSearchField() {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : "/search");
      }}
      className="relative block"
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mk-ink-2)]" />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search everything…"
        aria-label="Search everything"
        className="w-full rounded-[4px] border border-[var(--mk-ink)] bg-white py-2 pl-9 pr-14 text-[14px] tracking-tight text-[var(--mk-ink)] placeholder:text-[#8a8ea0] transition-shadow focus:outline-none focus:shadow-[3px_3px_0_var(--mk-indigo)]"
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[3px] border border-[var(--mk-rule)] px-1.5 text-[10.5px] text-[#8a8ea0]">⌘K</kbd>
    </form>
  );
}

export default function AppNav({ active = null, search, unreadCount = 0, onNotifications, onInbox, onSettings, mobileExtra, onCreate, globalSearch = true }: Props) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  // Conversations with unread messages: on arrival, every 30s, and right
  // after you read one.
  const [unreadMessages, setUnreadMessages] = useState(0);
  useEffect(() => {
    if (!onInbox) return;
    const orgId = currentOrgId();
    if (!orgId) return;
    const refresh = () =>
      MessagesApi.unread(orgId)
        .then((r) => setUnreadMessages(Number(r.data.count) || 0))
        .catch(() => undefined);
    refresh();
    const id = setInterval(refresh, 30000);
    window.addEventListener(MESSAGES_READ, refresh);
    return () => {
      clearInterval(id);
      window.removeEventListener(MESSAGES_READ, refresh);
    };
  }, [!!onInbox]);

  // Cmd/Ctrl+K opens search from anywhere.
  useEffect(() => {
    if (!globalSearch) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        router.push("/search");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [globalSearch, router]);

  // Create joins the space the person is in (onCreate), or starts a new one:
  // drop any space left over from an earlier, abandoned create.
  const create = (e: React.MouseEvent) => {
    if (onCreate) {
      if (onCreate() === false) e.preventDefault();
      return;
    }
    try {
      localStorage.removeItem("selectedCard");
    } catch {
      /* storage blocked: Create still opens */
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setOpen(false);
    router.push("/login");
  };

  return (
    <>
      {/* Desktop */}
      <nav className="fixed left-0 right-0 top-0 z-40 hidden border-b border-[var(--mk-ink)] bg-[var(--mk-paper)]/95 backdrop-blur md:block" aria-label="Main">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4">
          <Link href="/explore" aria-label="Collabrr, Explore">
            <Wordmark />
          </Link>
          <div className="flex items-center gap-1">
            {LINKS.map((l) => (
              <Link
                key={l.key}
                href={l.href}
                onClick={l.key === "create" ? create : undefined}
                aria-current={active === l.key ? "page" : undefined}
                className={`rounded-[4px] px-3 py-1.5 text-[14px] font-semibold tracking-tight transition-colors ${
                  active === l.key ? "bg-[var(--mk-ink)] text-white" : "text-[var(--mk-ink-2)] hover:bg-[var(--mk-indigo-soft)] hover:text-[var(--mk-ink)]"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>
          <div className="mx-auto w-full max-w-md flex-1">
            {search ? <SearchField search={search} everything={globalSearch} /> : globalSearch && <GlobalSearchField />}
          </div>
          <div className="flex items-center gap-1">
            {onNotifications && (
              <button onClick={onNotifications} className={iconBtn} aria-label="Notifications">
                <Bell className="h-[18px] w-[18px]" />
                {unreadCount > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 bg-[var(--mk-amber)]" />}
              </button>
            )}
            {onInbox && (
              <button onClick={onInbox} className={iconBtn} aria-label={unreadMessages ? `Messages, ${unreadMessages} unread` : "Messages"}>
                <MessageCircle className="h-[18px] w-[18px]" />
                {unreadMessages > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 bg-[var(--mk-amber)]" />}
              </button>
            )}
            <Link href="/profile" className={`${iconBtn} ${active === "profile" ? "bg-[var(--mk-ink)] text-white hover:bg-[var(--mk-ink)]" : ""}`} aria-label="Your profile">
              <User className="h-[18px] w-[18px]" />
            </Link>
            {onSettings && (
              <button onClick={onSettings} className={iconBtn} aria-label="Settings">
                <ChevronDown className="h-[18px] w-[18px]" />
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Phones */}
      <header className="fixed left-0 right-0 top-0 z-40 border-b border-[var(--mk-ink)] bg-[var(--mk-paper)]/95 backdrop-blur md:hidden">
        <div className="space-y-3 px-4 py-3">
          <div className="flex items-center justify-between">
            <Link href="/explore" aria-label="Collabrr, Explore">
              <Wordmark compact />
            </Link>
            <div className="flex items-center gap-1">
              {/* Phones only get a search field on pages with their own search. */}
              {globalSearch && !search && (
                <Link href="/search" className={iconBtn} aria-label="Search everything">
                  <Search className="h-[18px] w-[18px]" />
                </Link>
              )}
              {onNotifications && (
                <button onClick={onNotifications} className={iconBtn} aria-label="Notifications">
                  <Bell className="h-[18px] w-[18px]" />
                  {unreadCount > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 bg-[var(--mk-amber)]" />}
                </button>
              )}
              <button onClick={() => setOpen(true)} className={`${iconBtn} border border-[var(--mk-ink)]`} aria-label="Open menu">
                <Menu className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>
          {search && <SearchField search={search} everything={globalSearch} />}
          {mobileExtra}
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-[var(--mk-ink)]/40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-0 flex h-full w-72 flex-col border-l border-[var(--mk-ink)] bg-[var(--mk-paper)]">
            <div className="flex items-center justify-between border-b border-[var(--mk-ink)] px-4 py-3">
              <Wordmark compact />
              <button onClick={() => setOpen(false)} className={`${iconBtn} border border-[var(--mk-ink)]`} aria-label="Close menu">
                <X className="h-[18px] w-[18px]" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {LINKS.map((l) => (
                <Link
                  key={l.key}
                  href={l.href}
                  onClick={(e) => {
                    if (l.key === "create") create(e);
                    setOpen(false);
                  }}
                  className={`flex items-center gap-3 border-b border-[var(--mk-rule)] px-5 py-3.5 text-[15px] font-semibold tracking-tight ${
                    active === l.key ? "bg-[var(--mk-ink)] text-white" : "text-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]"
                  }`}
                >
                  <l.icon className="h-4 w-4" />
                  {l.label}
                </Link>
              ))}
              <Link href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 border-b border-[var(--mk-rule)] px-5 py-3.5 text-[15px] font-semibold tracking-tight hover:bg-[var(--mk-indigo-soft)]">
                <User className="h-4 w-4" /> Profile
              </Link>
              {onInbox && (
                <button onClick={() => { setOpen(false); onInbox(); }} className="flex w-full items-center gap-3 border-b border-[var(--mk-rule)] px-5 py-3.5 text-left text-[15px] font-semibold tracking-tight hover:bg-[var(--mk-indigo-soft)]">
                  <MessageCircle className="h-4 w-4" /> Messages
                  {unreadMessages > 0 && <span className="ml-auto rounded-[3px] bg-[var(--mk-amber)] px-1.5 text-[11px] font-bold">{unreadMessages}</span>}
                </button>
              )}
              {onSettings && (
                <button onClick={() => { setOpen(false); onSettings(); }} className="flex w-full items-center gap-3 border-b border-[var(--mk-rule)] px-5 py-3.5 text-left text-[15px] font-semibold tracking-tight hover:bg-[var(--mk-indigo-soft)]">
                  <ChevronDown className="h-4 w-4" /> Settings
                </button>
              )}
            </div>
            <button onClick={logout} className="flex items-center gap-3 border-t border-[var(--mk-ink)] px-5 py-4 text-left text-[15px] font-semibold tracking-tight text-[var(--mk-amber)] hover:bg-[var(--mk-amber-soft)]">
              <LogOut className="h-4 w-4" /> Log out
            </button>
          </div>
        </div>
      )}
      {/* Your open spaces, bottom right on every app page. */}
      <OpenSpacesDock />
    </>
  );
}
