"use client";

// Book a demo, kept as short as it can be: a name and a work email, and an
// optional line on what they'd like to see. Saved to the backend's public
// leads endpoint with source "collabrr.io · demo".
import { useState } from "react";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";

const field =
  "w-full rounded-[4px] border border-[var(--mk-ink)] bg-white px-3.5 py-3 text-[16px] tracking-tight text-[var(--mk-ink)] placeholder:text-[#9a9db3] transition-shadow focus:outline-none focus:shadow-[3px_3px_0_var(--mk-indigo)]";
const label = "mk-pixel mb-1.5 block text-[10px] text-[var(--mk-ink)]";
const FAIL = "That didn't go through. Try again in a minute.";

export default function DemoForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? "").trim();
    const email = String(f.get("email") ?? "").trim();
    if (!name) return setError("Add your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return setError("Add a valid work email.");
    setState("sending");
    try {
      const res = await fetch("/nest-api/public/design-partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          decision: f.get("decision"),
          website: f.get("website"),
          source: "collabrr.io · demo",
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error((Array.isArray(j?.message) ? j.message[0] : j?.message) || FAIL);
      }
      setState("sent");
    } catch (err) {
      setState("idle");
      setError(err instanceof Error ? err.message : FAIL);
    }
  };

  if (state === "sent") {
    return (
      <div className="mk-hard flex flex-col items-start gap-3 rounded-[6px] bg-white p-6 sm:p-8" role="status">
        <CheckCircle2 className="h-8 w-8 text-[var(--mk-green)]" />
        <h2 className="mk-display text-3xl">Thanks. We&apos;ll be in touch.</h2>
        <p className="max-w-md text-[15px] leading-relaxed text-[var(--mk-ink-2)]">We&apos;ll email you to find a time.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mk-hard relative grid gap-4 rounded-[6px] bg-white p-5 sm:p-7" noValidate>
      <div>
        <label htmlFor="demo-name" className={label}>
          Name
        </label>
        <input id="demo-name" name="name" required autoComplete="name" className={field} />
      </div>
      <div>
        <label htmlFor="demo-email" className={label}>
          Work email
        </label>
        <input id="demo-email" name="email" type="email" required autoComplete="email" inputMode="email" className={field} />
      </div>
      <div>
        <label htmlFor="demo-decision" className={label}>
          What should we show you? <span className="text-[var(--mk-ink-2)]">· optional</span>
        </label>
        <input id="demo-decision" name="decision" placeholder="e.g. a decision your team is stuck on" className={field} />
      </div>
      {/* Honeypot: hidden from people, filled by bots */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="demo-website">Website</label>
        <input id="demo-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {error && (
        <p className="text-sm font-medium text-[var(--mk-amber)]" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={state === "sending"}
        className="mk-btn mt-1 inline-flex items-center justify-center gap-2 rounded-[4px] bg-[var(--mk-indigo)] px-5 py-3.5 text-[16px] font-semibold tracking-tight text-white disabled:opacity-70"
      >
        {state === "sending" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Book a demo
        {state === "sending" ? null : <ArrowRight className="h-4 w-4" />}
      </button>
      <p className="text-center text-[13px] text-[var(--mk-ink-2)]">We only use this to contact you about Collabrr.</p>
    </form>
  );
}
