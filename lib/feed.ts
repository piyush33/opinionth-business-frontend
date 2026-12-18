"use client";

// Paged card feed (GET /homefeed/feed). Filters run on the server, so every
// card stays reachable however large the org gets; pages load as the user
// scrolls.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { readAuth } from "@/lib/ai/client";

export type FeedFilters = {
  category?: string;
  phases?: string[];
  roles?: string[];
  q?: string;
  from?: string; // ISO
  to?: string; // ISO
  content?: string;
  author?: string;
  sort?: "recent" | "oldest" | "liked" | "discussed";
};

type FeedPage<T> = { items: T[]; nextCursor: number | null; total: number | null };

export class SessionExpiredError extends Error {}

const PAGE_SIZE = 30;

const authHeaders = () => {
  const { token, orgId } = readAuth();
  return { orgId, headers: { Authorization: `Bearer ${token}` } };
};

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const { headers } = authHeaders();
  const res = await fetch(url, { headers, signal });
  if (res.status === 401) throw new SessionExpiredError("Session expired");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const feedUrl = (orgId: number | null, f: FeedFilters, cursor?: number | null) => {
  const p = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (cursor) p.set("cursor", String(cursor));
  if (f.category && f.category !== "all") p.set("category", f.category);
  if (f.phases?.length) p.set("phases", f.phases.join(","));
  if (f.roles?.length) p.set("roles", f.roles.join(","));
  if (f.q?.trim()) p.set("q", f.q.trim());
  if (f.from) p.set("from", f.from);
  if (f.to) p.set("to", f.to);
  if (f.content && f.content !== "all") p.set("content", f.content);
  if (f.author) p.set("author", f.author);
  if (f.sort && f.sort !== "recent") p.set("sort", f.sort);
  return `/nest-api/orgs/${orgId}/homefeed/feed?${p}`;
};

export type CategoryCount = { id: string; name: string; count: number };

export async function fetchCategoryCounts(signal?: AbortSignal) {
  const { orgId } = authHeaders();
  return getJson<{ total: number; categories: CategoryCount[] }>(
    `/nest-api/orgs/${orgId}/homefeed/feed/categories`,
    signal,
  );
}

/** The feed card behind a profile post (by its profile item id, else by content). */
export async function lookupFeedCard(item: {
  id?: number;
  title?: string;
  description?: string;
  username?: string;
}): Promise<{ id: number; layerId: number | null }> {
  const { orgId } = authHeaders();
  const p = new URLSearchParams();
  if (item.id) p.set("profileItemId", String(item.id));
  if (item.title != null) p.set("title", item.title);
  if (item.description != null) p.set("description", item.description);
  if (item.username) p.set("author", item.username);
  return getJson(`/nest-api/orgs/${orgId}/homefeed/feed/lookup?${p}`);
}

/**
 * Load the feed for `filters` one page at a time. `enabled` holds off until
 * the user is known. Changing the filters starts over from the first page.
 */
export function usePagedFeed<T extends { id: number }>(
  filters: FeedFilters,
  enabled: boolean,
  onSessionExpired?: () => void,
) {
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false); // first page
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  const expiredRef = useRef(onSessionExpired);
  expiredRef.current = onSessionExpired;

  const key = JSON.stringify(filters);
  const [attempt, setAttempt] = useState(0);

  const fail = (e: any) => {
    if (e?.name === "AbortError") return;
    if (e instanceof SessionExpiredError) expiredRef.current?.();
    else setError("Failed to load cards");
  };

  // First page whenever the filters change.
  useEffect(() => {
    if (!enabled) return;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    busyRef.current = true;
    setLoading(true);
    setError(null);
    setItems([]);
    setTotal(null);
    setHasMore(false);
    getJson<FeedPage<T>>(feedUrl(readAuth().orgId, JSON.parse(key)), ac.signal)
      .then((pg) => {
        setItems(pg.items);
        setTotal(pg.total);
        setCursor(pg.nextCursor);
        setHasMore(pg.nextCursor != null);
      })
      .catch(fail)
      .finally(() => {
        if (abortRef.current === ac) {
          busyRef.current = false;
          setLoading(false);
        }
      });
    return () => ac.abort();
  }, [key, enabled, attempt]);

  /** Try the first page again (after it failed). */
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const loadMore = useCallback(() => {
    if (busyRef.current || !hasMore || cursor == null) return;
    const ac = abortRef.current ?? new AbortController();
    busyRef.current = true;
    setLoadingMore(true);
    getJson<FeedPage<T>>(feedUrl(readAuth().orgId, JSON.parse(key), cursor), ac.signal)
      .then((pg) => {
        if (ac.signal.aborted) return;
        setItems((prev) => {
          const seen = new Set(prev.map((c) => c.id));
          return [...prev, ...pg.items.filter((c) => !seen.has(c.id))];
        });
        setCursor(pg.nextCursor);
        setHasMore(pg.nextCursor != null);
      })
      .catch(fail)
      .finally(() => {
        busyRef.current = false;
        setLoadingMore(false);
      });
  }, [key, cursor, hasMore]);

  return { items, setItems, total, hasMore, loading, loadingMore, error, loadMore, retry };
}

/**
 * Calls `onVisible` while the returned ref's element is near the viewport.
 * `version` (e.g. the item count) re-arms it after each page, so a short
 * page that leaves the sentinel on screen still loads the next one.
 */
export function useLoadMoreSentinel(
  onVisible: () => void,
  active: boolean,
  version: number,
) {
  const ref = useRef<HTMLDivElement | null>(null);
  const cb = useRef(onVisible);
  cb.current = onVisible;
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    const io = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && cb.current(),
      { rootMargin: "800px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [active, version]);
  return ref;
}

/** Debounce a fast-changing value (e.g. search text). */
export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** A space behind the cards in the feed (GET /homefeed/feed/spaces). */
export type SpaceInfo = {
  layerId: number;
  /** What the space is about (its AI summary's topic, or an AI name made when a list first shows it). */
  topic: string | null;
  tagline: string | null;
  /** Title of its first visible card, the fallback name. */
  firstTitle: string | null;
  cardCount: number;
  /** A card to open the space with. */
  openCardId: number;
  lastActivity: string;
  /** Visible cards per phase id. */
  phases: Record<string, number>;
  people: string[];
};

/** The Card `space` prop: hidden when there's no topic or it just repeats the title. */
export const spaceLabel = (
  topic: string | null | undefined,
  title: string | undefined,
  onOpen: () => void,
) => (topic && topic !== title ? { name: topic, onOpen } : undefined);

export const spaceName = (s: Pick<SpaceInfo, "topic" | "firstTitle">) =>
  s.topic || s.firstTitle || "Untitled space";

type FeedCardLike = {
  id: number;
  title?: string;
  username?: string;
  phase?: string | null;
  createdAt?: string;
  layer?: { id?: number; topic?: string | null; tagline?: string | null } | null;
};

/** Spaces worked out from loaded cards, for when the server can't list them. */
function spacesFromCards(cards: FeedCardLike[]): SpaceInfo[] {
  const by = new Map<number, SpaceInfo & { firstId: number }>();
  for (const c of cards) {
    const id = c.layer?.id;
    if (id == null) continue;
    let s = by.get(id);
    if (!s) {
      s = {
        layerId: id,
        topic: c.layer?.topic ?? null,
        tagline: c.layer?.tagline ?? null,
        firstTitle: c.title ?? null,
        firstId: c.id,
        cardCount: 0,
        openCardId: c.id,
        lastActivity: c.createdAt ?? "",
        phases: {},
        people: [],
      };
      by.set(id, s);
    }
    s.cardCount++;
    if (c.id < s.firstId) {
      s.firstId = c.id;
      s.firstTitle = c.title ?? s.firstTitle;
    }
    if (c.id > s.openCardId) s.openCardId = c.id;
    if ((c.createdAt ?? "") > s.lastActivity) s.lastActivity = c.createdAt ?? "";
    if (c.phase) s.phases[c.phase] = (s.phases[c.phase] ?? 0) + 1;
    if (c.username && !s.people.includes(c.username) && s.people.length < 5) s.people.push(c.username);
  }
  return [...by.values()]
    .map(({ firstId: _f, ...s }) => s)
    .sort((a, b) => (a.lastActivity < b.lastActivity ? 1 : -1));
}

/**
 * The spaces behind the feed under the same filters. Until the server has
 * the spaces endpoint, falls back to grouping the cards already loaded.
 */
export function useSpaces(filters: FeedFilters, enabled: boolean, loadedCards: FeedCardLike[]) {
  const [server, setServer] = useState<SpaceInfo[] | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [loading, setLoading] = useState(false);
  // Bumped to ask again when the server was still naming some spaces.
  const [round, setRound] = useState(0);
  const key = JSON.stringify(filters);

  useEffect(() => setRound(0), [key]);

  useEffect(() => {
    if (!enabled || unsupported) return;
    const ac = new AbortController();
    const f: FeedFilters = JSON.parse(key);
    const url = feedUrl(readAuth().orgId, f).replace("/homefeed/feed?", "/homefeed/feed/spaces?").replace(/limit=\d+/, "limit=24");
    let again: number | undefined;
    if (round === 0) setLoading(true);
    getJson<{ spaces: SpaceInfo[]; topicsPending?: number }>(url, ac.signal)
      .then((r) => {
        setServer(r.spaces);
        // New spaces are named as the list opens; any not ready yet, fetch once more shortly.
        if (r.topicsPending && round < 2) again = window.setTimeout(() => setRound((n) => n + 1), 6000);
      })
      .catch((e) => {
        if (e?.name === "AbortError") return;
        // An older backend answers 404 for /spaces (it reads it as a card id).
        setUnsupported(true);
        setServer(null);
      })
      .finally(() => !ac.signal.aborted && setLoading(false));
    return () => {
      ac.abort();
      window.clearTimeout(again);
    };
  }, [key, enabled, unsupported, round]);

  const fallback = useMemo(() => (unsupported ? spacesFromCards(loadedCards) : []), [unsupported, loadedCards]);
  return { spaces: unsupported ? fallback : server ?? [], loading: loading && !server, partial: unsupported };
}

// ---------- Search ----------

export type SearchCard = {
  id: number;
  title: string | null;
  description: string | null;
  username: string;
  phase: string | null;
  category: string | null;
  image: string | null;
  createdAt: string;
  editedAt: string | null;
  layerId: number | null;
  topic: string | null;
  matched: ("number" | "title" | "description" | "body" | "space" | "author")[];
  /** Excerpt with matches wrapped in «…». */
  snippet: string | null;
};
export type SearchSpace = {
  layerId: number;
  topic: string;
  tagline: string | null;
  cardCount: number;
  openCardId: number;
  lastActivity: string;
};
export type SearchPerson = {
  username: string;
  name: string | null;
  tagline: string | null;
  image: string | null;
  location: string | null;
  matched: ("username" | "name" | "profile")[];
  /** Bio or tagline excerpt with matches in «…». */
  snippet: string | null;
};
export type SearchResult = {
  q: string;
  /** Members of the workspace (older backends leave this out). */
  people?: SearchPerson[];
  card: SearchCard | null;
  spaces: SearchSpace[];
  cards: SearchCard[];
  total: number;
};

/** Search cards and spaces the person can see (ranked, typo-tolerant). */
/** A few results for the command bar, while typing. */
export function searchQuick(q: string, signal?: AbortSignal): Promise<SearchResult> {
  const { orgId } = authHeaders();
  return getJson(`/nest-api/orgs/${orgId}/homefeed/search?${new URLSearchParams({ q, limit: "5" })}`, signal);
}

export function searchAll(q: string, signal?: AbortSignal): Promise<SearchResult> {
  const { orgId } = authHeaders();
  return getJson(`/nest-api/orgs/${orgId}/homefeed/search?${new URLSearchParams({ q, limit: "40" })}`, signal);
}

/** A space someone can add a card to, for the create page's space picker. */
export type PostableSpace = { layerId: number; key: number; label: string; category: string | null; locked: boolean; cardCount: number; lastActivity: string };

/** The spaces you can see, busiest-recent first (needs the backend that sends key and category). */
export async function fetchPostableSpaces(signal?: AbortSignal): Promise<PostableSpace[]> {
  const { orgId } = authHeaders();
  const r = await getJson<{ spaces: (SpaceInfo & { key?: number; category?: string | null; locked?: boolean })[] }>(
    `/nest-api/orgs/${orgId}/homefeed/feed/spaces?limit=60`,
    signal,
  );
  return (r.spaces ?? [])
    .filter((s) => Number.isInteger(s.key))
    .map((s) => ({
      layerId: s.layerId,
      key: s.key as number,
      label: spaceName(s),
      category: s.category ?? null,
      locked: !!s.locked,
      cardCount: s.cardCount,
      lastActivity: s.lastActivity,
    }));
}

/** One card you can see, by id (null if it's gone or out of reach). For links into other spaces. */
export type LinkedCard = {
  id: number;
  title: string | null;
  roleTypes: string[];
  phase: string | null;
  username: string | null;
  space: string | null;
  text?: string | null;
  description?: string | null;
  blocks?: unknown;
};
const linkedCache = new Map<number, Promise<LinkedCard | null>>();
export function fetchLinkedCard(id: number): Promise<LinkedCard | null> {
  const hit = linkedCache.get(id);
  if (hit) return hit;
  const p = (async () => {
    try {
      const { orgId } = authHeaders();
      const me = JSON.parse(localStorage.getItem("profileUser") || "null")?.username ?? "";
      const c = await getJson<Record<string, any>>(`/nest-api/orgs/${orgId}/homefeed/item/${id}/user/${encodeURIComponent(me)}`);
      if (!c?.id) return null;
      return {
        id: Number(c.id),
        title: c.title ?? null,
        roleTypes: Array.isArray(c.roleTypes) ? c.roleTypes : [],
        phase: c.phase ?? null,
        username: c.username ?? null,
        space: c.layer?.topic ?? null,
        text: c.text ?? null,
        description: c.description ?? null,
        blocks: c.blocks ?? null,
      };
    } catch {
      return null;
    }
  })();
  linkedCache.set(id, p);
  // A failure may be passing (offline): let a later look try again.
  p.then((r) => r === null && linkedCache.delete(id));
  return p;
}
