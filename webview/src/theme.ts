import type { Theme } from "./host";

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
