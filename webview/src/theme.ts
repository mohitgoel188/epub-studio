import type { Theme } from "./host";

const HEX_COLOUR = /^#[0-9a-fA-F]{3,8}$/;

/** Only well-formed hex colours reach CSS; anything else falls back to the light default. */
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
 * Styles injected into every book page. Book and page share one colour-scheme so the book's
 * frames stay transparent over the page background; links get a readable colour in dark mode.
 */
export function bookCss(theme: Theme): string {
  return `
    html { color-scheme: ${theme.dark ? "dark" : "light"}; color: ${theme.foreground}; }
    body { background: transparent !important; }
    ${theme.dark ? "a:link, a:visited { color: #8ab4f8; }" : ""}
    p, li, blockquote, dd { line-height: 1.5; }
    pre { white-space: pre-wrap !important; }
    img, svg { max-width: 100%; height: auto; }
  `;
}
