"use client";
// Workspace categories: one list for the whole app, from the server
// (/orgs/:orgId/categories), with the icons and colours it names mapped to
// components and classes. Falls back to the built-in defaults when the
// server doesn't have categories yet.
import { sessionKey } from "@/lib/session";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  BarChart3,
  Book,
  Briefcase,
  Building2,
  Calendar,
  Code,
  Database,
  FileText,
  Flag,
  FolderOpen,
  Globe,
  GraduationCap,
  Handshake,
  Heart,
  Layers,
  Lightbulb,
  MapPin,
  Megaphone,
  Palette,
  Rocket,
  Scale,
  Settings,
  Shield,
  Star,
  Target,
  Truck,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/utils/api";
import type { Category } from "@/utils/filters";

export type PhaseModel = "phases" | "roadmap";
export type OrgCategory = {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  color: string;
  phaseModel: PhaseModel;
  position: number;
  archived: boolean;
  createdBy: string | null;
  /** Cards and spaces you can see in it. */
  cards?: number;
  spaces?: number;
};
export type CategoryList = {
  role: "owner" | "admin" | "member" | "guest" | null;
  categories: OrgCategory[];
  uncategorized: { cards: number; spaces: number };
};

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  building: Building2, target: Target, code: Code, megaphone: Megaphone, palette: Palette, "map-pin": MapPin,
  "file-text": FileText, settings: Settings, calendar: Calendar, database: Database, folder: FolderOpen,
  lightbulb: Lightbulb, users: Users, rocket: Rocket, flag: Flag, briefcase: Briefcase, heart: Heart,
  shield: Shield, chart: BarChart3, globe: Globe, book: Book, wrench: Wrench, star: Star, layers: Layers,
  scale: Scale, handshake: Handshake, "graduation-cap": GraduationCap, truck: Truck,
};

// Literal class names, so Tailwind keeps them.
export const CATEGORY_COLORS: Record<string, { text: string; bg: string; swatch: string; label: string }> = {
  slate: { text: "text-slate-700", bg: "bg-slate-100", swatch: "bg-slate-500", label: "Slate" },
  amber: { text: "text-amber-700", bg: "bg-amber-100", swatch: "bg-amber-500", label: "Amber" },
  orange: { text: "text-orange-700", bg: "bg-orange-100", swatch: "bg-orange-500", label: "Orange" },
  red: { text: "text-red-700", bg: "bg-red-100", swatch: "bg-red-500", label: "Red" },
  pink: { text: "text-pink-700", bg: "bg-pink-100", swatch: "bg-pink-500", label: "Pink" },
  purple: { text: "text-purple-700", bg: "bg-purple-100", swatch: "bg-purple-500", label: "Purple" },
  indigo: { text: "text-indigo-700", bg: "bg-indigo-100", swatch: "bg-indigo-500", label: "Indigo" },
  blue: { text: "text-blue-700", bg: "bg-blue-100", swatch: "bg-blue-500", label: "Blue" },
  cyan: { text: "text-cyan-700", bg: "bg-cyan-100", swatch: "bg-cyan-500", label: "Cyan" },
  teal: { text: "text-teal-700", bg: "bg-teal-100", swatch: "bg-teal-500", label: "Teal" },
  emerald: { text: "text-emerald-700", bg: "bg-emerald-100", swatch: "bg-emerald-500", label: "Emerald" },
  lime: { text: "text-lime-700", bg: "bg-lime-100", swatch: "bg-lime-500", label: "Lime" },
};

const FALLBACK: OrgCategory[] = [
  ["company-os", "Company OS", "Company-wide processes and operations", "building", "amber"],
  ["product", "Product", "Product development and strategy", "target", "blue"],
  ["roadmap", "Roadmap", "Strategic planning and roadmaps", "map-pin", "indigo"],
  ["docs", "Documentation", "Technical and process documentation", "file-text", "slate"],
  ["engineering", "Engineering", "Technical discussions and architecture", "code", "red"],
  ["marketing", "Marketing", "Marketing campaigns and strategies", "megaphone", "orange"],
  ["design", "Design", "Design systems and creative work", "palette", "purple"],
  ["operations", "Operations", "Business operations and workflows", "settings", "emerald"],
  ["meetings", "Meetings", "Meeting notes and collaborative sessions", "calendar", "cyan"],
  ["data", "Data & Analytics", "Data analysis and reporting", "database", "pink"],
].map(([id, name, description, icon, color], i) => ({
  id, name, description, icon, color, phaseModel: id === "roadmap" ? "roadmap" : "phases", position: i, archived: false, createdBy: null,
}));

/** Same normalisation as the server (slug plus a few aliases). */
const ALIASES: Record<string, string> = { documentation: "docs", ops: "operations", "data-analytics": "data", "data-and-analytics": "data" };
export const categorySlug = (raw?: string | null) => {
  const s = (raw ?? "").toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return s ? ALIASES[s] ?? s : "uncategorized";
};

const titleCase = (s: string) => s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/** The shape older screens use (icon component, colour classes). */
export function toUiCategory(c: OrgCategory): Category {
  const color = CATEGORY_COLORS[c.color] ?? CATEGORY_COLORS.slate;
  return {
    id: c.id,
    name: c.name,
    icon: CATEGORY_ICONS[c.icon] ?? FolderOpen,
    color: color.text,
    bgColor: color.bg,
    description: c.description ?? "",
    count: c.cards,
  };
}

/** Display details for a category id, from the list (or a plain fallback). */
export function categoryInfo(id: string | null | undefined, list: OrgCategory[]): OrgCategory {
  const slug = categorySlug(id);
  const hit = list.find((c) => c.id === slug);
  if (hit) return hit;
  if (slug === "uncategorized")
    return { id: slug, name: "Uncategorized", description: null, icon: "folder", color: "slate", phaseModel: "phases", position: 999, archived: false, createdBy: null };
  return { id: slug, name: titleCase(slug), description: null, icon: "folder", color: "slate", phaseModel: slug === "roadmap" ? "roadmap" : "phases", position: 999, archived: false, createdBy: null };
}

// ---------- API ----------

const base = (orgId: number) => `/orgs/${orgId}/categories`;
export const CategoriesApi = {
  list: (orgId: number, archived = false) => api.get<CategoryList>(`${base(orgId)}${archived ? "?archived=1" : ""}`),
  create: (orgId: number, body: Partial<Pick<OrgCategory, "name" | "description" | "icon" | "color" | "phaseModel">>) =>
    api.post<OrgCategory>(base(orgId), body),
  update: (orgId: number, slug: string, body: Partial<Pick<OrgCategory, "name" | "description" | "icon" | "color" | "phaseModel" | "archived">>) =>
    api.patch<OrgCategory>(`${base(orgId)}/${encodeURIComponent(slug)}`, body),
  reorder: (orgId: number, slugs: string[]) => api.put<OrgCategory[]>(`${base(orgId)}/order`, { slugs }),
  merge: (orgId: number, slug: string, into: string) => api.post<OrgCategory[]>(`${base(orgId)}/${encodeURIComponent(slug)}/merge`, { into }),
  remove: (orgId: number, slug: string) => api.delete(`${base(orgId)}/${encodeURIComponent(slug)}`),
  ofSpace: (orgId: number, layerId: number) => api.get<{ category: OrgCategory | null }>(`/orgs/${orgId}/homefeed/layers/${layerId}/category`),
  moveSpace: (orgId: number, layerId: number, category: string) =>
    api.put<{ layerId: number; category: OrgCategory }>(`/orgs/${orgId}/homefeed/layers/${layerId}/category`, { category }),
};

/** A readable message from an API error. */
export const categoryError = (e: unknown, fallback: string) => {
  const m = (e as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return (Array.isArray(m) ? m[0] : m) || fallback;
};

// ---------- shared store ----------
// One fetch per workspace, shared by every screen; refresh() after a change.

type Snapshot = { orgId: number | null; session?: string; data: CategoryList | null; loading: boolean; fallback: boolean; at: number };
let snap: Snapshot = { orgId: null, data: null, loading: false, fallback: false, at: 0 };
const listeners = new Set<() => void>();
const emit = (next: Partial<Snapshot>) => {
  snap = { ...snap, ...next };
  listeners.forEach((l) => l());
};
const fallbackList = (): CategoryList => ({ role: null, categories: FALLBACK, uncategorized: { cards: 0, spaces: 0 } });

const currentOrg = (): number | null => {
  if (typeof window === "undefined") return null;
  try {
    const id = Number(JSON.parse(localStorage.getItem("activeOrg") || "{}")?.id);
    return Number.isFinite(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
};

let inflight: Promise<void> | null = null;
export function refreshCategories(): Promise<void> {
  const orgId = currentOrg();
  if (!orgId) return Promise.resolve();
  const session = sessionKey();
  // Counts and your role differ per person: a new sign-in starts empty.
  const same = snap.orgId === orgId && snap.session === session;
  if (inflight && same) return inflight;
  emit({ orgId, session, loading: true, ...(!same ? { data: null } : {}) });
  inflight = CategoriesApi.list(orgId, true)
    .then((r) => emit({ data: r.data, loading: false, fallback: false, at: Date.now() }))
    .catch(() => emit({ data: snap.data ?? fallbackList(), loading: false, fallback: true, at: Date.now() }))
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const SERVER_SNAP: Snapshot = { orgId: null, data: null, loading: false, fallback: false, at: 0 };
/** A page that opens refetches a list older than this (counts, new categories). */
const STALE_MS = 15_000;

/**
 * The workspace's categories. `categories` hides archived ones (for pickers);
 * `all` includes them (for settings and for labelling old cards).
 */
export function useCategories() {
  const s = useSyncExternalStore(subscribe, () => snap, () => SERVER_SNAP);
  useEffect(() => {
    const orgId = currentOrg();
    const stale = snap.orgId !== orgId || snap.session !== sessionKey() || !snap.data || Date.now() - snap.at > STALE_MS;
    if (orgId && !snap.loading && stale) void refreshCategories();
  }, []);
  // Never show a list fetched for an earlier sign-in (its counts and role were someone else's).
  const data = s.session === undefined || s.session === sessionKey() ? s.data : null;
  const all = data?.categories ?? FALLBACK;
  const info = useCallback((id: string | null | undefined) => categoryInfo(id, all), [all]);
  return {
    all,
    categories: all.filter((c) => !c.archived),
    uncategorized: data?.uncategorized ?? { cards: 0, spaces: 0 },
    role: data?.role ?? null,
    loading: !data && (s.loading || !s.orgId),
    /** True when the server has no category list (older backend): built-in defaults are shown. */
    fallback: s.fallback,
    refresh: refreshCategories,
    info,
  };
}
