"use client";

// How someone contributes to the org's thinking: Persona (the kind of thinker
// they are), Velocity (how actively they've been adding lately) and Ripples
// (how far their thinking travelled: cards that cite theirs, cards that build
// on those, decisions their cards fed). Nothing here ranks people: there is
// no best persona, and numbers only grow. Counted from cards the viewer can
// see, so the server never reveals work the viewer has no access to.
import { useEffect, useState } from "react";
import Link from "next/link";
import { PixelLabel, Window, tag } from "@/components/app/ui";

type Contribution = {
  persona: {
    id: string | null;
    name: string | null;
    blurb: string | null;
    secondary: { id: string; name: string } | null;
    shape: { id: string; name: string; share: number }[];
    range: { roles: number; rolesTotal: number; phases: number; phasesTotal: number };
    typedCards: number;
    minCards: number;
  };
  velocity: { perWeek: number; trend: "rising" | "steady" | "easing" | "resting"; weeks: number[]; last4: number; total12: number };
  ripples: {
    total: number;
    direct: number;
    intoDecision: number;
    further: number;
    decisions: { chosen: number; weighed: number; shaped: { question: string; chosen: boolean }[] };
    top: { id: number; title: string | null; space: string | null; cited: number; decisions: number }[];
    weights: { direct: number; intoDecision: number; further: number; decisionChosen: number; decisionWeighed: number };
  };
};

const TREND: Record<Contribution["velocity"]["trend"], { label: string; cls: string }> = {
  rising: { label: "Rising", cls: "bg-[var(--mk-green-soft)] text-[var(--mk-green)]" },
  steady: { label: "Steady", cls: "bg-[var(--mk-indigo-soft)] text-[var(--mk-indigo-deep)]" },
  easing: { label: "Easing off", cls: "bg-[var(--mk-amber-soft)] text-[var(--mk-amber)]" },
  resting: { label: "Taking a pause", cls: "bg-[var(--mk-paper)] text-[var(--mk-ink-2)]" },
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function ContributionPanel({
  orgId,
  username,
  name,
  own,
}: {
  orgId: number | null;
  username: string;
  name?: string | null;
  own: boolean;
}) {
  const [data, setData] = useState<Contribution | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    if (!orgId || !username) return;
    let live = true;
    setState("loading");
    const token = localStorage.getItem("token");
    fetch(`/nest-api/orgs/${orgId}/profileusers/${encodeURIComponent(username)}/contribution`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: Contribution) => {
        if (!live) return;
        setData(d);
        setState("ready");
      })
      .catch(() => live && setState("error"));
    return () => {
      live = false;
    };
  }, [orgId, username]);

  // A profile still works without it; just leave the panel out.
  if (state === "error") return null;

  const who = own ? "you" : (name?.split(" ")[0] ?? `@${username}`);
  const whose = own ? "your" : `${who}'s`;

  return (
    <Window title={`contribution://${username}`} className="mb-8">
      <div className="grid divide-y divide-[var(--mk-ink)] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
        {state === "loading" || !data ? (
          [0, 1, 2].map((i) => (
            <div key={i} className="p-6" aria-hidden>
              <div className="h-3 w-20 animate-pulse rounded-[2px] bg-[var(--mk-rule)]" />
              <div className="mt-4 h-8 w-32 animate-pulse rounded-[2px] bg-[var(--mk-rule)]" />
              <div className="mt-4 h-16 w-full animate-pulse rounded-[2px] bg-[var(--mk-paper)]" />
            </div>
          ))
        ) : (
          <>
            <PersonaCell p={data.persona} who={who} own={own} />
            <VelocityCell v={data.velocity} />
            <RipplesCell r={data.ripples} whose={whose} own={own} />
          </>
        )}
      </div>
      <p className="border-t border-[var(--mk-ink)] bg-[var(--mk-paper)] px-6 py-2 text-[12px] text-[var(--mk-ink-2)]">
        Every kind of thinker moves a team forward; there is no best persona and no ranking. Counted from cards you can see.
      </p>
    </Window>
  );
}

function PersonaCell({ p, who, own }: { p: Contribution["persona"]; who: string; own: boolean }) {
  const max = Math.max(...p.shape.map((s) => s.share), 0.0001);
  return (
    <section className="p-6" aria-labelledby="ct-persona">
      <PixelLabel>
        <span id="ct-persona">Persona</span>
      </PixelLabel>
      {p.name ? (
        <>
          <h3 className="mk-display mt-3 text-[1.9rem] leading-none tracking-tight text-[var(--mk-ink)]">
            {p.name}
            {p.secondary && <span className="text-[var(--mk-indigo)]"> + {p.secondary.name}</span>}
          </h3>
          <p className="mt-2 text-[14px] leading-snug text-[var(--mk-ink-2)]">{p.blurb}</p>
        </>
      ) : (
        <>
          <h3 className="mk-display mt-3 text-[1.9rem] leading-none tracking-tight text-[var(--mk-ink-2)]">Still forming</h3>
          <p className="mt-2 text-[14px] leading-snug text-[var(--mk-ink-2)]">
            A persona shows once {own ? "you've" : `${who} has`} posted {p.minCards} cards with a type or a phase.
          </p>
        </>
      )}
      <div className="mt-4">
        <p className={tag}>Thinking shape</p>
        <ul className="mt-2 space-y-1">
          {p.shape.map((s) => (
            <li key={s.id} className="flex items-center gap-2 text-[12px]">
              <span className={`w-[86px] shrink-0 ${s.id === p.id ? "font-semibold text-[var(--mk-ink)]" : "text-[var(--mk-ink-2)]"}`}>{s.name}</span>
              <span className="h-2 flex-1 bg-[var(--mk-paper)]" aria-hidden>
                <span
                  className="block h-2 transition-[width] duration-700"
                  style={{
                    width: `${(s.share / max) * 100}%`,
                    background: s.id === p.id ? "var(--mk-indigo)" : s.id === p.secondary?.id ? "var(--mk-indigo-bright)" : "var(--mk-rule)",
                  }}
                />
              </span>
              <span className="w-8 text-right tabular-nums text-[var(--mk-ink-2)]">{Math.round(s.share * 100)}%</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-4 text-[13px] text-[var(--mk-ink-2)]">
        <span className="font-semibold text-[var(--mk-ink)]">Range</span> · {p.range.roles} of {p.range.rolesTotal} card types · {p.range.phases} of{" "}
        {p.range.phasesTotal} phases
      </p>
    </section>
  );
}

function VelocityCell({ v }: { v: Contribution["velocity"] }) {
  const max = Math.max(...v.weeks, 1);
  const t = TREND[v.trend];
  return (
    <section className="p-6" aria-labelledby="ct-velocity">
      <PixelLabel color="var(--mk-cyan-deep)">
        <span id="ct-velocity">Velocity</span>
      </PixelLabel>
      <div className="mt-3 flex items-baseline gap-3">
        <span className="mk-display text-[1.9rem] leading-none tabular-nums text-[var(--mk-ink)]">{v.perWeek}</span>
        <span className="text-[14px] text-[var(--mk-ink-2)]">a week</span>
        <span className={`ml-auto rounded-[3px] px-2 py-0.5 text-[11.5px] font-semibold ${t.cls}`}>{t.label}</span>
      </div>
      <p className="mt-2 text-[14px] leading-snug text-[var(--mk-ink-2)]">
        {plural(v.last4, "card or comment", "cards and comments")} in the last 4 weeks.
      </p>
      <div className="mt-4">
        <p className={tag}>Last 12 weeks</p>
        <div className="mt-2 flex h-[72px] items-end gap-[3px]" role="img" aria-label={`Weekly activity, oldest first: ${v.weeks.join(", ")}`}>
          {v.weeks.map((n, i) => (
            <span key={i} className="flex h-full flex-1 items-end" title={`${i === 11 ? "This week" : `${11 - i} wk ago`}: ${n}`}>
              <span
                className="block w-full"
                style={{
                  height: n ? `${Math.max(8, (n / max) * 100)}%` : "2px",
                  background: n ? (i >= 8 ? "var(--mk-cyan)" : "var(--mk-cyan-soft)") : "var(--mk-rule)",
                  outline: n && i >= 8 ? "1px solid var(--mk-cyan-deep)" : undefined,
                }}
              />
            </span>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-[var(--mk-ink-2)]">
          <span>12 wk ago</span>
          <span>now</span>
        </div>
      </div>
    </section>
  );
}

function RipplesCell({ r, whose, own }: { r: Contribution["ripples"]; whose: string; own: boolean }) {
  const decided = r.decisions.chosen + r.decisions.weighed;
  const lines = [
    r.direct ? `${plural(r.direct, "card")} built on ${whose} cards` : null,
    r.intoDecision ? `${r.intoDecision} of them in a decision` : null,
    r.further ? `${plural(r.further, "more card")} built on those` : null,
    decided
      ? `Fed ${plural(decided, "decision")}${r.decisions.chosen ? `; ${decided === 1 ? "it" : r.decisions.chosen} went ${own ? "your" : "their"} way` : ""}`
      : null,
  ].filter(Boolean) as string[];
  return (
    <section className="p-6" aria-labelledby="ct-ripples">
      <PixelLabel>
        <span id="ct-ripples">Ripples</span>
      </PixelLabel>
      <div className="mt-3 flex items-center gap-3">
        <span className="mk-display text-[1.9rem] leading-none tabular-nums text-[var(--mk-indigo)]">{r.total}</span>
        <RippleMark active={r.total > 0} />
      </div>
      {lines.length ? (
        <ul className="mt-2 space-y-0.5 text-[14px] leading-snug text-[var(--mk-ink-2)]">
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[14px] leading-snug text-[var(--mk-ink-2)]">
          No ripples yet. They start when someone cites one of {whose} cards with its @number, or a decision draws on it.
        </p>
      )}
      {r.top.length > 0 && (
        <div className="mt-4">
          <p className={tag}>Travelled furthest</p>
          <ul className="mt-2 space-y-1.5">
            {r.top.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/card/${c.id}`}
                  className="block rounded-[4px] border border-[var(--mk-rule)] px-2.5 py-1.5 transition-colors hover:border-[var(--mk-ink)] hover:bg-[var(--mk-indigo-soft)]"
                >
                  <span className="line-clamp-1 text-[13.5px] font-semibold text-[var(--mk-ink)]">{c.title || `Card No. ${c.id}`}</span>
                  <span className="block text-[11.5px] text-[var(--mk-ink-2)]">
                    No. {c.id}
                    {c.space ? ` · ${c.space}` : ""}
                    {c.cited ? ` · cited ${plural(c.cited, "time")}` : ""}
                    {c.decisions ? ` · fed ${plural(c.decisions, "decision")}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <details className="mt-3 text-[12px] text-[var(--mk-ink-2)]">
        <summary className="cursor-pointer select-none font-semibold text-[var(--mk-ink)]">How ripples count</summary>
        <ul className="mt-1.5 space-y-0.5">
          <li>A card that cites one of theirs: {r.weights.direct}</li>
          <li>…if it&apos;s a decision card: {r.weights.intoDecision}</li>
          <li>A card that builds on those: {r.weights.further}</li>
          <li>A decision their card was weighed in: {r.weights.decisionWeighed}</li>
          <li>…and it went that way: {r.weights.decisionChosen}</li>
        </ul>
        <p className="mt-1.5">Citing yourself doesn&apos;t count. Nothing ever takes ripples away.</p>
      </details>
    </section>
  );
}

/** Three rings that drift outward, only once there is something to show. */
function RippleMark({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden>
      {[0, 1, 2].map((i) => (
        <circle
          key={i}
          cx="20"
          cy="20"
          r={6 + i * 6}
          fill="none"
          stroke="var(--mk-indigo)"
          strokeWidth="1.5"
          opacity={active ? 0.9 - i * 0.28 : 0.2}
          className={active ? "ct-ripple" : undefined}
          style={{ animationDelay: `${i * 0.6}s` }}
        />
      ))}
      <circle cx="20" cy="20" r="2.5" fill="var(--mk-indigo)" />
    </svg>
  );
}
