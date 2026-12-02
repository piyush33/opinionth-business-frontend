// A shared artifact: read-only, no sign-in. The author turns the link on and
// off from the card or the Artifacts modal; a turned-off link shows a notice.
import type { Metadata } from "next";
import SharedArtifact from "./SharedArtifact";
import { API_ORIGIN } from "@/lib/api";

const API = API_ORIGIN;

async function load(token: string) {
  try {
    const res = await fetch(`${API}/public/artifacts/${encodeURIComponent(token)}`, { cache: "no-store" });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const a = await load(token);
  const title = a?.title ? `${a.title} · Collabrr` : "Shared artifact · Collabrr";
  return {
    title,
    description: a?.description || "An artifact shared from Collabrr.",
    robots: { index: false, follow: false },
    openGraph: { title, description: a?.description || undefined, images: a?.image ? [a.image] : undefined },
  };
}

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <SharedArtifact token={token} initial={await load(token)} />;
}
