import { useEffect, useState } from "react";
import { useLocation } from "../../lib/router";
import { useTheme } from "./ThemeProvider";
import { isCalmRoute } from "./FestiveAtmosphere";

const SEEN_KEY = "mdq-newyear-2027-seen";
/** From 31 Dec 2026 (local time) a visitor sees the New Year moment once; `?newyear` previews it anytime. */
const START = new Date(2026, 11, 31).getTime();
const AUTO_CLOSE_MS = 7000;

function seen(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * One-off "Happy New Year 2027" celebration. Never shown on exam routes or auth screens, closes itself,
 * can be dismissed with a button or Escape, and is a static card under `prefers-reduced-motion`.
 */
export function NewYearTransition() {
  const { isFestive } = useTheme();
  const { pathname, search } = useLocation();
  const [open, setOpen] = useState(false);
  const preview = typeof search === "string" && /(^|[?&])newyear(=|&|$)/.test(search);
  const calm = isCalmRoute(pathname) || /^\/(login|signup|forgot-password|reset-password|verify-email)/.test(pathname);

  useEffect(() => {
    if (!isFestive || (calm && !preview)) return;
    if (preview || (Date.now() >= START && !seen())) setOpen(true);
  }, [isFestive, calm, preview]);

  const close = () => {
    setOpen(false);
    try {
      window.localStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setTimeout(close, AUTO_CLOSE_MS);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="newyear" role="dialog" aria-label="Happy New Year 2027">
      <div className="newyear__burst" aria-hidden="true">
        {Array.from({ length: 16 }, (_, i) => (
          <span key={i} style={{ "--a": `${i * 22.5}deg` } as React.CSSProperties} />
        ))}
      </div>
      <div className="newyear__card">
        <p className="newyear__eyebrow">Learn. Celebrate. Excel.</p>
        <p className="newyear__year" aria-hidden="true">
          <span>2</span><span>0</span><span>2</span><span>7</span>
        </p>
        <h2 className="newyear__title">Happy New Year, Future Doctor</h2>
        <p className="newyear__text">A new year of practice, progress and excellence begins. Thank you for studying with MDQ.</p>
        <button type="button" className="btn btn--primary btn--sm" onClick={close} autoFocus>
          Continue to 2027
        </button>
      </div>
    </div>
  );
}
