"use client";

// Search everything the person can see, laid out like the rest of the app:
// the query lives in the top bar, matching spaces come first as tiles, then
// cards in the usual masonry grid (a card number match leads). Each card
// shows the excerpt that matched, with the words highlighted.
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { ArrowUpRight, Hash, Layers, MapPin } from "lucide-react";
import StandardNav from "@/components/app/StandardNav";
import Card from "@/components/card";
import MasonryGrid from "@/components/masonry-grid";
import { PixelLabel, tag } from "@/components/app/ui";
import { searchAll, SessionExpiredError, spaceLabel, type SearchCard, type SearchPerson, type SearchResult, type SearchSpace } from "@/lib/feed";

const RECENT_KEY = "recentSearches";
const readRecent = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 8) : [];
  } catch {
    return [];
  }
};
const remember = (q: string) => {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([q, ...readRecent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8)));
  } catch {
    /* storage blocked */
  }
};

const ago = (iso: string) => {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const d = Math.round((Date.now() - t) / 86400000);
  if (d < 1) return "today";
  if (d < 30) return `${d}d ago`;
  return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "Card #36 · 2 other matches · 1 person · 1 space": only what was found. */
function summary(r: SearchResult) {
  const parts = [
    r.card ? `Card #${r.card.id}` : "",
    r.total ? plural(r.total, r.card ? "other match" : "card", r.card ? "other matches" : "cards") : "",
    r.people?.length ? plural(r.people.length, "person", "people") : "",
    r.spaces.length ? plural(r.spaces.length, "space") : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Nothing found";
}

/** «match» → <mark>. */
const marked = (text: string) =>
  text.split(/(«[^»]*»)/g).map((part, i) =>
    part.startsWith("«") && part.endsWith("»") ? (
      <mark key={i} className="rounded-[2px] bg-[var(--mk-indigo-soft)] px-0.5 font-semibold text-[var(--mk-ink)]">
        {part.slice(1, -1)}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  );

/** A workspace member: picture, name, @username, and what matched. */
function PersonTile({ p, onOpen }: { p: SearchPerson; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex h-[132px] w-full gap-3 overflow-hidden rounded-[5px] border border-[var(--mk-ink)] bg-white p-4 text-left shadow-[2px_2px_0_var(--mk-ink)] transition-[transform,box-shadow] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo)] text-[16px] font-bold text-white">
        {p.image ? (
          <Image src={p.image} alt="" width={44} height={44} className="h-full w-full object-cover" />
        ) : (
          (p.name || p.username).charAt(0).toUpperCase()
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[15px] font-bold tracking-[-0.02em] group-hover:text-[var(--mk-indigo)]">{p.name || p.username}</span>
          <ArrowUpRight className="ml-auto h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
        </span>
        <span className="truncate text-[13px] font-semibold tracking-tight text-[var(--mk-indigo)]">@{p.username}</span>
        <span className="mt-1 line-clamp-2 text-[12.5px] leading-[17px] tracking-tight text-[var(--mk-ink-2)]">
          {p.snippet ? marked(p.snippet) : p.tagline ?? ""}
        </span>
        {p.location && (
          <span className="mt-auto flex items-center gap-1 truncate text-[11.5px] text-[#8a8ea0]">
            <MapPin className="h-3 w-3 shrink-0" /> {p.location}
          </span>
        )}
      </span>
    </button>
  );
}

/** Same size and look as Explore's space tiles. */
function SpaceTile({ s, onOpen }: { s: SearchSpace; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex h-[164px] w-full flex-col overflow-hidden rounded-[5px] border border-[var(--mk-ink)] bg-white p-4 text-left shadow-[2px_2px_0_var(--mk-ink)] transition-[transform,box-shadow] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
    >
      <span className={`${tag} flex items-center gap-1.5`}>
        <Layers className="h-3 w-3 text-[var(--mk-indigo)]" />
        Space · {s.cardCount} card{s.cardCount === 1 ? "" : "s"}
        <ArrowUpRight className="ml-auto h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
      </span>
      <span className="mt-2 line-clamp-2 h-[40px] shrink-0 text-[16px] font-bold leading-[20px] tracking-[-0.02em] group-hover:text-[var(--mk-indigo)]">{s.topic}</span>
      <span className="mt-1 line-clamp-2 h-[36px] shrink-0 text-[13px] leading-[18px] tracking-tight text-[var(--mk-ink-2)]">{s.tagline ?? ""}</span>
      <span className="mt-auto text-[12px] tracking-tight text-[#8a8ea0]">Active {ago(s.lastActivity)}</span>
    </button>
  );
}

function SearchPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(() => params.get("q") ?? "");
  const [res, setRes] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [recent, setRecent] = useState<string[]>([]);

  // Focus the top-bar field that's on screen (desktop or phone header).
  useEffect(() => {
    setRecent(readRecent());
    const fields = Array.from(document.querySelectorAll<HTMLInputElement>('input[placeholder="Search everything…"]'));
    fields.find((f) => f.offsetParent !== null)?.focus();
  }, []);

  // Search as the person types (debounced); the URL follows, so a search can be shared or reopened.
  const query = q.trim();
  useEffect(() => {
    router.replace(query ? `/search?q=${encodeURIComponent(query)}` : "/search", { scroll: false });
    if (!query) {
      setRes(null);
      setErr(null);
      setLoading(false);
      return;
    }
    const ctl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      searchAll(query, ctl.signal)
        .then((r) => {
          setRes(r);
          setErr(null);
        })
        .catch((e) => {
          if ((e as { name?: string })?.name === "AbortError") return;
          if (e instanceof SessionExpiredError) router.replace("/login");
          else setErr("Search isn't available right now. Try again in a moment.");
        })
        .finally(() => !ctl.signal.aborted && setLoading(false));
    }, 220);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [query, router]);

  const openCard = (c: Pick<SearchCard, "id" | "layerId">) => {
    if (query) remember(query);
    if (c.layerId != null) localStorage.setItem("lastVisitedCardLayerid", String(c.layerId));
    router.push(`/event/${c.id}`);
  };
  const openSpace = (layerId: number, cardId: number) => {
    if (query) remember(query);
    localStorage.setItem("lastVisitedCardLayerid", String(layerId));
    router.push(`/event/${cardId}`);
  };

  const openPerson = (username: string) => {
    let me: string | undefined;
    try {
      me = JSON.parse(localStorage.getItem("profileUser") || "null")?.username;
    } catch {
      /* unreadable */
    }
    if (username === me) router.push("/profile");
    else {
      localStorage.setItem("profileUsername", username);
      router.push("/profile/user");
    }
  };

  const nothing = res && !res.card && !res.cards.length && !res.spaces.length && !res.people?.length;

  const renderCard = (c: SearchCard, badge?: string) => (
    <Card
      key={c.id}
      user={c.username}
      title={c.title ?? "Untitled card"}
      description={c.description ?? ""}
      snippet={c.snippet}
      image={c.image}
      cardData={c}
      phaseId={c.phase ?? undefined}
      edited={!!c.editedAt}
      badge={badge}
      onClick={() => openCard(c)}
      onUserTagClick={openPerson}
      onCardTagClick={(id) => router.push(`/event/${id}`)}
      space={c.layerId != null ? spaceLabel(c.topic, c.title ?? undefined, () => openSpace(c.layerId!, c.id)) : undefined}
    />
  );

  return (
    <div className="min-h-screen bg-[var(--mk-paper)]">
      <StandardNav active={null} globalSearch={false} search={{ value: q, onChange: setQ, placeholder: "Search everything…" }} />
      <main className="pt-[7.25rem] md:pt-16">
        <div className="mk-grid border-b border-[var(--mk-ink)] px-4 pb-6 pt-7 md:px-10">
          <PixelLabel>Search</PixelLabel>
          <h1 className="mk-display mt-3 truncate text-[2rem] md:text-[2.6rem]">
            {query ? `“${query}”` : "Search everything"}
            <span className="mk-cursor" aria-hidden />
          </h1>
          <p className="mt-2 text-[13.5px] tracking-tight text-[var(--mk-ink-2)]" aria-live="polite">
            {!query
              ? "Titles, descriptions and docs, with close spellings. Use \"exact phrase\", -word to leave out, or #102 for a card."
              : loading && !res
                ? "Searching…"
                : res
                  ? summary(res)
                  : ""}
          </p>
        </div>

        <div className={`space-y-8 px-4 py-7 md:px-10 ${loading && res ? "opacity-60 transition-opacity" : ""}`}>
          {!query && (
            <div>
              {recent.length > 0 ? (
                <>
                  <p className={tag}>Recent searches</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {recent.map((r) => (
                      <button key={r} type="button" onClick={() => setQ(r)} className="rounded-[4px] border border-[var(--mk-ink)] bg-white px-2.5 py-1 text-[13px] tracking-tight shadow-[2px_2px_0_var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]">
                        {r}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-[14px] text-[var(--mk-ink-2)]">Start typing in the search bar above.</p>
              )}
            </div>
          )}

          {err && <p className="text-[13.5px] text-[var(--mk-amber)]">{err}</p>}

          {query && res?.card && (
            <section aria-label={`Card #${res.card.id}`}>
              <div className="mb-4 flex items-baseline gap-3 border-b border-[var(--mk-indigo)] pb-2">
                <h2 className="flex items-center gap-1 text-[15px] font-bold tracking-tight text-[var(--mk-indigo)]">
                  <Hash className="h-4 w-4" aria-hidden />
                  {res.card.id}
                </h2>
                <span className="text-[13px] text-[var(--mk-ink-2)]">The card with this number</span>
              </div>
              <MasonryGrid>{[renderCard(res.card, `Card #${res.card.id}`)]}</MasonryGrid>
            </section>
          )}

          {query && res && (res.people?.length ?? 0) > 0 && (
            <section aria-label="People">
              <div className="mb-3 flex items-baseline gap-3 border-b border-[var(--mk-ink)] pb-2">
                <h2 className="text-[15px] font-bold tracking-tight">People</h2>
                <span className="tabular-nums text-[13px] text-[var(--mk-ink-2)]">{res.people!.length}</span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {res.people!.map((p) => (
                  <PersonTile
                    key={p.username}
                    p={p}
                    onOpen={() => {
                      if (query) remember(query);
                      openPerson(p.username);
                    }}
                  />
                ))}
              </div>
            </section>
          )}

          {query && res && res.spaces.length > 0 && (
            <section aria-label="Spaces">
              <div className="mb-3 flex items-baseline gap-3 border-b border-[var(--mk-ink)] pb-2">
                <h2 className="text-[15px] font-bold tracking-tight">Spaces</h2>
                <span className="tabular-nums text-[13px] text-[var(--mk-ink-2)]">{res.spaces.length}</span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {res.spaces.map((s) => (
                  <SpaceTile key={s.layerId} s={s} onOpen={() => openSpace(s.layerId, s.openCardId)} />
                ))}
              </div>
            </section>
          )}

          {query && res && res.cards.length > 0 && (
            <section aria-label="Cards">
              <div className="mb-4 flex items-baseline gap-3 border-b border-[var(--mk-ink)] pb-2">
                <h2 className="text-[15px] font-bold tracking-tight">{res.card ? "Other matches" : "Cards"}</h2>
                <span className="tabular-nums text-[13px] text-[var(--mk-ink-2)]">{res.total}</span>
              </div>
              <MasonryGrid>{res.cards.map((c) => renderCard(c))}</MasonryGrid>
              {res.total > res.cards.length && (
                <p className="mt-6 text-[12.5px] text-[var(--mk-ink-2)]">Showing the best {res.cards.length} of {res.total}. Add a word to narrow it down.</p>
              )}
            </section>
          )}

          {nothing && (
            <div className="rounded-[5px] border border-dashed border-[#b6b8c2] bg-white px-5 py-8 text-center">
              <p className="text-[15px] font-semibold tracking-tight">Nothing matches “{query}”</p>
              <p className="mt-1 text-[13.5px] text-[var(--mk-ink-2)]">Try fewer words, a different spelling, or a card number like #102.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <SearchPage />
    </Suspense>
  );
}
