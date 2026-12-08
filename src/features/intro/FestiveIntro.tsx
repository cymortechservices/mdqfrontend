import { useCallback, useEffect, useRef } from "react";
import { useReducedMotion } from "../../lib/motion";
import { releaseHero } from "../../lib/introState";
import { isLowPower } from "../three/loadHeart";
import { createTreeScene, type TreeScene } from "./treeScene";

/**
 * Festive opening (~7 s): golden particles spiral into a Christmas tree, the star ignites, then
 * "Learn. Celebrate. Excel." and the MDQ mark appear and the homepage fades in. Skip button / Esc from the
 * first frame. Reduced motion → a static tree card (1.8 s). Shown only in the Festive theme; the Original
 * theme keeps the "Ascent" intro (see Intro.tsx).
 */
const TOTAL_S = 7.2;
const TEXT_AT = 3.4;
const BRAND_AT = 4.3;
const OPEN_AT = 6.0;
const REDUCED_MS = 1800;

export function FestiveIntro({ onDone }: { onDone: () => void }) {
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const finishRef = useRef<() => void>(() => {});
  const finish = useCallback(() => finishRef.current(), []);

  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    if (!el || !cv) return undefined;
    document.documentElement.classList.add("intro-lock");
    skip.current?.focus();

    let done = false;
    let raf = 0;
    const timers: number[] = [];
    const start = performance.now();
    const scene: TreeScene | null = createTreeScene(cv, { lowPower: isLowPower() });

    const leave = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      releaseHero();
      el.classList.add("is-leaving");
      timers.push(window.setTimeout(onDone, 420));
    };
    finishRef.current = leave;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") leave();
      if (event.key === "Tab") {
        event.preventDefault();
        skip.current?.focus();
      }
    };
    const onResize = () => scene?.resize();
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);

    if (reduced) {
      scene?.render(6);
      el.classList.add("is-text", "is-brand");
      timers.push(window.setTimeout(releaseHero, 900));
      timers.push(window.setTimeout(leave, REDUCED_MS));
    } else {
      const frame = (now: number) => {
        const t = Math.min(TOTAL_S, (now - start) / 1000);
        scene?.render(t);
        if (t >= TEXT_AT) el.classList.add("is-text");
        if (t >= BRAND_AT) el.classList.add("is-brand");
        if (t >= OPEN_AT && !el.classList.contains("is-opening")) {
          el.classList.add("is-opening");
          releaseHero();
        }
        el.style.setProperty("--prog", (t / TOTAL_S).toFixed(4));
        if (t >= TOTAL_S) {
          leave();
          return;
        }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove("intro-lock");
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      timers.forEach((id) => window.clearTimeout(id));
      scene?.dispose();
    };
  }, [onDone, reduced]);

  return (
    <div ref={root} className={`fintro ${reduced ? "fintro--reduced" : ""}`} role="dialog" aria-modal="true" aria-label="MDQ Festive Edition introduction">
      <button ref={skip} type="button" className="intro__skip" onClick={finish}>
        Skip intro
      </button>
      <div className="fintro__bg" aria-hidden="true" />
      <canvas ref={canvas} className="fintro__canvas" aria-hidden="true" />
      <div className="fintro__copy">
        <img className="fintro__logo" src="/images/karimique_logo_glow.webp" alt="" width="1536" height="1024" />
        <p className="fintro__eyebrow">MDQ · Festive Edition 2026</p>
        <p className="fintro__line">Learn. Celebrate. Excel.</p>
      </div>
      <div className="fintro__vignette" aria-hidden="true" />
      <div className="intro__progress" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}
