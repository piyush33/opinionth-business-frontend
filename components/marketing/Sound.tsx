"use client";

// The page's soundtrack, made live with Web Audio (no files): a slow pad in
// D major at 84 bpm, the key and tempo of the product film, with plucks that
// drift in and out through a soft delay. On top, the page plays itself: the
// thread rings a bell at each section it reaches (climbing the pentatonic
// scale), cards pop as they appear, links glide, decisions chime.
// Off by default; only a click turns it on. The choice is remembered.
import { useEffect, useState } from "react";

type Engine = { ac: AudioContext; master: GainNode; music: GainNode; fx: GainNode; timer: number; beat: number; next: number };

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
  master.connect(comp).connect(ac.destination);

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
  return { ac, master, music, fx, timer: 0, beat: 0, next: 0 };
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
  subscribe(f: (v: boolean) => void) {
    subs.add(f);
    return () => void subs.delete(f);
  },
  async enable() {
    if (!E) E = build();
    await E.ac.resume();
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
    save(true);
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
      window.setTimeout(() => !on && ac.suspend(), 1500);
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

/** The sound switch, bottom right, with a one-time hint. */
export function SoundToggle() {
  const [v, setV] = useState(false);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    const off = sound.subscribe(setV);
    // The thread plays a note at each section it reaches, and a chord at the end.
    const st = (e: Event) => sound.station((e as CustomEvent<{ i: number }>).detail.i);
    const end = () => sound.chime();
    window.addEventListener("mk:station", st);
    window.addEventListener("mk:end", end);
    let pref: string | null = null;
    try {
      pref = localStorage.getItem(KEY);
    } catch {}
    // Browsers need a gesture before audio: if they chose sound last time,
    // the first click or key anywhere brings it back.
    const resume = () => {
      if (!sound.on) void sound.enable();
    };
    if (pref === "1") {
      window.addEventListener("pointerdown", resume, { once: true });
      window.addEventListener("keydown", resume, { once: true });
    }
    let t = 0;
    let t2 = 0;
    if (pref === null) {
      t = window.setTimeout(() => setHint(true), 4000);
      t2 = window.setTimeout(() => setHint(false), 13000);
    }
    return () => {
      off();
      window.removeEventListener("mk:station", st);
      window.removeEventListener("mk:end", end);
      window.clearTimeout(t);
      window.clearTimeout(t2);
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
    };
  }, []);

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2">
      {hint && !v && (
        <span className="mk-fade hidden rounded-[4px] border border-[var(--mk-ink)] bg-[var(--mk-indigo)] px-2.5 py-1.5 text-[12.5px] shadow-[2px_2px_0_var(--mk-ink)] font-medium tracking-tight text-white sm:block">
          Turn on sound: the page plays as you scroll
        </span>
      )}
      <button
        type="button"
        aria-pressed={v}
        onClick={() => {
          setHint(false);
          if (sound.on) sound.disable();
          else void sound.enable();
        }}
        className="mk-btn flex items-center gap-2 rounded-[4px] bg-white px-3 py-2 text-[13px] font-semibold tracking-tight text-[var(--mk-ink)]"
      >
        <span aria-hidden className={`mk-eq flex h-3.5 items-end gap-[2px] ${v ? "is-on" : ""}`}>
          {[0, 1, 2, 3].map((i) => (
            <i key={i} className="block w-[3px] bg-[var(--mk-indigo)]" style={{ ["--i" as string]: i }} />
          ))}
        </span>
        {v ? "Sound on" : "Sound off"}
      </button>
    </div>
  );
}
