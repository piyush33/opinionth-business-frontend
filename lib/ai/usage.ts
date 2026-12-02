"use client";

// AI usage and billing: an org's month (owners and admins), and every org's
// cost, billed amount and plan (platform admins).
import { readAuth } from "@/lib/ai/client";

export type UsageRow = { calls: number; tokens: number; images: number; billedUsd: number };
export type OrgUsage = {
  month: string;
  currency: "USD";
  plan: { monthlyAllowanceUsd: number | null; hardCap: boolean };
  totals: UsageRow;
  allowance: { usedUsd: number; remainingUsd: number; pct: number; overageUsd: number } | null;
  byFeature: (UsageRow & { feature: string })[];
  byMember: (UsageRow & { username: string | null })[];
  byDay: (UsageRow & { day: string })[];
};
export type Plan = { markup: number; monthlyAllowanceUsd: number | null; hardCap: boolean };
export type PlatformUsage = {
  month: string;
  costUsd: number;
  billedUsd: number;
  orgs: { orgId: number | null; name: string; plan: Plan; calls: number; costUsd: number; billedUsd: number; marginUsd: number; unpricedCalls: number }[];
};

export class UsageError extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const { token } = readAuth();
  const res = await fetch(`/nest-api${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const j = await res.json().catch(() => null);
    throw new UsageError(res.status, (Array.isArray(j?.message) ? j.message[0] : j?.message) || `HTTP ${res.status}`);
  }
  return res.json();
}

export const orgUsage = (month: string) => {
  const { orgId } = readAuth();
  return call<OrgUsage>(`/orgs/${orgId}/ai-usage?month=${month}`);
};
export const platformUsage = (month: string) => call<PlatformUsage>(`/admin/ai-usage?month=${month}`);
export const savePlan = (orgId: number, plan: Partial<Plan>) =>
  call<Plan & { orgId: number }>(`/admin/orgs/${orgId}/ai-plan`, { method: "PUT", body: JSON.stringify(plan) });

/** What each metered feature is called in the app. */
export const FEATURE_LABEL: Record<string, string> = {
  compose: "Write with AI",
  "artifact-draft": "Artifact drafts",
  summary: "Space summaries",
  suggestions: "Card suggestions",
  "space-ideas": "Space ideas",
  "chat-card": "Ask AI on a card",
  "chat-space": "Ask AI in a space",
  "chat-wide": "Ask AI across the workspace",
  "to-card": "Chat to card",
  decide: "Decision helper",
  "call-outcome": "Call outcomes",
  "converge-read": "Converge",
  "space-topic": "Space topics (automatic)",
};
export const featureLabel = (f: string) => FEATURE_LABEL[f] ?? f;

export const money = (usd: number) =>
  usd >= 100 ? `$${usd.toFixed(0)}` : usd >= 1 ? `$${usd.toFixed(2)}` : usd > 0 && usd < 0.01 ? "<$0.01" : `$${usd.toFixed(2)}`;
export const exactMoney = (usd: number) => `${usd < 0 ? "-" : ""}$${Math.abs(usd).toFixed(4)}`;

/** "2026-12" for now, and stepping months. */
export const thisMonth = () => new Date().toISOString().slice(0, 7);
export const stepMonth = (m: string, d: number) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1 + d, 1)).toISOString().slice(0, 7);
};
export const monthName = (m: string) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
