"use client";

// Search everything the person can see: a card number jumps to that card,
// words find cards by title, description and body (hybrid docs included),
// typos are forgiven, and spaces are matched by what they're about.
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, Hash, Layers, Search, X } from "lucide-react";
import AppNav from "@/components/app/AppNav";
import { PixelLabel, tag } from "@/components/app/ui";
import { getPhaseById } from "@/lib/phases";
import { searchAll, SessionExpiredError, type SearchCard, type SearchResult, type SearchSpace } from "@/lib/feed";

const RECENT_KEY = "recentSearches";
const readRecent = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
};
const remember = (q: string) => {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([q, ...readRecent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6)));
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

/** «match» → <mark>, everything else as plain text. */
function Snippet({ text }: { text: string }) {
  const parts = text.split(/(«[^»]*»)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("«") && p.endsWith("»") ? (
          <mark key={i} className="rounded-[2px] bg-[var(--mk-indigo-soft)] px-0.5 font-semibold text-[var(--mk-ink)]">
            {p.slice(1, -1)}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

const WHERE: Record<SearchCard["matched"][number], string> = {
  number: "card number",
  title: "title",
  description: "description",
  body: "doc",
  space: "space",
  author: "author",
};

function CardRow({ c, onOpen, onSpace }: { c: SearchCard; onOpen: () => void; onSpace?: () => void }) {
  const phase = getPhaseById(c.phase)?.name;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="group block w-full rounded-[5px] border border-[var(--mk-ink)] bg-white px-4 py-3.5 text-left shadow-[2px_2px_0_var(--mk-ink)] transition-[transform,box-shadow] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-bold leading-snug tracking-[-0.02em] group-hover:text-[var(--mk-indigo)]">{c.title || "Untitled card"}</p>
            {c.snippet ? (
              <p className="mt-1 line-clamp-2 text-[13.5px] leading-relaxed tracking-tight text-[var(--mk-ink-2)]">
                <Snippet text={c.snippet} />
              </p>
            ) : (
              c.description && <p className="mt-1 line-clamp-2 text-[13.5px] leading-relaxed tracking-tight text-[var(--mk-ink-2)]">{c.description}</p>
            )}
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] tracking-tight text-[var(--mk-ink-2)]">
              <span className="tabular-nums">No. {c.id}</span>
              <span>· @{c.username}</span>
              {phase && <span>· {phase}</span>}
              <span>· {ago(c.createdAt)}</span>
              {c.editedAt && <span className="italic">· edited</span>}
              {c.topic && (
                <span
                  role="link"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSpace?.();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.stopPropagation();
                      onSpace?.();
                    }
                  }}
                  className="inline-flex items-center gap-1 hover:text-[var(--mk-indigo)] hover:underline"
                >
                  · <Layers className="h-3 w-3" /> {c.topic}
                </span>
              )}
            </p>
          </div>
          {c.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.image} alt="" className="hidden h-16 w-24 shrink-0 rounded-[3px] border border-[var(--mk-rule)] object-cover sm:block" />
          )}
        </div>
        <p className="mt-2 text-[11px] text-[#8a8ea0]">Matched in {c.matched.map((m) => WHERE[m]).join(", ")}</p>
      </button>
    </li>
  );
}

function SpaceTile({ s, onOpen }: { s: SearchSpace; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex h-full w-full flex-col rounded-[5px] border border-[var(--mk-ink)] bg-white p-3.5 text-left shadow-[2px_2px_0_var(--mk-ink)] transition-[transform,box-shadow] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
    >
      <span className={`${tag} flex items-center gap-1.5`}>
        <Layers className="h-3 w-3 text-[var(--mk-indigo)]" /> Space · {s.cardCount} card{s.cardCount === 1 ? "" : "s"}
        <ArrowUpRight className="ml-auto h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
      </span>
      <span className="mt-1.5 line-clamp-2 text-[15px] font-bold leading-snug tracking-[-0.02em] group-hover:text-[var(--mk-indigo)]">{s.topic}</span>
      {s.tagline && <span className="mt-1 line-clamp-2 text-[12.5px] leading-snug tracking-tight text-[var(--mk-ink-2)]">{s.tagline}</span>}
      <span className="mt-auto pt-2 text-[11.5px] text-[#8a8ea0]">Active {ago(s.lastActivity)}</span>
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
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setRecent(readRecent());
    input.current?.focus();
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
  const openSpace = (layerId: number, openCardId: number) => {
    if (query) remember(query);
    localStorage.setItem("lastVisitedCardLayerid", String(layerId));
    router.push(`/event/${openCardId}`);
  };

  const nothing = res && !res.card && !res.spaces.length && !res.cards.length;
  const shownTotal = useMemo(() => (res ? res.total + (res.card && !res.cards.some((c) => c.id === res.card!.id) ? 1 : 0) : 0), [res]);

  return (
    <div className="min-h-screen bg-[var(--mk-paper)]">
      <AppNav active={null} globalSearch={false} />
      <main className="pt-16">
        <div className="mk-grid border-b border-[var(--mk-ink)]">
          <div className="mx-auto max-w-4xl px-4 py-8">
            <PixelLabel>SEARCH</PixelLabel>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (res?.card) openCard(res.card);
                else if (res?.cards[0]) openCard(res.cards[0]);
              }}
              className="relative mt-3"
            >
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--mk-ink-2)]" />
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search cards, docs and spaces, or a card number like #102"
                aria-label="Search"
                className="w-full rounded-[5px] border border-[var(--mk-ink)] bg-white py-3.5 pl-12 pr-11 text-[17px] tracking-tight shadow-[3px_3px_0_var(--mk-ink)] placeholder:text-[#8a8ea0] focus:shadow-[3px_3px_0_var(--mk-indigo)] focus:outline-none"
              />
              {q && (
                <button type="button" onClick={() => setQ("")} className="absolute right-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-[4px] hover:bg-[var(--mk-indigo-soft)]" aria-label="Clear">
                  <X className="h-4 w-4" />
                </button>
              )}
            </form>
            <p className="mt-3 text-[12.5px] tracking-tight text-[var(--mk-ink-2)]">
              Words find titles, descriptions and docs, and close spellings count. Use <code className="text-[var(--mk-ink)]">&quot;exact phrase&quot;</code>, <code className="text-[var(--mk-ink)]">-word</code> to leave out, or <code className="text-[var(--mk-ink)]">#102</code> for a card.
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-4xl px-4 py-7">
          {!query && (
            <div>
              {recent.length > 0 ? (
                <>
                  <p className={tag}>Recent searches</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {recent.map((r) => (
                      <button key={r} type="button" onClick={() => setQ(r)} className="rounded-[4px] border border-[var(--mk-rule)] bg-white px-2.5 py-1 text-[13px] tracking-tight hover:border-[var(--mk-indigo)]">
                        {r}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-[14px] text-[var(--mk-ink-2)]">Start typing to search everything you can see in this workspace.</p>
              )}
            </div>
          )}

          {query && (
            <p className="mb-4 flex items-center gap-2 text-[13px] tracking-tight text-[var(--mk-ink-2)]" aria-live="polite">
              {loading && !res ? "Searching…" : res ? `${shownTotal} card${shownTotal === 1 ? "" : "s"}${res.spaces.length ? ` · ${res.spaces.length} space${res.spaces.length === 1 ? "" : "s"}` : ""}` : ""}
              {loading && res && <span className="text-[#8a8ea0]">· updating…</span>}
            </p>
          )}
          {err && <p className="text-[13.5px] text-[var(--mk-amber)]">{err}</p>}

          {query && res && (
            <div className={`space-y-8 transition-opacity ${loading ? "opacity-60" : ""}`}>
              {res.card && (
                <section aria-label="Card number">
                  <p className={`${tag} mb-2 flex items-center gap-1.5`}>
                    <Hash className="h-3 w-3" /> Card No. {res.card.id}
                  </p>
                  <ul>
                    <CardRow c={res.card} onOpen={() => openCard(res.card!)} onSpace={() => res.card!.layerId != null && openSpace(res.card!.layerId, res.card!.id)} />
                  </ul>
                </section>
              )}

              {res.spaces.length > 0 && (
                <section aria-label="Spaces">
                  <p className={`${tag} mb-2`}>Spaces</p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {res.spaces.map((s) => (
                      <SpaceTile key={s.layerId} s={s} onOpen={() => openSpace(s.layerId, s.openCardId)} />
                    ))}
                  </div>
                </section>
              )}

              {res.cards.length > 0 && (
                <section aria-label="Cards">
                  <p className={`${tag} mb-2`}>Cards</p>
                  <ul className="space-y-3">
                    {res.cards.map((c) => (
                      <CardRow key={c.id} c={c} onOpen={() => openCard(c)} onSpace={() => c.layerId != null && openSpace(c.layerId, c.id)} />
                    ))}
                  </ul>
                  {res.total > res.cards.length && (
                    <p className="mt-4 text-[12.5px] text-[var(--mk-ink-2)]">Showing the best {res.cards.length} of {res.total}. Add a word to narrow it down.</p>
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
