// app/page.tsx: the collabrr.io marketing site.
// Invite links (/?t=…) and org links (/?org=…) still go straight to sign-in.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Silkscreen } from "next/font/google";
import LandingV2 from "@/components/marketing/v2/LandingV2";

// Inter (from the root layout) is the typeface; this pixel face is only
// for small labels, the site's nod to 1960s-70s bitmap screens.
const pixel = Silkscreen({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-pixel",
});

export const metadata: Metadata = {
  // One address for the site: www.collabrr.io and collabrr.io both serve it,
  // so tell search engines which one is canonical.
  alternates: { canonical: "https://collabrr.io/" },
  applicationName: "Collabrr",
  title: "Collabrr · Where your team's core thinking shapes direction, with AI",
  description:
    "Live documentation, crafted as a linked conversation in-place, on a social whiteboard. Questions, claims, evidence, risks and decisions as linked cards, with AI at the point of action and every decision traced back to its why.",
  openGraph: {
    title: "Collabrr · Where your team's core thinking shapes direction, with AI",
    description:
      "Live documentation as a linked conversation, on a social whiteboard. Thinking in overlap, with AI.",
    url: "https://collabrr.io",
    siteName: "Collabrr",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Collabrr · Where your team's core thinking shapes direction, with AI",
    description:
      "Live documentation as a linked conversation, on a social whiteboard. Thinking in overlap, with AI.",
  },
};

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://collabrr.io/#organization",
      name: "Collabrr",
      url: "https://collabrr.io/",
      logo: "https://collabrr.io/icon.png",
      sameAs: ["https://medium.com/@blue___gene"],
    },
    {
      "@type": "WebSite",
      "@id": "https://collabrr.io/#website",
      name: "Collabrr",
      url: "https://collabrr.io/",
      publisher: { "@id": "https://collabrr.io/#organization" },
    },
    {
      "@type": "SoftwareApplication",
      name: "Collabrr",
      url: "https://collabrr.io/",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description:
        "Live documentation, crafted as a linked conversation on a social whiteboard. Teams think through complex decisions together, with AI, as linked cards: questions, claims, evidence, risks and decisions.",
      publisher: { "@id": "https://collabrr.io/#organization" },
    },
  ],
};

export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = (await searchParams) ?? {};
  const t = typeof sp.t === "string" ? sp.t : undefined;
  const org = typeof sp.org === "string" ? sp.org : undefined;
  if (t || org) {
    const q = new URLSearchParams();
    if (t) q.set("t", t);
    if (org) q.set("org", org);
    redirect(`/login?${q.toString()}`);
  }

  return (
    <div className={pixel.variable}>
      <script
        type="application/ld+json"
        // Structured data so search engines know this is the official site,
        // with its name, logo and profiles.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <LandingV2 />
    </div>
  );
}
