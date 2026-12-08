/**
 * Theme model shared by the pre-paint script in index.html, ThemeProvider and ThemeSwitcher.
 * The active theme is the `data-theme` attribute on <html>; all colour differences live in CSS variables.
 */
export type ThemeName = "festive" | "original";

export const THEMES: readonly ThemeName[] = ["festive", "original"];
export const DEFAULT_THEME: ThemeName = "festive";
export const THEME_STORAGE_KEY = "mdq-theme";

/** Browser chrome colour per theme (mobile address bar). */
export const THEME_COLOR: Record<ThemeName, string> = { festive: "#031b16", original: "#063b29" };

export const THEME_LABEL: Record<ThemeName, string> = { festive: "Festive", original: "Original" };

export function isTheme(value: unknown): value is ThemeName {
  return value === "festive" || value === "original";
}

export function readStoredTheme(): ThemeName {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isTheme(value)) return value;
  } catch {
    /* storage blocked: fall back to the default */
  }
  return DEFAULT_THEME;
}

export function storeTheme(theme: ThemeName): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* ignore: the choice still applies for this page view */
  }
}

export function applyTheme(theme: ThemeName): void {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.style.colorScheme = "dark";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
}
