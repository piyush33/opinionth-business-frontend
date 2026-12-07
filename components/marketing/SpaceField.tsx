"use client";

// A real 3D space (three.js) behind a section: cards float at depth, each a
// white plane with an ink outline and a hard offset shadow like the page's
// boxes, joined by @links. Pulses ride the links and make the card they reach
// flash; the indigo thread of reasoning weaves through the field, drawing
// itself, head first. The camera leans toward the pointer and flies into
// the field as you scroll. Light theme for the hero, phosphor dark for the close.
//
// Lazy: three.js loads only on the client, the loop runs only while the
// section is on screen, and with reduced motion a single still frame is drawn.
import { useEffect, useRef } from "react";

type Theme = "light" | "dark";
const THEMES = {
  light: { fog: 0xf3f4f7, card: 0xffffff, edge: 0x0d0e18, shadow: 0x0d0e18, title: 0x4f50ef, text: 0xc5c8d4, link: 0x4f50ef, flash: 0x4f50ef, thread: 0x4f50ef },
  dark: { fog: 0x0d0e18, card: 0x141631, edge: 0x5fd3e8, shadow: 0x0d0e18, title: 0x8f90ff, text: 0x2b3050, link: 0x5fd3e8, flash: 0xf4fbfd, thread: 0x8fe3f3 },
} as const;

/** Small seeded random, so the field is the same on every visit. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export default function SpaceField({ theme = "light", className = "", seed = 7, count = 46 }: { theme?: Theme; className?: string; seed?: number; count?: number }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = box.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      if (disposed) return;
      const C = THEMES[theme];
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      } catch {
        return; // no WebGL: the page is fine without it
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setClearColor(0x000000, 0);
      host.appendChild(renderer.domElement);
      renderer.domElement.style.display = "block";

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(C.fog, theme === "dark" ? 9 : 7, theme === "dark" ? 40 : 32);
      const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
      camera.position.set(0, 0, 8);

      const rand = rng(seed);
      const disposables: { dispose: () => void }[] = [];
      const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x);

      // Shared card parts.
      const W = 1.7;
      const H = 1.1;
      const plane = keep(new THREE.PlaneGeometry(W, H));
      const edges = keep(new THREE.EdgesGeometry(plane));
      const bar = keep(new THREE.PlaneGeometry(1, 1));
      const cardMat = keep(new THREE.MeshBasicMaterial({ color: C.card }));
      const shadowMat = keep(new THREE.MeshBasicMaterial({ color: C.shadow }));
      const titleMat = keep(new THREE.MeshBasicMaterial({ color: C.title }));
      const textMat = keep(new THREE.MeshBasicMaterial({ color: C.text }));
      const edgeColor = new THREE.Color(C.edge);
      const flashColor = new THREE.Color(C.flash);

      const LAYERS = [-6, -13, -20, -28, -36];
      const THREAD_Z = -10;
      type Card = { g: import("three").Group; base: import("three").Vector3; ph: number; rot: number; edge: import("three").LineBasicMaterial; flash: number };
      const cards: Card[] = [];
      for (let i = 0; i < count; i++) {
        const g = new THREE.Group();
        const shadow = new THREE.Mesh(plane, shadowMat);
        shadow.position.set(0.07, -0.07, -0.01);
        if (theme !== "dark") g.add(shadow);
        g.add(new THREE.Mesh(plane, cardMat));
        const edge = keep(new THREE.LineBasicMaterial({ color: C.edge }));
        const outline = new THREE.LineSegments(edges, edge);
        outline.position.z = 0.002;
        g.add(outline);
        // Kicker, title and two lines of body: the shape of a card, not its words.
        const parts: [number, number, number, import("three").Material][] = [
          [0.36, 0.55, 0.06, titleMat],
          [0.17, 1.15, 0.09, textMat],
          [0.0, 0.85, 0.09, textMat],
          [-0.3, 1.0, 0.05, textMat],
        ];
        for (const [y, w, h, m] of parts) {
          const b = new THREE.Mesh(bar, m);
          b.scale.set(w, h, 1);
          b.position.set(-W / 2 + 0.15 + w / 2, y, 0.003);
          g.add(b);
        }
        // Cards sit square to the camera in a few depth layers, like sheets
        // stacked in space; nearer ones keep to the edges so text stays clear.
        let x = (rand() - 0.5) * 24;
        const y = (rand() - 0.5) * 13;
        const z = LAYERS[Math.floor(rand() * LAYERS.length)];
        if (z > -14 && Math.abs(x) < 5) x = Math.sign(x || 1) * (5 + rand() * 6);
        // Keep the nearer half of the field off the headline and copy (left).
        if (z > -22 && x < 1 && Math.abs(y) < 4.5) x = 4 + rand() * 9;
        const base = new THREE.Vector3(x, y, z);
        g.position.copy(base);
        const rot = 0;
        const s = 0.8 + rand() * 0.5;
        g.scale.setScalar(s);
        scene.add(g);
        cards.push({ g, base, ph: rand() * Math.PI * 2, rot, edge, flash: 0 });
      }

      // Every line is an elbow within one depth layer: up or down, then
      // across. Seen by a camera that only slides (never turns), they stay
      // exactly vertical and horizontal on screen, like the page's boxes.
      const axisPath = (pts: import("three").Vector3[]) => {
        const path = new THREE.CurvePath<import("three").Vector3>();
        for (let i = 1; i < pts.length; i++) {
          const p = pts[i - 1];
          const q = pts[i];
          const c = new THREE.Vector3(p.x, q.y, q.z);
          for (const [u, v] of [
            [p, c],
            [c, q],
          ])
            if (u.distanceTo(v) > 1e-3) path.add(new THREE.LineCurve3(u.clone(), v.clone()));
        }
        return path;
      };

      type Link = { a: number; b: number; curve: import("three").Curve<import("three").Vector3> };
      const links: Link[] = [];
      const linkMat = keep(new THREE.LineBasicMaterial({ color: C.link, transparent: true, opacity: theme === "dark" ? 0.45 : 0.38 }));
      const seen = new Set<string>();
      cards.forEach((c, i) => {
        const near = cards
          .map((d, j) => ({ j, d: c.base.distanceTo(d.base) }))
          .filter((o) => o.j !== i && o.d < 9.5 && cards[o.j].base.z === c.base.z)
          .sort((p, q) => p.d - q.d)
          .slice(0, 2);
        for (const { j } of near) {
          const key = i < j ? `${i}-${j}` : `${j}-${i}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const a = c.base;
          const b = cards[j].base;
          const curve = axisPath([a, b.clone().setZ(a.z)]);
          const geo = keep(new THREE.BufferGeometry().setFromPoints(curve.getPoints(1)));
          scene.add(new THREE.Line(geo, linkMat));
          links.push({ a: i, b: j, curve });
        }
      });

      // Pulses riding links; arriving makes the card flash.
      const pulseGeo = keep(new THREE.BoxGeometry(0.14, 0.14, 0.14));
      const pulseMat = keep(new THREE.MeshBasicMaterial({ color: C.flash }));
      const pulses = Array.from({ length: Math.min(9, links.length) }, () => {
        const m = new THREE.Mesh(pulseGeo, pulseMat);
        scene.add(m);
        return { m, link: Math.floor(rand() * links.length), t: rand(), speed: 0.22 + rand() * 0.25, dir: rand() < 0.5 };
      });

      // The thread runs in its own layer and ends where the page's own thread
      // starts: the section's label square. It climbs to the top edge, runs
      // left above the headline, drops, and enters the label from the left.
      // Screen points are projected onto its layer from the camera's
      // position with the section centred on screen.
      function approach(): import("three").Vector3[] {
        const sec = host!.parentElement;
        const lab = sec?.querySelector("[data-thread]");
        const hr = host!.getBoundingClientRect();
        if (!lab || !hr.width) return [new THREE.Vector3(-6, 3, THREAD_Z)];
        const lr = lab.getBoundingClientRect();
        const z0 = 9.5 - 0.5 * 9;
        const cam0 = new THREE.PerspectiveCamera(48, hr.width / hr.height, 0.1, 100);
        cam0.position.set(0, 0, z0);
        cam0.lookAt(0, 0, z0 - 20);
        cam0.updateMatrixWorld();
        const at = (sx: number, sy: number) => {
          const nx = ((sx - hr.left) / hr.width) * 2 - 1;
          const ny = -(((sy - hr.top) / hr.height) * 2 - 1);
          const dir = new THREE.Vector3(nx, ny, 0.5).unproject(cam0).sub(cam0.position);
          return cam0.position.clone().add(dir.multiplyScalar((THREAD_Z - cam0.position.z) / dir.z));
        };
        const lx = lr.left + lr.width / 2;
        const ly = lr.top + lr.height / 2;
        const topY = hr.top + Math.max(28, (ly - hr.top) * 0.35);
        const top = at(lx - 44, topY);
        const end = at(lx - 14, ly);
        // Up to the top run, across, down, then straight in.
        return [top, new THREE.Vector3(top.x, end.y, THREAD_Z), end];
      }

      // The thread of reasoning: through the cards of one layer, right to left.
      const chain = cards
        .filter((c) => c.base.z === LAYERS[1])
        .sort((p, q) => q.base.x - p.base.x)
        .slice(0, 6)
        .map((c) => new THREE.Vector3(c.base.x, c.base.y - 0.25, THREAD_Z));
      const ap = approach();
      // Rise from the last card to the top run before heading left.
      if (chain.length) chain.push(new THREE.Vector3(chain[chain.length - 1].x, ap[0].y, THREAD_Z));
      chain.push(...ap);
      const path = axisPath(chain);
      const tubeGeo = keep(new THREE.TubeGeometry(path, 1600, 0.03, 4, false));
      const tubeMat = keep(new THREE.MeshBasicMaterial({ color: C.thread }));
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      scene.add(tube);
      const total = tubeGeo.index ? tubeGeo.index.count : 0;
      const headGeo = keep(new THREE.BoxGeometry(0.15, 0.15, 0.15));
      const head = new THREE.Mesh(headGeo, tubeMat);
      scene.add(head);
      const haloMat = keep(new THREE.MeshBasicMaterial({ color: C.thread, transparent: true, opacity: 0.25 }));
      const halo = new THREE.Mesh(headGeo, haloMat);
      scene.add(halo);

      // Size and inputs.
      let hostTop = 0;
      let hostH = 1;
      const place = () => {
        const r = host.getBoundingClientRect();
        hostTop = r.top + window.scrollY;
        hostH = r.height || 1;
      };
      const resize = () => {
        place();
        const w = host.clientWidth;
        const h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = `${w}px`;
        renderer.domElement.style.height = `${h}px`;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);

      let px = 0;
      let py = 0;
      const onMove = (e: PointerEvent) => {
        px = e.clientX / window.innerWidth - 0.5;
        py = e.clientY / window.innerHeight - 0.5;
      };
      window.addEventListener("pointermove", onMove, { passive: true });

      const cam = { x: 0, y: 0, z: 8 };
      const clock = new THREE.Clock();
      let time = 0;
      const frame = (dt: number) => {
        time += dt;
        // Scroll: fly into the field as the section passes. Uses the cached
        // position, so the render loop never reads layout.
        const vh = window.innerHeight;
        const top = hostTop - window.scrollY;
        const pass = Math.min(1, Math.max(0, (vh - top) / (vh + hostH)));
        const tz = 9.5 - pass * 9;
        const k = 1 - Math.exp(-dt * 3);
        cam.x += (px * 2.2 - cam.x) * k;
        cam.y += (-py * 1.4 - cam.y) * k;
        cam.z += (tz - cam.z) * k;
        camera.position.set(cam.x, cam.y, cam.z);
        // The camera slides but never turns, so straight lines stay straight.
        camera.lookAt(cam.x, cam.y, cam.z - 20);

        for (const c of cards) {
          if (c.flash > 0) {
            c.flash = Math.max(0, c.flash - dt * 1.4);
            c.edge.color.copy(edgeColor).lerp(flashColor, c.flash);
            c.g.scale.setScalar((c.g.userData.s ??= c.g.scale.x) * (1 + c.flash * 0.12));
          }
        }
        for (const p of pulses) {
          p.t += dt * p.speed;
          if (p.t >= 1) {
            const L = links[p.link];
            const hit = p.dir ? L.a : L.b;
            cards[hit].flash = 1;
            // Carry on from the card just reached.
            const next = links.map((l, i) => ({ l, i })).filter(({ l }) => l.a === hit || l.b === hit);
            const pick = next[Math.floor(Math.random() * next.length)] ?? { l: links[0], i: 0 };
            p.link = pick.i;
            p.dir = pick.l.b === hit;
            p.t = 0;
          }
          const L = links[p.link];
          p.m.position.copy(L.curve.getPoint(p.dir ? 1 - p.t : p.t));
        }
        // Thread draws for 9s, holds, then fades and draws again.
        const cyc = time % 13;
        const prog = Math.min(1, cyc / 9);
        const eased = 1 - (1 - prog) ** 3;
        const fade = cyc > 12 ? 1 - (cyc - 12) : 1;
        tubeGeo.setDrawRange(0, Math.floor((total * eased) / 3) * 3);
        tubeMat.opacity = fade;
        tubeMat.transparent = fade < 1;
        const hp = path.getPointAt(Math.max(0.0001, eased));
        head.position.copy(hp);
        halo.position.copy(hp);
        halo.scale.setScalar(1.6 + Math.sin(time * 5) * 0.5);
        // On narrow screens the thread would cross the copy; the cards stay.
        const wide = host!.clientWidth >= 640;
        tube.visible = wide;
        head.visible = halo.visible = wide && fade > 0.05;
        renderer.render(scene, camera);
      };

      let raf = 0;
      let visible = false;
      const loop = () => {
        frame(Math.min(0.05, clock.getDelta()));
        raf = requestAnimationFrame(loop);
      };
      const io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible) place();
        cancelAnimationFrame(raf);
        if (visible && !still) {
          clock.getDelta();
          raf = requestAnimationFrame(loop);
        }
      });
      io.observe(host);
      if (still) {
        time = 9;
        frame(0);
      }
      requestAnimationFrame(() => host.classList.add("is-ready"));

      cleanup = () => {
        cancelAnimationFrame(raf);
        io.disconnect();
        ro.disconnect();
        window.removeEventListener("pointermove", onMove);
        disposables.forEach((d) => d.dispose());
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, [theme, seed, count]);

  return <div ref={box} aria-hidden className={`mk-field ${className}`} />;
}
