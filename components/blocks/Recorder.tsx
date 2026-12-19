"use client";

// Record video or audio in the browser, for a doc's video or audio block:
// your camera, your screen (with your microphone), or just your
// microphone. A live preview, a timer with a limit that keeps the file
// within the upload size, pause and resume, then a look at the take before
// using it or recording again.
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Check, Circle, Mic, MonitorUp, Pause, Play, RotateCcw, Square, X } from "lucide-react";
import { btn } from "@/components/app/ui";
import fixWebmDuration from "fix-webm-duration";

export type RecSource = "camera" | "screen" | "mic";

const LIMIT_S: Record<RecSource, number> = { camera: 15 * 60, screen: 15 * 60, mic: 30 * 60 };
const VIDEO_BPS = 1_500_000; // ~11 MB a minute: 15 minutes stays under 200 MB
const AUDIO_BPS = 128_000;

// Prefer MP4 (plays and seeks everywhere); fall back to WebM. If a take in
// one format won't play back on this device, the other is used from then on.
const VIDEO_TYPES = ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
const AUDIO_TYPES = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
const PREF_KEY = "collabrr:recordFormat";
const preferred = (): "mp4" | "webm" | null => {
  try {
    const v = localStorage.getItem(PREF_KEY);
    return v === "mp4" || v === "webm" ? v : null;
  } catch {
    return null;
  }
};
const pickType = (list: string[]) => {
  if (typeof MediaRecorder === "undefined") return "";
  const pref = preferred();
  const ordered = pref ? [...list.filter((t) => t.includes(pref)), ...list.filter((t) => !t.includes(pref))] : list;
  return ordered.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
};

/** Whether this browser can play the take back (a broken file shows 0:00 or nothing). */
function playable(blob: Blob, video: boolean): Promise<boolean> {
  return new Promise((resolve) => {
    const el = document.createElement(video ? "video" : "audio");
    const url = URL.createObjectURL(blob);
    const done = (ok: boolean) => {
      window.clearTimeout(t);
      el.removeAttribute("src");
      el.load();
      URL.revokeObjectURL(url);
      resolve(ok);
    };
    const t = window.setTimeout(() => done(false), 8000);
    el.preload = "auto";
    el.muted = true;
    el.onloadeddata = () => done(!video || (el as HTMLVideoElement).videoWidth > 0);
    el.onerror = () => done(false);
    el.src = url;
  });
}

export const canRecord = (source: RecSource) =>
  typeof window !== "undefined" &&
  typeof MediaRecorder !== "undefined" &&
  !!navigator.mediaDevices &&
  (source === "screen" ? typeof navigator.mediaDevices.getDisplayMedia === "function" : typeof navigator.mediaDevices.getUserMedia === "function");

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function permissionError(e: unknown, source: RecSource) {
  const name = (e as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "SecurityError")
    return source === "screen"
      ? "Screen sharing was blocked or cancelled. Allow it in the browser to record your screen."
      : `Access to your ${source === "camera" ? "camera and microphone" : "microphone"} was blocked. Allow it in the browser's site settings and try again.`;
  if (name === "NotFoundError" || name === "OverconstrainedError") return source === "camera" ? "No camera was found." : "No microphone was found.";
  if (name === "NotReadableError") return "The camera or microphone is in use by another app.";
  return "Recording couldn't start in this browser.";
}

export default function Recorder({
  source,
  onDone,
  onCancel,
}: {
  source: RecSource;
  /** The finished take, as a file ready to upload. */
  onDone: (file: File) => void;
  onCancel: () => void;
}) {
  const video = source !== "mic";
  const [phase, setPhase] = useState<"starting" | "ready" | "recording" | "paused" | "review" | "error">("starting");
  const [err, setErr] = useState<string | null>(null);
  const [secs, setSecs] = useState(0);
  const [take, setTake] = useState<{ url: string; file: File } | null>(null);
  const [level, setLevel] = useState(0);
  const stream = useRef<MediaStream | null>(null);
  const extra = useRef<MediaStream[]>([]);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const live = useRef<HTMLVideoElement>(null);
  const tick = useRef<number | undefined>(undefined);
  const audioCtx = useRef<AudioContext | null>(null);
  // One camera request at a time, kept while the recorder is open. React
  // starts effects twice in development; asking twice and stopping the
  // spare copy can cut off the shared camera and mic on some systems
  // (the take then records black and silent), so the second start reuses
  // the first request and nothing is released until the recorder closes.
  const pending = useRef<Promise<MediaStream> | null>(null);
  const releaseT = useRef<number | undefined>(undefined);
  const meterOn = useRef(false);
  const begun = useRef(false);
  // Only the latest start acts when the stream arrives (React's development
  // double start would otherwise set "ready" over a take already running).
  const gen = useRef(0);
  const busy = () => rec.current?.state === "recording" || rec.current?.state === "paused";
  // Recorded time (pauses left out), for the length written into WebM files.
  const clockAt = useRef({ started: 0, pausedAt: 0, paused: 0 });
  const [warn, setWarn] = useState<string | null>(null);

  const stopTracks = useCallback(() => {
    for (const x of [stream.current, ...extra.current]) x?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    extra.current = [];
    meterOn.current = false;
    void audioCtx.current?.close().catch(() => undefined);
    audioCtx.current = null;
  }, []);

  /** Ask for the camera, the screen (with the mic) or the mic. */
  const request = useCallback(async (): Promise<MediaStream> => {
    if (source === "camera")
      return navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: { echoCancellation: true, noiseSuppression: true } });
    if (source === "mic") return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    // At most 1080p: sharp enough to read, small enough to upload, and within
    // what video encoders take (a 5K screen at full size fails to record).
    let screen: MediaStream;
    try {
      screen = await navigator.mediaDevices.getDisplayMedia({ video: { width: { max: 1920 }, height: { max: 1080 }, frameRate: { ideal: 24, max: 30 } }, audio: true });
    } catch (e) {
      if ((e as { name?: string })?.name !== "TypeError" && (e as { name?: string })?.name !== "OverconstrainedError") throw e;
      screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    }
    extra.current.push(screen);
    // Your voice over the screen; carry on without it if the mic is refused.
    let mic: MediaStream | null = null;
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      extra.current.push(mic);
    } catch {
      /* no microphone: the screen (and its own sound) only */
    }
    const sources = [screen, mic].filter((x): x is MediaStream => !!x && x.getAudioTracks().length > 0);
    let audioTracks: MediaStreamTrack[] = [];
    if (sources.length > 1) {
      // Mix the screen's sound and the microphone into one track.
      const ctx = new AudioContext();
      audioCtx.current = ctx;
      const dest = ctx.createMediaStreamDestination();
      for (const src of sources) ctx.createMediaStreamSource(src).connect(dest);
      audioTracks = dest.stream.getAudioTracks();
    } else if (sources.length === 1) audioTracks = sources[0].getAudioTracks();
    // Stopping the share from the browser's own bar ends the take.
    screen.getVideoTracks()[0]?.addEventListener("ended", () => {
      if (rec.current && rec.current.state !== "inactive") rec.current.stop();
    });
    return new MediaStream([...screen.getVideoTracks(), ...audioTracks]);
  }, [source]);

  /** Show the stream live, with a mic level meter, and watch it keeps sending. */
  const attach = useCallback(
    (st: MediaStream) => {
      if (live.current && video && live.current.srcObject !== st) {
        live.current.srcObject = st;
        void live.current.play().catch(() => undefined);
      }
      for (const t of st.getTracks()) {
        const what = t.kind === "video" ? (source === "screen" ? "screen share" : "camera") : "microphone";
        t.onended = () => rec.current?.state === "recording" && setWarn(`Your ${what} stopped. Stop and record again.`);
        t.onmute = () => setWarn(`Your ${what} isn't sending anything right now. Check it isn't covered, muted or in use by another app.`);
        t.onunmute = () => setWarn(null);
      }
      if (st.getAudioTracks().length && !meterOn.current) {
        meterOn.current = true;
        const ctx = audioCtx.current ?? new AudioContext();
        audioCtx.current = ctx;
        const an = ctx.createAnalyser();
        an.fftSize = 256;
        ctx.createMediaStreamSource(new MediaStream(st.getAudioTracks())).connect(an);
        const buf = new Uint8Array(an.frequencyBinCount);
        const loop = () => {
          if (!audioCtx.current || !meterOn.current) return;
          an.getByteTimeDomainData(buf);
          let peak = 0;
          for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
          setLevel(Math.min(1, peak / 64));
          requestAnimationFrame(loop);
        };
        loop();
      }
    },
    [source, video],
  );

  const start = useCallback(async () => {
    const me = ++gen.current;
    if (busy()) return;
    setErr(null);
    setWarn(null);
    setPhase("starting");
    try {
      let st = stream.current;
      if (!st || !st.getTracks().some((t) => t.readyState === "live")) {
        pending.current ??= request().finally(() => {
          pending.current = null;
        });
        st = await pending.current;
        stream.current = st;
      }
      if (me !== gen.current) return;
      attach(st);
      if (busy()) return;
      setPhase("ready");
      // Screen recording starts at once: you've just picked what to share.
      if (source === "screen" && !begun.current) begin();
    } catch (e) {
      if (me !== gen.current) return;
      stopTracks();
      setErr(permissionError(e, source));
      setPhase("error");
    }
     
  }, [attach, request, source, stopTracks]);

  const begin = () => {
    const s = stream.current;
    if (!s || busy()) return;
    begun.current = true;
    const mimeType = pickType(video ? VIDEO_TYPES : AUDIO_TYPES);
    let r: MediaRecorder;
    try {
      r = new MediaRecorder(s, { ...(mimeType ? { mimeType } : {}), ...(video ? { videoBitsPerSecond: VIDEO_BPS, audioBitsPerSecond: AUDIO_BPS } : { audioBitsPerSecond: AUDIO_BPS }) });
    } catch {
      setErr("Recording isn't supported in this browser.");
      setPhase("error");
      return;
    }
    chunks.current = [];
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = async () => {
      window.clearInterval(tick.current);
      const type = (r.mimeType || mimeType || (video ? "video/webm" : "audio/webm")).split(";")[0];
      const c = clockAt.current;
      const ms = Math.max(0, performance.now() - c.started - c.paused - (c.pausedAt ? performance.now() - c.pausedAt : 0));
      let blob = new Blob(chunks.current, { type });
      // Browsers leave the length out of recorded WebM: without it players
      // show 0:00 and can't seek. Write it in.
      if (type.includes("webm")) blob = await fixWebmDuration(blob, ms, { logger: false }).catch(() => blob);
      const ext = type.includes("mp4") ? (video ? "mp4" : "m4a") : type.includes("ogg") ? "ogg" : video ? "webm" : "weba";
      const now = new Date();
      const stamp = `${now.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12: true })}`;
      const file = new File([blob], `${source === "screen" ? "Screen recording" : video ? "Video" : "Audio"} ${stamp}.${ext}`, { type });
      if (live.current) live.current.srcObject = null;
      stopTracks();
      // Check it plays here before offering it; if not, switch formats.
      if (!(await playable(blob, video))) {
        try {
          localStorage.setItem(PREF_KEY, type.includes("mp4") ? "webm" : "mp4");
        } catch {
          /* storage blocked: the next take tries the same format */
        }
        setErr("That recording didn't come out playable on this device. Record again; it will use a different format.");
        setPhase("error");
        return;
      }
      setTake({ url: URL.createObjectURL(blob), file });
      setPhase("review");
    };
    rec.current = r;
    clockAt.current = { started: performance.now(), pausedAt: 0, paused: 0 };
    r.start(1000);
    setSecs(0);
    setPhase("recording");
    window.clearInterval(tick.current);
    tick.current = window.setInterval(() => {
      if (rec.current?.state !== "recording") return;
      setSecs((n) => {
        const next = n + 1;
        if (next >= LIMIT_S[source]) rec.current?.stop();
        return next;
      });
    }, 1000);
  };

  useEffect(() => {
    window.clearTimeout(releaseT.current);
    void start();
    // Released a moment later, so React's second start (development) can
    // pick the same stream up instead of asking again.
    return () => {
      releaseT.current = window.setTimeout(() => {
        window.clearInterval(tick.current);
        if (rec.current && rec.current.state !== "inactive") {
          rec.current.onstop = null;
          rec.current.stop();
        }
        stopTracks();
      }, 0);
    };
  }, [start, stopTracks]);
  useEffect(
    () => () => {
      if (take) URL.revokeObjectURL(take.url);
    },
    [take],
  );

  const retake = () => {
    begun.current = false;
    if (take) URL.revokeObjectURL(take.url);
    setTake(null);
    setSecs(0);
    void start();
  };
  const left = LIMIT_S[source] - secs;
  const Icon = source === "camera" ? Camera : source === "screen" ? MonitorUp : Mic;

  return (
    <div className="space-y-2 rounded-[5px] border border-[var(--mk-ink)] bg-[var(--mk-paper)] p-3">
      <div className="flex items-center gap-2 text-[12.5px] font-semibold">
        <Icon className="h-4 w-4 text-[var(--mk-indigo)]" />
        {source === "camera" ? "Record with your camera" : source === "screen" ? "Record your screen" : "Record audio"}
        {(phase === "recording" || phase === "paused") && (
          <span className={`ml-2 inline-flex items-center gap-1 tabular-nums ${phase === "recording" ? "text-[#d92d20]" : "text-[var(--mk-ink-2)]"}`}>
            <Circle className={`h-2.5 w-2.5 ${phase === "recording" ? "animate-pulse fill-current" : ""}`} />
            {clock(secs)}
            {left <= 60 && <span className="font-normal text-[var(--mk-amber)]"> · {left}s left</span>}
          </span>
        )}
        <button type="button" onClick={onCancel} className="ml-auto grid h-7 w-7 place-items-center rounded-[4px] text-[var(--mk-ink-2)] hover:bg-white hover:text-[var(--mk-ink)]" aria-label="Cancel recording">
          <X className="h-4 w-4" />
        </button>
      </div>

      {phase === "error" ? (
        <div className="rounded-[4px] border border-[var(--mk-rule)] bg-white px-3 py-4 text-[13px]">
          <p className="text-[var(--mk-amber)]">{err}</p>
          <button type="button" onClick={() => void start()} className={`${btn.plain} mt-2 px-3 py-1.5 text-[12.5px]`}>
            <RotateCcw className="h-3.5 w-3.5" /> Try again
          </button>
        </div>
      ) : phase === "review" && take ? (
        video ? (
          // Its own element: the live preview's element still holds the camera
          // stream, which would win over the recording and play black.
          <video key="review" src={take.url} controls playsInline className="block aspect-video max-h-[50vh] w-full rounded-[4px] bg-black" />
        ) : (
          <audio key="review" src={take.url} controls className="block w-full" />
        )
      ) : video ? (
        <video key="live" ref={live} muted playsInline className={`block max-h-[50vh] w-full rounded-[4px] bg-black ${source === "camera" ? "-scale-x-100" : ""}`} />
      ) : (
        <div className="flex h-20 items-center justify-center gap-1 rounded-[4px] bg-white" aria-hidden>
          {Array.from({ length: 24 }, (_, i) => (
            <span key={i} className="w-1.5 rounded-full bg-[var(--mk-indigo)] transition-[height] duration-75" style={{ height: `${8 + level * 56 * (0.4 + 0.6 * Math.abs(Math.sin(i * 1.7)))}px`, opacity: phase === "recording" ? 1 : 0.35 }} />
          ))}
        </div>
      )}

      {video && phase !== "review" && phase !== "error" && (
        <div className="flex items-center gap-2 text-[11px] text-[var(--mk-ink-2)]">
          <Mic className="h-3 w-3" />
          <span className="h-1 w-24 overflow-hidden rounded-full bg-[var(--mk-rule)]">
            <span className="block h-full bg-[var(--mk-indigo)] transition-[width] duration-75" style={{ width: `${Math.round(level * 100)}%` }} />
          </span>
          {phase === "starting" && <span>Waiting for permission…</span>}
        </div>
      )}

      {warn && phase !== "review" && phase !== "error" && <p className="text-[12px] text-[var(--mk-amber)]">{warn}</p>}

      <div className="flex flex-wrap items-center gap-2">
        {phase === "ready" && (
          <button type="button" onClick={begin} className={`${btn.primary} px-3 py-1.5 text-[13px]`}>
            <Circle className="h-3.5 w-3.5 fill-current" /> Start recording
          </button>
        )}
        {(phase === "recording" || phase === "paused") && (
          <>
            <button type="button" onClick={() => rec.current?.stop()} className={`${btn.primary} px-3 py-1.5 text-[13px]`}>
              <Square className="h-3.5 w-3.5 fill-current" /> Stop
            </button>
            {phase === "recording" ? (
              <button
                type="button"
                onClick={() => {
                  rec.current?.pause();
                  clockAt.current.pausedAt = performance.now();
                  setPhase("paused");
                }}
                className={`${btn.plain} px-3 py-1.5 text-[13px]`}
              >
                <Pause className="h-3.5 w-3.5" /> Pause
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  rec.current?.resume();
                  const c = clockAt.current;
                  if (c.pausedAt) c.paused += performance.now() - c.pausedAt;
                  c.pausedAt = 0;
                  setPhase("recording");
                }}
                className={`${btn.plain} px-3 py-1.5 text-[13px]`}
              >
                <Play className="h-3.5 w-3.5" /> Resume
              </button>
            )}
          </>
        )}
        {phase === "review" && take && (
          <>
            <button type="button" onClick={() => onDone(take.file)} className={`${btn.primary} px-3 py-1.5 text-[13px]`}>
              <Check className="h-3.5 w-3.5" /> Use this
            </button>
            <button type="button" onClick={retake} className={`${btn.plain} px-3 py-1.5 text-[13px]`}>
              <RotateCcw className="h-3.5 w-3.5" /> Record again
            </button>
            <span className="text-[11.5px] text-[var(--mk-ink-2)]">
              {clock(secs)} · {(take.file.size / 1024 / 1024).toFixed(1)} MB
            </span>
          </>
        )}
        {phase === "ready" && <span className="text-[11.5px] text-[var(--mk-ink-2)]">Up to {LIMIT_S[source] / 60} minutes</span>}
      </div>
    </div>
  );
}
