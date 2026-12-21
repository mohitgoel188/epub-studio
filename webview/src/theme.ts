import type { Theme } from "./host";

/** Reading surfaces. "ide" follows the IDE's editor colours; the others are fixed palettes. */
export const READING_THEMES = ["ide", "light", "paper", "sepia", "mint", "dusk", "night"] as const;
export type ReadingTheme = (typeof READING_THEMES)[number];

export const THEME_LABELS: Record<ReadingTheme, string> = {
  ide: "Follow IDE",
  light: "Light",
  paper: "Paper",
  sepia: "Sepia",
  mint: "Mint",
  dusk: "Dusk",
  night: "Night",
};

/** Palettes chosen for long reading: softer than pure black on white, contrast ≥ 7:1 (WCAG AAA). */
export const PRESETS: Record<Exclude<ReadingTheme, "ide">, Theme> = {
  light: { dark: false, background: "#ffffff", foreground: "#1d1d1f" },
  paper: { dark: false, background: "#f8f5ee", foreground: "#2b2925" },
  sepia: { dark: false, background: "#f1e7d0", foreground: "#4a3a28" },
  mint: { dark: false, background: "#e3efe3", foreground: "#1f3324" },
  dusk: { dark: true, background: "#3a3b3f", foreground: "#e2e2e4" },
  night: { dark: true, background: "#121212", foreground: "#c9c9c9" },
};

/** The colours to read with: a preset, or the IDE's own when the choice is "ide". */
export function resolveTheme(choice: ReadingTheme, ide: Theme): Theme {
  return choice === "ide" ? ide : PRESETS[choice];
}

/** WCAG relative-luminance contrast ratio of two hex colours. */
export function contrastRatio(a: string, b: string): number {
  const luminance = (hex: string) => {
    const full = hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join("")}` : hex;
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(full.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const HEX_COLOUR = /^#[0-9a-fA-F]{3,8}$/;

/** Only well-formed hex colours reach CSS; anything else falls back to the default. */
export function safeColour(value: string, fallback: string): string {
  return HEX_COLOUR.test(value) ? value : fallback;
}

export function normaliseTheme(theme: Partial<Theme>): Theme {
  const dark = theme.dark === true;
  return {
    dark,
    background: safeColour(theme.background ?? "", dark ? "#1e1f22" : "#ffffff"),
    foreground: safeColour(theme.foreground ?? "", dark ? "#bcbec4" : "#080808"),
  };
}

/**
 * Theme CSS for every book page. Book and page share one colour-scheme so the book's frames stay
 * transparent over the page background; links get a readable colour in dark mode. Images get a
 * zoom cursor and a hover outline: clicking one opens the image viewer.
 */
export function bookCss(theme: Theme): string {
  return `
    html { color-scheme: ${theme.dark ? "dark" : "light"}; color: ${theme.foreground}; }
    body { background: transparent !important; }
    ${theme.dark ? "a:link, a:visited { color: #8ab4f8; }" : ""}
    pre { white-space: pre-wrap !important; }
    img, svg { max-width: 100%; height: auto; }
    [data-epub-studio-image] { cursor: zoom-in; border-radius: 2px; transition: outline-color .12s; outline: 2px solid transparent; outline-offset: 2px; }
    [data-epub-studio-image]:hover { outline-color: ${theme.dark ? "#4a88c7" : "#3574f0"}; }
  `;
}
