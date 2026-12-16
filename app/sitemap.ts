// sitemap.xml: the public pages Google should index.
import type { MetadataRoute } from "next";
import { THINKING } from "@/components/marketing/v2/thinking";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://collabrr.io/", lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
    { url: "https://collabrr.io/demo", lastModified: new Date(), changeFrequency: "monthly", priority: 0.6 },
    { url: "https://collabrr.io/thinking", lastModified: new Date(), changeFrequency: "weekly", priority: 0.8 },
    ...THINKING.map((t) => ({
      url: `https://collabrr.io/thinking/${t.slug}`,
      lastModified: new Date(`${t.essay.date}T00:00:00Z`),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
