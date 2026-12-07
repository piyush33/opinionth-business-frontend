"use client";

// The page's soundtrack, made live with Web Audio (no files): a slow pad in
// D major at 84 bpm, the key and tempo of the product film, with plucks that
// drift in and out through a soft delay. On top, the page plays itself: the
// thread rings a bell at each section it reaches (climbing the pentatonic
// scale), cards pop as they appear, links glide, decisions chime.
// On by default (browsers start audio at the visitor's first click or key);
// the speaker button mutes it, and the choice is remembered.
import { useEffect, useRef, useState } from "react";

type Engine = { ac: AudioContext; master: GainNode; music: GainNode; fx: GainNode; an: AnalyserNode; timer: number; beat: number; next: number };

let E: Engine | null = null;
let on = false;
const subs = new Set<(v: boolean) => void>();
const KEY = "mk-sound";

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const PENT = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88];
// D, Bm, G, A: two bars each.
const CHORDS = [
  [50, 54, 57, 62],
  [47, 50, 54, 59],
  [43, 47, 50, 55],
  [45, 49, 52, 57],
];
const BEAT = 60 / 84;

function build(): Engine {
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ac = new AC();
  const master = ac.createGain();
  master.gain.value = 0;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3;
  // The analyser lets the speaker icon dance to what's actually playing.
  const an = ac.createAnalyser();
  an.fftSize = 64;
  an.smoothingTimeConstant = 0.75;
  master.connect(comp).connect(an).connect(ac.destination);
  ac.onstatechange = () => emit();

  // A soft dotted-eighth delay: the room the notes ring in.
  const fx = ac.createGain();
  const delay = ac.createDelay(1.5);
  delay.delayTime.value = BEAT * 0.75;
  const fb = ac.createGain();
  fb.gain.value = 0.38;
  const tone = ac.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 2600;
  const wet = ac.createGain();
  wet.gain.value = 0.42;
  fx.connect(master);
  fx.connect(delay);
  delay.connect(tone).connect(fb).connect(delay);
  tone.connect(wet).connect(master);

  const music = ac.createGain();
  music.gain.value = 0.85;
  music.connect(master);
  return { ac, master, music, fx, an, timer: 0, beat: 0, next: 0 };
}

function voice(
  freq: number,
  t: number,
  dur: number,
  { type = "sine" as OscillatorType, gain = 0.08, attack = 0.005, dest = E!.fx, glideTo = 0 } = {},
) {
  const { ac } = E!;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur * 0.4);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function bell(m: number, t: number, gain = 0.1) {
  voice(hz(m), t, 1.8, { gain });
  voice(hz(m) * 2, t, 0.9, { gain: gain * 0.3 });
  voice(hz(m) * 3.01, t, 0.45, { gain: gain * 0.12 });
}

function pad(chord: number[], t: number, dur: number) {
  const { ac, music } = E!;
  const lp = ac.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(700, t);
  lp.frequency.linearRampToValueAtTime(1100, t + dur / 2);
  lp.frequency.linearRampToValueAtTime(700, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(1, t + 1.6);
  g.gain.setValueAtTime(1, t + dur - 0.4);
  g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.6);
  lp.connect(g).connect(music);
  for (const m of chord) {
    for (const [type, det] of [
      ["triangle", -6],
      ["sawtooth", 7],
    ] as const) {
      const o = ac.createOscillator();
      const og = ac.createGain();
      o.type = type;
      o.frequency.value = hz(m);
      o.detune.value = det;
      og.gain.value = type === "sawtooth" ? 0.007 : 0.016;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + dur + 1.8);
    }
  }
  // Root, an octave down, soft.
  voice(hz(chord[0] - 12), t, dur + 0.8, { gain: 0.05, attack: 0.4, dest: music });
}

function schedule() {
  if (!E) return;
  const { ac } = E;
  while (E.next < ac.currentTime + 0.25) {
    const t = E.next;
    const b = E.beat;
    if (b % 8 === 0) pad(CHORDS[(b / 8) % 4], t, BEAT * 8);
    // Plucks on eighth notes, sparse, from the chord's scale; more after the first pass.
    const p = b < 32 ? 0.22 : 0.34;
    for (const half of [0, 0.5]) {
      if (Math.random() < p) {
        const m = PENT[2 + Math.floor(Math.random() * 7)];
        voice(hz(m), t + half * BEAT, 1.1, { gain: 0.03, type: "triangle" });
      }
    }
    E.beat++;
    E.next += BEAT;
  }
}

const emit = () => subs.forEach((f) => f(on));
const save = (v: boolean) => {
  try {
    localStorage.setItem(KEY, v ? "1" : "0");
  } catch {}
};

export const sound = {
  get on() {
    return on;
  },
  /** On, and the browser is actually letting it play. */
  get playing() {
    return on && E?.ac.state === "running";
  },
  subscribe(f: (v: boolean) => void) {
    subs.add(f);
    return () => void subs.delete(f);
  },
  /** Current loudness by band, 0–1, for the icon. */
  levels(out: Float32Array) {
    if (!E || !sound.playing) return out.fill(0);
    const d = new Uint8Array(E.an.frequencyBinCount);
    E.an.getByteFrequencyData(d);
    const bins = [1, 2, 4, 6, 9];
    for (let i = 0; i < out.length; i++) out[i] = d[bins[i % bins.length]] / 255;
    return out;
  },
  enable(remember = true) {
    if (!E) E = build();
    // Without a gesture this stays suspended; the first click resumes it.
    void E.ac.resume().catch(() => {});
    if (on) return;
    on = true;
    const t = E.ac.currentTime;
    E.master.gain.cancelScheduledValues(t);
    E.master.gain.setTargetAtTime(0.75, t, 0.7);
    E.beat = 0;
    E.next = t + 0.1;
    window.clearInterval(E.timer);
    E.timer = window.setInterval(schedule, 50);
    schedule();
    bell(74, t + 0.05, 0.08);
    bell(81, t + 0.2, 0.06);
    if (remember) save(true);
    emit();
  },
  disable() {
    on = false;
    if (E) {
      const t = E.ac.currentTime;
      E.master.gain.cancelScheduledValues(t);
      E.master.gain.setTargetAtTime(0, t, 0.25);
      window.clearInterval(E.timer);
      const ac = E.ac;
      window.setTimeout(() => !on && void ac.suspend(), 1500);
    }
    save(false);
    emit();
  },
  /** The thread reached section `i`. */
  station(i: number) {
    if (!on || !E) return;
    bell(PENT[Math.min(i, PENT.length - 1)], E.ac.currentTime + 0.01, 0.11);
  },
  /** A card appears. */
  pop() {
    if (!on || !E) return;
    const t = E.ac.currentTime + 0.01;
    voice(880, t, 0.14, { type: "triangle", gain: 0.05 });
    voice(1320, t + 0.04, 0.12, { gain: 0.03 });
  },
  /** A link arrives at the card it cites. */
  link() {
    if (!on || !E) return;
    const t = E.ac.currentTime + 0.01;
    voice(523, t, 0.35, { type: "sine", gain: 0.05, glideTo: 1046 });
    bell(86, t + 0.12, 0.05);
  },
  /** A decision, or the end of the thread. */
  chime() {
    if (!on || !E) return;
    const t = E.ac.currentTime + 0.02;
    [74, 78, 81, 86].forEach((m, i) => bell(m, t + i * 0.09, 0.08));
  },
  /** The mascot says hi. */
  chirp() {
    if (!on || !E) return;
    const t = E.ac.currentTime + 0.01;
    voice(900, t, 0.09, { type: "square", gain: 0.02, glideTo: 1500 });
    voice(1500, t + 0.1, 0.12, { type: "square", gain: 0.018, glideTo: 1100 });
  },
};

/** The speaker, bottom right: its bars dance to the music; click to mute. */
export function SoundToggle() {
  const [v, setV] = useState(false);
  const [live, setLive] = useState(false);
  const [hint, setHint] = useState(false);
  const [bump, setBump] = useState(0);
  const bars = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const sync = () => {
      setV(sound.on);
      setLive(sound.playing);
    };
    const off = sound.subscribe(sync);
    // The thread plays a note at each section it reaches, and a chord at the end.
    const st = (e: Event) => sound.station((e as CustomEvent<{ i: number }>).detail.i);
    const end = () => sound.chime();
    window.addEventListener("mk:station", st);
    window.addEventListener("mk:end", end);

    let pref: string | null = null;
    try {
      pref = localStorage.getItem(KEY);
    } catch {}
    // On unless they muted it last time. Browsers hold audio until the first
    // click or key; any one, anywhere, starts the music.
    const wake = () => {
      if (sound.on) sound.enable(false);
      sync();
    };
    if (pref !== "0") {
      sound.enable(false);
      for (const ev of ["pointerdown", "keydown", "touchend"]) window.addEventListener(ev, wake, { once: true, capture: true });
    }
    sync();
    const t1 = window.setTimeout(() => setHint(true), 2500);
    const t2 = window.setTimeout(() => setHint(false), 11000);
    return () => {
      off();
      window.removeEventListener("mk:station", st);
      window.removeEventListener("mk:end", end);
      for (const ev of ["pointerdown", "keydown", "touchend"]) window.removeEventListener(ev, wake, { capture: true });
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  // Bars follow the analyser while playing; otherwise CSS idles them.
  useEffect(() => {
    if (!live) {
      bars.current.forEach((b) => b && (b.style.transform = ""));
      return;
    }
    const lv = new Float32Array(5);
    let raf = 0;
    const tick = () => {
      sound.levels(lv);
      bars.current.forEach((b, i) => {
        if (!b) return;
        const h = 3 + Math.round((lv[i] * 13) / 2) * 2; // pixel steps, 3–16px
        // Scaled, not resized: no layout, so the music never costs a scroll frame.
        b.style.transform = `scaleY(${(h / 16).toFixed(3)})`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live]);

  const label = !v ? "Sound off" : live ? "Sound on" : "Sound on · click anywhere to start";
  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2">
      {hint && !live && (
        <span className="mk-fade hidden rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo)] px-2.5 py-1.5 text-[12.5px] font-medium tracking-tight text-white shadow-[2px_2px_0_var(--mk-ink)] sm:block">
          {v ? "♪ Click anywhere and the page plays as you scroll" : "♪ Turn on sound: the page plays as you scroll"}
        </span>
      )}
      <button
        type="button"
        aria-pressed={v}
        aria-label={v ? "Mute sound" : "Turn sound on"}
        title={label}
        onClick={(e) => {
          e.stopPropagation();
          setHint(false);
          setBump((b) => b + 1);
          if (sound.on && sound.playing) sound.disable();
          else sound.enable();
        }}
        className="mk-btn mk-speaker group relative grid h-11 w-11 place-items-center rounded-[6px] bg-white text-[var(--mk-ink)]"
        data-state={!v ? "off" : live ? "live" : "wait"}
      >
        <span key={bump} className={`flex items-center gap-[3px] ${bump ? "mk-squish" : ""}`} aria-hidden>
          {/* A pixel speaker… */}
          <svg viewBox="0 0 7 9" className="h-[18px] w-[14px]" shapeRendering="crispEdges">
            <rect x="0" y="3" width="2" height="3" fill="currentColor" />
            <rect x="2" y="2" width="1" height="5" fill="currentColor" />
            <rect x="3" y="1" width="1" height="7" fill="currentColor" />
            <rect x="4" y="0" width="1" height="9" fill="currentColor" />
          </svg>
          {/* …and its sound, as bars */}
          {!v && (
            <svg viewBox="0 0 5 5" className="h-[12px] w-[12px] text-[var(--mk-ink-2)]" shapeRendering="crispEdges">
              {[0, 1, 2, 3, 4].map((k) => (
                <g key={k}>
                  <rect x={k} y={k} width="1" height="1" fill="currentColor" />
                  <rect x={4 - k} y={k} width="1" height="1" fill="currentColor" />
                </g>
              ))}
            </svg>
          )}
          <span className={`h-[18px] items-center gap-[2px] ${v ? "flex" : "hidden"}`}>
            {[0, 1, 2, 3, 4].map((i) => (
              <i key={i} ref={(el) => void (bars.current[i] = el)} className="mk-sbar block w-[3px] bg-[var(--mk-indigo)]" style={{ ["--i" as string]: i }} />
            ))}
          </span>
        </span>
        <span className="pointer-events-none absolute bottom-full right-0 mb-2 hidden whitespace-nowrap rounded-[4px] bg-[var(--mk-ink)] px-2 py-1 text-[11.5px] font-medium tracking-tight text-white group-hover:block">
          {label}
        </span>
      </button>
    </div>
  );
}
