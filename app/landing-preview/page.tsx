// Preview of the new landing page. Not indexed; it replaces "/" at launch.
import type { Metadata } from "next";
import LandingV2 from "@/components/marketing/v2/LandingV2";

export const metadata: Metadata = {
  title: "Collabrr · Where your team's core thinking shapes direction",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <LandingV2 />;
}
