/** Decorative SVGs for the Festive theme. All aria-hidden; each carries `festive-only`, so Original never shows them. */

export function SantaHat({ className = "" }: { className?: string }) {
  return (
    <svg className={`santa-hat festive-only ${className}`.trim()} viewBox="0 0 64 56" aria-hidden="true" focusable="false">
      <path d="M8 46C10 22 26 6 50 9c-5 8-8 20-6 37Z" fill="#c63a3a" />
      <path d="M8 46C10 30 17 18 28 12c-6 9-9 21-8 34Z" fill="#a83232" />
      <path d="M30 14c6-2 12-3 20-5-3 4-5 9-6 14-4-5-9-8-14-9Z" fill="#d65454" opacity=".55" />
      <rect x="3" y="42" width="52" height="13" rx="6.5" fill="#fbf8ef" />
      <rect x="3" y="42" width="52" height="5" rx="2.5" fill="#fff" opacity=".7" />
      <circle cx="52" cy="9" r="7.5" fill="#fbf8ef" />
      <circle cx="50" cy="7" r="2.6" fill="#fff" opacity=".8" />
    </svg>
  );
}

const LEAF_COUNT = 44;

/** A wreath of holly, berries, gold sparkles and a ruby bow; sized by its container (square). */
export function Wreath({ className = "" }: { className?: string }) {
  const leaves = Array.from({ length: LEAF_COUNT }, (_, i) => {
    const a = (i / LEAF_COUNT) * Math.PI * 2;
    const r = 96 + (i % 2 ? 5 : -5);
    return { x: 120 + Math.cos(a) * r, y: 120 + Math.sin(a) * r, deg: (a * 180) / Math.PI + (i % 2 ? 62 : -62), tone: i % 3 };
  });
  const berries = [0.12, 0.2, 0.31, 0.58, 0.66, 0.84, 0.93].map((k) => {
    const a = k * Math.PI * 2;
    return { x: 120 + Math.cos(a) * 96, y: 120 + Math.sin(a) * 96 };
  });
  const sparkles = [0.04, 0.27, 0.5, 0.75].map((k) => {
    const a = k * Math.PI * 2;
    return { x: 120 + Math.cos(a) * 112, y: 120 + Math.sin(a) * 112 };
  });
  const tones = ["#1f7a52", "#14583b", "#2b9466"];
  return (
    <svg className={`wreath festive-only ${className}`.trim()} viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      <circle cx="120" cy="120" r="96" fill="none" stroke="#0e4a33" strokeWidth="10" />
      {leaves.map((l, i) => (
        <ellipse key={i} cx={l.x} cy={l.y} rx="15" ry="6" fill={tones[l.tone]} transform={`rotate(${l.deg} ${l.x} ${l.y})`} stroke="#0b3a28" strokeWidth=".6" />
      ))}
      {berries.map((b, i) => (
        <g key={i}>
          <circle cx={b.x} cy={b.y} r="5" fill="#a83232" />
          <circle cx={b.x - 1.5} cy={b.y - 1.5} r="1.4" fill="#fff" opacity=".7" />
        </g>
      ))}
      {sparkles.map((s, i) => (
        <path key={i} className="wreath__spark" d={`M${s.x} ${s.y - 7}L${s.x + 2} ${s.y - 2}L${s.x + 7} ${s.y}L${s.x + 2} ${s.y + 2}L${s.x} ${s.y + 7}L${s.x - 2} ${s.y + 2}L${s.x - 7} ${s.y}L${s.x - 2} ${s.y - 2}Z`} fill="#f3dda6" style={{ animationDelay: `${i * 0.6}s` }} />
      ))}
      {/* bow */}
      <g transform="translate(120 218)">
        <path d="M0 0C-14-16-34-14-34-2c0 10 20 8 34 2Z" fill="#a83232" />
        <path d="M0 0C14-16 34-14 34-2c0 10-20 8-34 2Z" fill="#c63a3a" />
        <path d="M-4 2L-18 22l8-3 4 7 6-18Z" fill="#8f2727" />
        <path d="M4 2l14 20-8-3-4 7-6-18Z" fill="#a83232" />
        <circle r="6" fill="#d6b56d" />
        <circle cx="-1.5" cy="-1.5" r="2" fill="#fff" opacity=".6" />
      </g>
    </svg>
  );
}

/** Gold ✦ divider used between sections and in the footer. */
export function StarDivider({ className = "" }: { className?: string }) {
  return (
    <div className={`star-divider festive-only ${className}`.trim()} aria-hidden="true">
      <span />
      <svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6Z" fill="currentColor" /></svg>
      <span />
    </div>
  );
}
