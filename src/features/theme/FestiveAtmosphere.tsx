import { useMemo, type CSSProperties } from "react";
import { useLocation } from "../../lib/router";
import { useTheme } from "./ThemeProvider";

/** Routes where a calm, distraction-free surface is required: no particles or ambient animation. */
const CALM_ROUTES = ["/examinterface"];

export function isCalmRoute(pathname: string): boolean {
  return CALM_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

const COUNT = 18;
const FLAKES = 34;

/** Deterministic pseudo-random so SSR-less renders are stable and the layer never re-randomises. */
function seeded(index: number, salt: number): number {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Fixed, pointer-transparent layer of slow golden particles plus two soft ambient glows.
 * Pure CSS animation (transform/opacity only). Not rendered in the Original theme or on calm routes;
 * `prefers-reduced-motion` freezes it to a static sprinkle (see festive-effects.css).
 */
export function FestiveAtmosphere() {
  const { isFestive } = useTheme();
  const { pathname } = useLocation();
  const dots = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => ({
        left: `${Math.round(seeded(i, 1) * 1000) / 10}%`,
        size: `${(2 + seeded(i, 2) * 3.2).toFixed(1)}px`,
        dur: `${(16 + seeded(i, 3) * 20).toFixed(1)}s`,
        delay: `${(-seeded(i, 4) * 30).toFixed(1)}s`,
        drift: `${Math.round((seeded(i, 5) - 0.5) * 90)}px`,
        op: (0.35 + seeded(i, 6) * 0.5).toFixed(2),
      })),
    [],
  );
  const flakes = useMemo(
    () =>
      Array.from({ length: FLAKES }, (_, i) => ({
        left: `${Math.round(seeded(i, 11) * 1000) / 10}%`,
        size: `${(3 + seeded(i, 12) * 6).toFixed(1)}px`,
        dur: `${(14 + seeded(i, 13) * 16).toFixed(1)}s`,
        delay: `${(-seeded(i, 14) * 28).toFixed(1)}s`,
        sway: `${Math.round(18 + seeded(i, 15) * 40)}px`,
        op: (0.4 + seeded(i, 16) * 0.5).toFixed(2),
      })),
    [],
  );
  if (!isFestive || isCalmRoute(pathname)) return null;
  return (
    <div className="festive-atmosphere" aria-hidden="true">
      <div className="festive-atmosphere__glow festive-atmosphere__glow--a" />
      <div className="festive-atmosphere__glow festive-atmosphere__glow--b" />
      {flakes.map((f, i) => (
        <span key={`f${i}`} className="festive-flake" style={{ "--l": f.left, "--s": f.size, "--d": f.dur, "--delay": f.delay, "--sway": f.sway, "--o": f.op } as CSSProperties} />
      ))}
      {dots.map((d, i) => (
        <span
          key={i}
          className="festive-spark"
          style={{ "--l": d.left, "--s": d.size, "--d": d.dur, "--delay": d.delay, "--x": d.drift, "--o": d.op } as CSSProperties}
        />
      ))}
    </div>
  );
}

/** Pine garland with baubles and tiny lights; decorative only. */
export function Garland({ className = "" }: { className?: string }) {
  const xs = [90, 270, 450, 630, 810, 990, 1170];
  return (
    <svg className={`garland ${className}`.trim()} viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d="M0 4 Q90 50 180 4 Q270 50 360 4 Q450 50 540 4 Q630 50 720 4 Q810 50 900 4 Q990 50 1080 4 Q1170 50 1260 4" fill="none" stroke="#14583b" strokeWidth="7" strokeLinecap="round" />
      <path d="M0 4 Q90 50 180 4 Q270 50 360 4 Q450 50 540 4 Q630 50 720 4 Q810 50 900 4 Q990 50 1080 4 Q1170 50 1260 4" fill="none" stroke="#2b9466" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" />
      <path d="M0 4 Q90 50 180 4 Q270 50 360 4 Q450 50 540 4 Q630 50 720 4 Q810 50 900 4 Q990 50 1080 4 Q1170 50 1260 4" fill="none" stroke="#d6b56d" strokeWidth="1.2" opacity=".8" />
      {xs.map((x, i) => (
        <g key={x} transform={`translate(${x} 36)`}>
          <rect x="-2.5" y="-9" width="5" height="6" fill="#d6b56d" />
          <circle r="9" className={i % 3 === 0 ? "garland__ruby" : i % 3 === 1 ? "garland__gold" : "garland__ivory"} />
          <circle cx="-3" cy="-3" r="2.4" fill="#fff" opacity=".6" />
        </g>
      ))}
    </svg>
  );
}
