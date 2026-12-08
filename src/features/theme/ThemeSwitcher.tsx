import { useTheme } from "./ThemeProvider";
import { THEMES, THEME_LABEL } from "./theme";

interface Props {
  className?: string;
  /** "compact" shows only the icon-sized pills (topbars); "full" shows labels. */
  variant?: "full" | "compact";
}

/** Two-option radio group: accessible, keyboard operable (arrow keys), persists through ThemeProvider. */
export function ThemeSwitcher({ className = "", variant = "full" }: Props) {
  const { theme, setTheme } = useTheme();
  return (
    <div className={`theme-switch theme-switch--${variant} ${className}`.trim()} role="radiogroup" aria-label="Site theme">
      {THEMES.map((name) => {
        const active = theme === name;
        return (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            className={`theme-switch__opt ${active ? "is-active" : ""}`}
            data-theme-option={name}
            onClick={() => setTheme(name)}
            onKeyDown={(event) => {
              if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) {
                event.preventDefault();
                const next = THEMES[(THEMES.indexOf(name) + 1) % THEMES.length]!;
                setTheme(next);
                (event.currentTarget.parentElement?.querySelector(`[data-theme-option="${next}"]`) as HTMLElement | null)?.focus();
              }
            }}
          >
            <span className="theme-switch__dot" aria-hidden="true" data-dot={name} />
            <span className="theme-switch__label">{THEME_LABEL[name]}</span>
          </button>
        );
      })}
    </div>
  );
}
