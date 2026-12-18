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
