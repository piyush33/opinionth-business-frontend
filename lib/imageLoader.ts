"use client";

// next/image loader: uploaded images come through the media CDN (see
// mediaUrl in lib/api). Images aren't resized, so the width only tags the
// address (the CDN ignores it); other addresses pass through unchanged.
import { mediaUrl } from "@/lib/api";

export default function imageLoader({ src, width }: { src: string; width: number }) {
  const url = mediaUrl(src);
  return url !== src ? `${url}?w=${width}` : src;
}
