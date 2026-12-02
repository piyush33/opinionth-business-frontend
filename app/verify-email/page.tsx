"use client";

// The link from the confirmation email lands here.
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AccountApi, apiError } from "@/utils/api";
import { PixelLabel, Window, btn } from "@/components/app/ui";

function Verify() {
  const token = useSearchParams().get("token") ?? "";
  const [state, setState] = useState<{ ok: boolean; msg: string } | null>(null);
  useEffect(() => {
    if (!token) return setState({ ok: false, msg: "This link is missing its code." });
    AccountApi.verify(token)
      .then((r) => setState({ ok: true, msg: `${r.data.email} is confirmed.` }))
      .catch((e) => setState({ ok: false, msg: apiError(e, "This link is invalid or has expired.") }));
  }, [token]);
  return (
    <div className="mk-grid flex min-h-screen items-center justify-center bg-[var(--mk-paper)] p-6">
      <Window title="account://confirm-email" className="w-full max-w-md">
        <div className="space-y-3 p-6">
          <PixelLabel>Email</PixelLabel>
          <h1 className="mk-display text-[1.6rem]">{!state ? "Confirming…" : state.ok ? "Email confirmed" : "Couldn't confirm"}</h1>
          {state && <p className="text-[14px] tracking-tight text-[var(--mk-ink-2)]">{state.msg}</p>}
          {state && (
            <Link href={state.ok ? "/select-org" : "/login"} className={`${btn.primary} inline-flex px-4 py-2 text-[14px]`}>
              {state.ok ? "Continue" : "Go to sign in"}
            </Link>
          )}
        </div>
      </Window>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Verify />
    </Suspense>
  );
}
