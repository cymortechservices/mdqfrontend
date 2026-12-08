/**
 * Festive intro scene: a slowly rotating Christmas tree assembled from golden/emerald particles.
 * Plain Canvas 2D (no WebGL, no dependency). One clock (`render(t)`), so the DOM copy shares it.
 *
 *   0.0–2.8 s  particles spiral in from the edges and build the tree from the base upward
 *   2.8–3.8 s  baubles and lights wake up, the star ignites
 *   3.8 s →    the tree turns, lights twinkle, snow falls
 */
interface Particle {
  y: number; // 0 base … 1 tip
  a: number; // angle around the trunk
  r: number; // radius factor (0..1 of the local max radius)
  kind: number; // 0 foliage, 1 garland, 2 bauble, 3 light, 4 trunk, 5 star edge
  tone: number; // colour index
  size: number;
  delay: number;
  tw: number;
  sa: number; // start angle
  sr: number; // start radius (fraction of the screen diagonal)
}

const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Deterministic random so the tree is the same on every play (and in tests). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const TONES: Array<[number, number, number]> = [
  [110, 214, 150], // 0 emerald light
  [255, 226, 150], // 1 champagne
  [255, 96, 96], //   2 ruby
  [255, 250, 236], // 3 ivory
  [190, 150, 90], //  4 bark
  [255, 236, 170], // 5 warm gold
];

function sprite(rgb: [number, number, number]): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  grad.addColorStop(0, `rgba(255,255,255,1)`);
  grad.addColorStop(0.18, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.95)`);
  grad.addColorStop(0.5, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.22)`);
  grad.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 48, 48);
  return c;
}

export interface TreeScene {
  render(t: number): void;
  resize(): void;
  dispose(): void;
}

export function createTreeScene(canvas: HTMLCanvasElement, opts: { lowPower: boolean }): TreeScene | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const rand = rng(2026);
  const low = opts.lowPower;
  const sprites = TONES.map(sprite);

  const maxR = (y: number) => {
    const tier = 1 - ((y * 6) % 1); // scalloped boughs: each tier is widest at its bottom
    return Math.pow(1 - y, 0.92) * (0.8 + 0.2 * tier);
  };

  const parts: Particle[] = [];
  const add = (p: Omit<Particle, "delay" | "tw" | "sa" | "sr">) =>
    parts.push({ ...p, delay: 0.1 + Math.max(0, p.y) * 1.7 + rand() * 0.8, tw: rand() * TAU, sa: rand() * TAU, sr: 0.55 + rand() * 0.7 });

  const foliage = low ? 760 : 1500;
  for (let i = 0; i < foliage; i++) {
    const y = 1 - Math.sqrt(rand()) * 0.98;
    add({ y, a: rand() * TAU, r: 0.84 + rand() * 0.16, kind: 0, tone: 0, size: 5 + rand() * 6 });
  }
  const garland = low ? 120 : 240;
  for (let i = 0; i < garland; i++) {
    const y = 0.05 + (i / garland) * 0.9;
    add({ y, a: y * TAU * 8.5, r: 1.04, kind: 1, tone: 5, size: 7 + rand() * 3 });
  }
  const baubles = low ? 16 : 28;
  for (let i = 0; i < baubles; i++) {
    const y = 0.07 + rand() * 0.78;
    add({ y, a: rand() * TAU, r: 1.02, kind: 2, tone: i % 3 === 0 ? 5 : i % 3 === 1 ? 2 : 3, size: 8 + rand() * 4 });
  }
  const lights = low ? 28 : 60;
  for (let i = 0; i < lights; i++) add({ y: 0.04 + rand() * 0.9, a: rand() * TAU, r: 1.0, kind: 3, tone: i % 4 === 0 ? 2 : 3, size: 8 + rand() * 4 });
  for (let i = 0; i < 40; i++) add({ y: -0.02 - rand() * 0.07, a: rand() * TAU, r: 0.05 + rand() * 0.04, kind: 4, tone: 4, size: 5 + rand() * 3 });

  // Star: outline of a 5-point star at the tip, as particles.
  const starPts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? 1 : 0.42;
    starPts.push([Math.cos(ang) * rad, Math.sin(ang) * rad]);
  }
  const flakes = Array.from({ length: low ? 36 : 90 }, () => ({ x: rand(), y: rand(), s: 1 + rand() * 2.2, v: 0.04 + rand() * 0.07, ph: rand() * TAU }));

  let W = 0;
  let H = 0;
  let dpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, low || window.innerWidth < 700 ? 1.5 : 2);
    W = canvas.clientWidth || window.innerWidth;
    H = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  };
  resize();

  const render = (t: number) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, W, H);

    const portrait = H > W;
    const treeH = Math.min(portrait ? H * 0.46 : H * 0.52, W * (portrait ? 1.15 : 0.9));
    const R = treeH * 0.34;
    const cx = W / 2;
    const baseY = (portrait ? H * 0.12 : H * 0.11) + treeH + (portrait ? H * 0.1 : H * 0.03);
    const topY = baseY - treeH;
    const rot = t * 0.5;
    const glowK = smooth(2.2, 4, t);

    // Ambient glow behind the tree + ground light.
    if (glowK > 0) {
      const g = ctx.createRadialGradient(cx, baseY - treeH * 0.45, 0, cx, baseY - treeH * 0.45, treeH * 0.95);
      g.addColorStop(0, `rgba(243,221,166,${0.2 * glowK})`);
      g.addColorStop(0.55, `rgba(214,181,109,${0.06 * glowK})`);
      g.addColorStop(1, "rgba(214,181,109,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // Snow (soft, ivory)
    ctx.fillStyle = "rgba(255,250,236,0.7)";
    const snowK = smooth(0.4, 1.6, t);
    for (const f of flakes) {
      const yy = ((f.y + t * f.v) % 1) * H;
      const xx = (f.x + Math.sin(t * 0.6 + f.ph) * 0.015) * W;
      ctx.globalAlpha = 0.65 * snowK;
      ctx.beginPath();
      ctx.arc(xx, yy, f.s, 0, TAU);
      ctx.fill();
    }

    ctx.globalCompositeOperation = "lighter";
    const dim = Math.hypot(W, H);
    for (const p of parts) {
      const k = easeOut(clamp01((t - p.delay) / 1.7));
      if (k <= 0) continue;
      const a = p.a + rot;
      const rr = maxR(Math.max(0, p.y)) * p.r * R;
      const x3 = Math.cos(a) * rr;
      const z3 = Math.sin(a) * rr; // + toward the viewer
      const tx = cx + x3;
      const ty = baseY - p.y * treeH + z3 * 0.12;
      // swirl-in from a ring around the tree
      const sx = cx + Math.cos(p.sa) * p.sr * dim * 0.5;
      const sy = baseY - treeH / 2 + Math.sin(p.sa) * p.sr * dim * 0.5;
      const swirl = (1 - k) * 2.4;
      const dx = (1 - k) * (sx - tx);
      const dy = (1 - k) * (sy - ty);
      const cs = Math.cos(swirl);
      const sn = Math.sin(swirl);
      const px = tx + dx * cs - dy * sn;
      const py = ty + dx * sn + dy * cs;

      const depth = rr > 0 ? 0.55 + 0.45 * ((z3 / rr + 1) / 2) : 1;
      let alpha = Math.min(1, k * 2.2) * depth;
      let size = p.size;
      if (p.kind === 3) {
        const wake = smooth(2.6, 3.8, t);
        alpha *= wake * (0.55 + 0.45 * Math.sin(t * 3.2 + p.tw));
      } else if (p.kind === 2) {
        alpha *= 0.55 + 0.45 * smooth(2.4, 3.4, t);
        size *= 0.95 + 0.08 * Math.sin(t * 2 + p.tw);
      } else if (p.kind === 1) {
        alpha *= 0.55 + 0.45 * smooth(2.4, 3.6, t);
      } else if (p.kind === 0) {
        alpha *= 0.75 + 0.25 * Math.sin(t * 1.4 + p.tw);
      }
      const spr = sprites[p.tone]!;
      ctx.globalAlpha = Math.max(0, alpha) * (p.kind === 0 ? 0.62 : 0.95);
      ctx.drawImage(spr, px - size, py - size, size * 2, size * 2);
      if (p.kind === 2 && alpha > 0.3) {
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = Math.min(1, alpha);
        const rgb = TONES[p.tone]!;
        ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
        ctx.beginPath();
        ctx.arc(px, py, size * 0.42, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.beginPath();
        ctx.arc(px - size * 0.14, py - size * 0.14, size * 0.12, 0, TAU);
        ctx.fill();
        ctx.globalCompositeOperation = "lighter";
      }
    }

    // Star on top
    const ign = smooth(2.8, 3.9, t);
    if (ign > 0) {
      const sc = treeH * 0.07 * (0.6 + 0.4 * ign);
      const pulse = 0.9 + 0.1 * Math.sin(t * 4);
      const sy = topY - sc * 0.5;
      ctx.globalAlpha = ign * 0.9 * pulse;
      ctx.drawImage(sprites[5]!, cx - sc * 4, sy - sc * 4, sc * 8, sc * 8);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = ign;
      ctx.beginPath();
      starPts.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * sc, sy + y * sc) : ctx.moveTo(cx + x * sc, sy + y * sc)));
      ctx.closePath();
      const sg = ctx.createLinearGradient(cx, sy - sc, cx, sy + sc);
      sg.addColorStop(0, "#fff6d8");
      sg.addColorStop(1, "#d6b56d");
      ctx.fillStyle = sg;
      ctx.fill();
      // rays
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = ign * 0.35 * pulse;
      ctx.strokeStyle = "#fff0c0";
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 8; i++) {
        const ang = (i * TAU) / 8 + t * 0.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * sc * 1.3, sy + Math.sin(ang) * sc * 1.3);
        ctx.lineTo(cx + Math.cos(ang) * sc * (i % 2 ? 2 : 2.8), sy + Math.sin(ang) * sc * (i % 2 ? 2 : 2.8));
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  };

  return { render, resize, dispose: () => ctx.clearRect(0, 0, canvas.width, canvas.height) };
}
