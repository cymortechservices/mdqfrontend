import { useEffect, useRef, type ReactNode } from "react";
import { ThemeSwitcher } from "../features/theme/ThemeSwitcher";
import { Logo } from "../components/brand/Logo";
import { Icon } from "../components/ui/Icon";
import { HeartCanvas } from "../features/three/HeartCanvas";

import { Link, prefersReducedMotion } from "../lib/router";
import { SkipLink } from "./PublicLayout";

const PARTICLES = Array.from({ length: 40 }, (_, i) => ({
  x: (i * 37 + 11) % 100,
  s: 3 + ((i * 5) % 8),
  d: 10 + ((i * 3) % 10),
  o: -((i * 1.9) % 10),
}));

/**
 * One continuous cinematic scene: aurora + perspective floor + the live heart behind the brand copy,
 * and a floating 3D glass card (pointer tilt + moving spotlight) that holds the form.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  const shell = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = shell.current;
    if (!el || prefersReducedMotion() || !window.matchMedia("(hover: hover)").matches) return undefined;
    let raf = 0;
    const onMove = (event: PointerEvent) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const x = event.clientX / window.innerWidth - 0.5;
        const y = event.clientY / window.innerHeight - 0.5;
        el.style.setProperty("--px", x.toFixed(3));
        el.style.setProperty("--py", y.toFixed(3));
        el.style.setProperty("--mx", `${event.clientX}px`);
        el.style.setProperty("--my", `${event.clientY}px`);
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="auth-shell" ref={shell}>
      <SkipLink />

      {/* ---- scene (decorative) ---- */}
      <div className="auth-scene" aria-hidden="true">
        <span className="auth-aurora auth-aurora--1" />
        <span className="auth-aurora auth-aurora--2" />
        <span className="auth-aurora auth-aurora--3" />
        <div className="auth-floor" />
        <div className="auth-cursor" />
        <div className="auth-particles">
          {PARTICLES.map((p, i) => (
            <i key={i} style={{ left: `${p.x}%`, width: p.s, height: p.s, animationDuration: `${p.d}s`, animationDelay: `${p.o}s` }} />
          ))}
        </div>
        <div className="auth-heart">
          <span className="auth-heart__wave auth-heart__wave--1" />
          <span className="auth-heart__wave auth-heart__wave--2" />
          <span className="auth-heart__wave auth-heart__wave--3" />
          <HeartCanvas beatGain={3.2} />
        </div>
        <svg className="auth-ecg" viewBox="0 0 1200 80" preserveAspectRatio="none" focusable="false">
          <path d="M0 40h430l22-30 26 62 22-46 14 14h684" pathLength="1" />
        </svg>
      </div>

      <header className="auth-top">
        <Logo size="lg" />
        <div className="auth-top__right">
          <ThemeSwitcher variant="compact" />
          <Link to="/" className="back-link">
            <Icon name="arrowLeft" size={16} /> Back to home
          </Link>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="auth-card-wrap">
        {children}
      </main>

      <footer className="auth-main__foot">
        <Link to="/terms">Terms</Link>
        <span aria-hidden="true">·</span>
        <Link to="/privacy-policy">Privacy</Link>
      </footer>
    </div>
  );
}
