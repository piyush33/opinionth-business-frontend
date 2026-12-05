// sitemap.xml: the public pages Google should index.
import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://collabrr.io/", lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
    { url: "https://collabrr.io/terms", lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
    { url: "https://collabrr.io/privacy-policy", lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
  ];
}
