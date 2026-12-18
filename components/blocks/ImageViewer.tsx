"use client";

// A doc's pictures, full screen: zoom in and out (buttons, wheel, pinch,
// double-click, + and -), drag to pan when zoomed, and step between the
// doc's images with the arrows. Esc closes.
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Maximize, Minus, Plus, X } from "lucide-react";

export type ViewerImage = { url: string; caption?: string };

const MIN = 1;
const MAX = 6;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

export default function ImageViewer({
  images,
  index,
  onIndex,
  onClose,
}: {
  images: ViewerImage[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; scale: number } | null>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const img = images[index];
  const many = images.length > 1;

  const reset = useCallback(() => {
    setScale(1);
    setPos({ x: 0, y: 0 });
  }, []);
  useEffect(reset, [index, reset]);

  /** Zoom to `next`, keeping the point under (cx, cy) (stage coordinates from centre) still. */
  const zoomTo = useCallback((next: number, cx = 0, cy = 0) => {
    setScale((prev) => {
      const s = clamp(next, MIN, MAX);
      setPos((p) => (s === 1 ? { x: 0, y: 0 } : { x: cx - ((cx - p.x) * s) / prev, y: cy - ((cy - p.y) * s) / prev }));
      return s;
    });
  }, []);
  const step = useCallback((d: -1 | 1) => many && onIndex((index + d + images.length) % images.length), [many, index, images.length, onIndex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "+" || e.key === "=") zoomTo(scale * 1.4);
      else if (e.key === "-" || e.key === "_") zoomTo(scale / 1.4);
      else if (e.key === "0") reset();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose, reset, scale, step, zoomTo]);

  // Wheel zoom needs a non-passive listener to stop the page scrolling.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025));
      zoomTo(scale * factor, e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [scale, zoomTo]);

  const local = (e: { clientX: number; clientY: number }) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
  };

  if (!img) return null;
  const btn = "grid h-9 w-9 place-items-center rounded-[4px] text-white hover:bg-white/15 disabled:opacity-30";

  return createPortal(
    <div className="fixed inset-0 z-[120] flex flex-col bg-[#0d0e18]/95 text-white" role="dialog" aria-modal aria-label="Image viewer">
      <div className="flex items-center gap-1 px-3 py-2">
        <span className="min-w-0 flex-1 truncate text-[13px] text-white/80">
          {many ? `${index + 1} / ${images.length}` : ""}
          {img.caption ? `${many ? " · " : ""}${img.caption}` : ""}
        </span>
        <button type="button" className={btn} onClick={() => zoomTo(scale / 1.4)} disabled={scale <= MIN} aria-label="Zoom out" title="Zoom out (−)">
          <Minus className="h-4 w-4" />
        </button>
        <button type="button" onClick={reset} className="min-w-[3.5rem] rounded-[4px] px-1.5 py-1 text-center text-[12.5px] tabular-nums hover:bg-white/15" title="Fit to screen (0)">
          {Math.round(scale * 100)}%
        </button>
        <button type="button" className={btn} onClick={() => zoomTo(scale * 1.4)} disabled={scale >= MAX} aria-label="Zoom in" title="Zoom in (+)">
          <Plus className="h-4 w-4" />
        </button>
        <button type="button" className={btn} onClick={reset} aria-label="Fit to screen" title="Fit to screen (0)">
          <Maximize className="h-4 w-4" />
        </button>
        <a href={img.url} target="_blank" rel="noopener noreferrer" className="ml-1 rounded-[4px] px-2 py-1 text-[12.5px] text-white/80 hover:bg-white/15 hover:text-white">
          Open original
        </a>
        <button type="button" className={`${btn} ml-1`} onClick={onClose} aria-label="Close" title="Close (Esc)">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div
        ref={stage}
        className={`relative min-h-0 flex-1 touch-none select-none overflow-hidden ${scale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
        onPointerDown={(e) => {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()];
            gesture.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), scale };
            drag.current = null;
          } else drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y, moved: false };
        }}
        onPointerMove={(e) => {
          if (!pointers.current.has(e.pointerId)) return;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (gesture.current && pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()];
            const mid = local({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
            zoomTo((gesture.current.scale * Math.hypot(a.x - b.x, a.y - b.y)) / gesture.current.dist, mid.x, mid.y);
          } else if (drag.current) {
            const dx = e.clientX - drag.current.x;
            const dy = e.clientY - drag.current.y;
            if (Math.abs(dx) + Math.abs(dy) > 4) drag.current.moved = true;
            if (scale > 1) setPos({ x: drag.current.px + dx, y: drag.current.py + dy });
          }
        }}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          if (pointers.current.size < 2) gesture.current = null;
          const d = drag.current;
          drag.current = null;
          // A swipe at fit size steps between images; a tap on the backdrop closes.
          if (d && scale === 1 && many && Math.abs(e.clientX - d.x) > 60 && e.pointerType !== "mouse") step(e.clientX < d.x ? 1 : -1);
          else if (d && !d.moved && e.target === e.currentTarget) onClose();
        }}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          gesture.current = null;
          drag.current = null;
        }}
        onDoubleClick={(e) => {
          const p = local(e);
          if (scale > 1) reset();
          else zoomTo(2.5, p.x, p.y);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={img.url}
          alt={img.caption || ""}
          draggable={false}
          className="pointer-events-none absolute left-1/2 top-1/2 max-h-[calc(100%-2rem)] max-w-[calc(100%-2rem)] object-contain"
          style={{
            transform: `translate(-50%, -50%) translate(${pos.x}px, ${pos.y}px) scale(${scale})`,
            transition: drag.current || gesture.current ? "none" : "transform 120ms ease-out",
          }}
        />
        {many && (
          <>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => step(-1)}
              className="absolute left-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white hover:bg-black/60"
              aria-label="Previous image"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => step(1)}
              className="absolute right-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white hover:bg-black/60"
              aria-label="Next image"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>
      <p className="px-3 pb-2 text-center text-[11.5px] text-white/50">Scroll or pinch to zoom · drag to move · double-click to zoom · Esc to close</p>
    </div>,
    document.body,
  );
}
