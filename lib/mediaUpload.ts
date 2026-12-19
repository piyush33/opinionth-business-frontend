"use client";

// Audio and video for hybrid docs go straight from the browser to storage:
// the server hands out a short-lived form (holding the file's type and the
// size limit), and the file is posted to it with progress.
import axios from "axios";
import { UPLOAD_ORIGIN } from "@/lib/api";

export const VIDEO_ACCEPT = "video/mp4,video/webm,video/quicktime";
export const AUDIO_ACCEPT = "audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/x-wav,audio/ogg,audio/webm";

/** The type to declare: browsers sometimes leave it blank or vague for audio. */
function typeOf(file: File): string {
  if (file.type) return file.type === "audio/mp3" ? "audio/mpeg" : file.type;
  const ext = file.name.split(".").pop()?.toLowerCase();
  return (
    { mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mov: "video/quicktime", mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg", oga: "audio/ogg" } as Record<string, string>
  )[ext ?? ""] ?? "";
}

export const isMediaFile = (f: File) => /^(video|audio)\//.test(typeOf(f));
export const mediaKind = (f: File): "video" | "audio" => (typeOf(f).startsWith("video/") ? "video" : "audio");

/** Upload one audio or video file; resolves with its public address. */
export async function uploadMedia(file: File, onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<string> {
  const contentType = typeOf(file);
  let ticket: { post: { url: string; fields: Record<string, string> }; url: string };
  try {
    ({ data: ticket } = await axios.post(`${UPLOAD_ORIGIN}/uploads/media`, { contentType, size: file.size }));
  } catch (e) {
    const msg = axios.isAxiosError(e) ? (e.response?.data as { message?: string } | undefined)?.message : null;
    if (axios.isAxiosError(e) && e.response?.status === 404) throw new Error("Audio and video uploads aren't available yet. Paste a link instead.");
    throw new Error(msg || "Couldn't start the upload. Try again.");
  }
  const form = new FormData();
  for (const [k, v] of Object.entries(ticket.post.fields)) form.append(k, v);
  form.append("file", file); // the file goes last
  // Plain XHR: progress events, and none of the app's auth headers go to storage.
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", ticket.post.url);
    xhr.upload.onprogress = (ev) => ev.lengthComputable && onProgress?.(ev.loaded / ev.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      // Storage says why in XML (<Code>AccessDenied</Code>, EntityTooLarge…).
      const code = /<Code>([^<]+)<\/Code>/.exec(xhr.responseText || "")?.[1] ?? `HTTP ${xhr.status}`;
      reject(
        new Error(
          code === "EntityTooLarge"
            ? "That file is bigger than the upload limit."
            : code === "AccessDenied"
              ? "Storage refused the upload (AccessDenied). Your recording is kept; retry once the fix is live."
              : `The upload didn't finish (${code}). Try again.`,
        ),
      );
    };
    xhr.onerror = () => reject(new Error("The upload didn't finish. Check your connection and try again."));
    xhr.onabort = () => reject(new DOMException("Aborted", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(form);
  });
  onProgress?.(1);
  return ticket.url;
}

/**
 * A still from a video file (about a second in), as a JPEG, to show while
 * the video loads. Null when the browser can't read a frame.
 */
export function posterOf(file: Blob): Promise<File | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(file);
    let settled = false;
    const done = (f: File | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(t);
      v.removeAttribute("src");
      v.load();
      URL.revokeObjectURL(url);
      resolve(f);
    };
    const t = window.setTimeout(() => done(null), 10_000);
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.onloadedmetadata = () => {
      const d = Number.isFinite(v.duration) ? v.duration : 1;
      v.currentTime = Math.min(1, d / 4);
    };
    v.onseeked = () => {
      if (!v.videoWidth) return done(null);
      const w = Math.min(960, v.videoWidth);
      const h = Math.round((v.videoHeight / v.videoWidth) * w);
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      c.getContext("2d")?.drawImage(v, 0, 0, w, h);
      c.toBlob((b) => done(b ? new File([b], "poster.jpg", { type: "image/jpeg" }) : null), "image/jpeg", 0.8);
    };
    v.onerror = () => done(null);
    v.src = url;
  });
}
