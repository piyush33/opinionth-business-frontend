"use client";

// The logo, awake: its pixel eyes follow the pointer, it blinks now and then,
// and a click makes it hop and say something.
import { useEffect, useRef, useState } from "react";
import { LOGO_PALETTE, LOGO_ROWS, runs } from "./Bitmap";
import { sound } from "./Sound";

// Eyes are the white pixels in rows 12–15; the mouth (rows 16–17) stays put.
const EYE_ROWS = [12, 13, 14, 15];
const BODY = LOGO_ROWS.map((r, y) => (EYE_ROWS.includes(y) ? r.replace(/w/g, "c") : r));
const EYES = LOGO_ROWS.flatMap((r, y) => (EYE_ROWS.includes(y) ? [...r].flatMap((ch, x) => (ch === "w" ? [[x, y] as const] : [])) : []));

const LINES = ["hi!", "63 replies?!", "where should this live?", "think async", "no 6 a.m. calls", "@142 says hi"];

export default function Mascot({ className = "", title = "Collabrr" }: { className?: string; title?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [eye, setEye] = useState<[number, number]>([0, 0]);
  const [blink, setBlink] = useState(false);
  const [say, setSay] = useState<string | null>(null);
  const [hop, setHop] = useState(0);
  const n = useRef(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height * 0.5);
      const nx = Math.abs(dx) > r.width * 0.25 ? Math.sign(dx) : 0;
      const ny = Math.abs(dy) > r.height * 0.3 ? Math.sign(dy) : 0;
      setEye((p) => (p[0] === nx && p[1] === ny ? p : [nx, ny]));
    };
    window.addEventListener("pointermove", move, { passive: true });
    let t = 0;
    const loop = () => {
      t = window.setTimeout(
        () => {
          setBlink(true);
          window.setTimeout(() => setBlink(false), 140);
          loop();
        },
        2200 + Math.random() * 4200,
      );
    };
    loop();
    return () => {
      window.removeEventListener("pointermove", move);
      window.clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    if (!say) return;
    const t = window.setTimeout(() => setSay(null), 1900);
    return () => window.clearTimeout(t);
  }, [say]);

  return (
    <button
      ref={ref}
      type="button"
      aria-label={`${title}. Say hi`}
      onClick={() => {
        setHop((h) => h + 1);
        setSay(LINES[n.current++ % LINES.length]);
        sound.chirp();
      }}
      className={`mk-mascot group relative block cursor-pointer ${className}`}
    >
      <span key={hop} className={`block ${hop ? "mk-hop-once" : ""}`}>
        <svg viewBox="0 0 40 28" className="block w-full overflow-visible transition-transform duration-200 group-hover:scale-[1.04]" shapeRendering="crispEdges" aria-hidden>
          {runs(BODY, LOGO_PALETTE).map((r, i) => (
            <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
          ))}
          <g style={{ transform: `translate(${eye[0]}px, ${eye[1]}px)` }}>
            <g className="mk-eyes" style={{ transform: blink ? "scaleY(0.2)" : undefined }}>
              {EYES.map(([x, y]) => (
                <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={LOGO_PALETTE.w} />
              ))}
            </g>
          </g>
        </svg>
      </span>
      {say && (
        <span
          key={say}
          className="mk-say pointer-events-none absolute -top-3 left-1/2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-[4px] border border-[var(--mk-ink)] bg-white px-2 py-1 text-[12px] font-semibold tracking-tight text-[var(--mk-ink)] shadow-[2px_2px_0_var(--mk-ink)]"
        >
          {say}
        </span>
      )}
    </button>
  );
}
