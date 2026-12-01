"use client";

// Explore's "what's here" index: the spaces behind the cards in view, each
// with what it's about (its AI topic and tagline), how far along the work
// cycle it has got and who's in it. A space opens on its newest card.
import { useState } from "react";
import { ArrowUpRight, ChevronDown, Layers } from "lucide-react";
import { tag } from "@/components/app/ui";
import { PHASES } from "@/lib/phases";
import { spaceName, type SpaceInfo } from "@/lib/feed";

const ago = (iso: string) => {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 60) return m <= 1 ? "just now" : `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

// The work cycle, in order, without the backlog.
const CYCLE = PHASES.filter((p) => p.id !== "backlog");

function PhaseTrack({ phases }: { phases: Record<string, number> }) {
  const reached = [...CYCLE].reverse().find((p) => phases[p.id]);
  return (
    <div className="mt-3">
      <div className="flex gap-[3px]" aria-hidden>
        {CYCLE.map((p) => (
          <span
            key={p.id}
            title={`${p.name}: ${phases[p.id] ?? 0}`}
            className={`h-2 flex-1 ${phases[p.id] ? "bg-[var(--mk-indigo)]" : "bg-[var(--mk-rule)]"}`}
          />
        ))}
      </div>
      <p className="mt-1.5 text-[12px] tracking-tight text-[var(--mk-ink-2)]">
        {reached ? (
          <>
            Reached <span className="font-semibold text-[var(--mk-ink)]">{reached.name}</span>
          </>
        ) : (
          "In the backlog"
        )}
      </p>
    </div>
  );
}

function SpaceTile({ s, onOpen }: { s: SpaceInfo; onOpen: (s: SpaceInfo) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(s)}
      className="group flex h-[212px] w-full flex-col overflow-hidden rounded-[5px] border border-[var(--mk-ink)] bg-white p-4 text-left shadow-[2px_2px_0_var(--mk-ink)] transition-[transform,box-shadow] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
    >
      <span className={`${tag} flex items-center gap-1.5`}>
        <Layers className="h-3 w-3 text-[var(--mk-indigo)]" />
        Space · {s.cardCount} card{s.cardCount === 1 ? "" : "s"}
        <ArrowUpRight className="ml-auto h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
      </span>
      {/* Fixed slots (two lines each) so every tile is the same size. */}
      <span title={spaceName(s)} className="mt-2 line-clamp-2 h-[40px] shrink-0 text-[16px] font-bold leading-[20px] tracking-[-0.02em] group-hover:text-[var(--mk-indigo)]">
        {spaceName(s)}
      </span>
      <span title={s.tagline ?? undefined} className="mt-1 line-clamp-2 h-[36px] shrink-0 text-[13px] leading-[18px] tracking-tight text-[var(--mk-ink-2)]">
        {s.tagline ?? ""}
      </span>
      <span className="mt-auto block">
        <PhaseTrack phases={s.phases} />
        <span className="mt-2 flex items-center gap-1.5 border-t border-[var(--mk-rule)] pt-2 text-[12px] tracking-tight text-[var(--mk-ink-2)]">
          <span className="flex -space-x-1">
            {s.people.slice(0, 3).map((p) => (
              <span
                key={p}
                title={`@${p}`}
                className="grid h-5 w-5 place-items-center rounded-[3px] border border-white bg-[var(--mk-indigo)] text-[10px] font-bold text-white"
              >
                {p.charAt(0).toUpperCase()}
              </span>
            ))}
          </span>
          <span className="truncate">
            @{s.people[0] ?? "someone"}
            {s.people.length > 1 ? ` +${s.people.length - 1}` : ""}
          </span>
          <span className="ml-auto shrink-0 tabular-nums">{ago(s.lastActivity)}</span>
        </span>
      </span>
    </button>
  );
}

const FIRST = 6;

export default function SpacesStrip({
  spaces,
  loading,
  categoryName,
  onOpen,
}: {
  spaces: SpaceInfo[];
  loading: boolean;
  categoryName: string;
  onOpen: (s: SpaceInfo) => void;
}) {
  const [all, setAll] = useState(false);
  if (!loading && spaces.length === 0) return null;
  const shown = all ? spaces : spaces.slice(0, FIRST);

  return (
    <section className="mb-8" aria-label="Spaces">
      <div className="mb-3 flex items-baseline gap-3 border-b border-[var(--mk-ink)] pb-2">
        <h2 className="text-[15px] font-bold tracking-tight">Spaces{categoryName ? ` in ${categoryName}` : ""}</h2>
        <span className="tabular-nums text-[13px] text-[var(--mk-ink-2)]">{loading ? "…" : spaces.length}</span>
        <span className="hidden text-[13px] tracking-tight text-[var(--mk-ink-2)] sm:inline">What each one is about, and how far it has got</span>
      </div>
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-[5px] border border-[var(--mk-rule)] bg-white" />
          ))}
        </div>
      ) : (
        <>
          {/* Phones: one swipeable row of every space. Wider: a grid. */}
          <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
            {spaces.map((s, i) => (
              <div key={s.layerId} className={`flex w-[80%] shrink-0 snap-start sm:w-auto ${i >= shown.length ? "sm:hidden" : ""}`}>
                <SpaceTile s={s} onOpen={onOpen} />
              </div>
            ))}
          </div>
          {spaces.length > FIRST && (
            <button
              type="button"
              onClick={() => setAll((a) => !a)}
              className="mt-3 hidden items-center gap-1 sm:inline-flex text-[13px] font-semibold tracking-tight text-[var(--mk-indigo)] hover:underline"
            >
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${all ? "rotate-180" : ""}`} />
              {all ? "Show fewer" : `Show all ${spaces.length} spaces`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
