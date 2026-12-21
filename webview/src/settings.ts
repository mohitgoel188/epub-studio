/** Reading preferences. Owned by the page; the IDE stores them as an opaque JSON string. */
import { READING_THEMES, type ReadingTheme } from "./theme";

export type Flow = "paginated" | "scrolled";
export type FontChoice = "publisher" | "serif" | "sans";

export interface ReaderSettings {
  theme: ReadingTheme;
  flow: Flow;
  columns: 1 | 2;
  fontScale: number; // percent of the book's own size
  lineHeight: number;
  maxWidth: number; // px, the text column width
  font: FontChoice;
  justify: boolean;
}

export const DEFAULT_SETTINGS: ReaderSettings = Object.freeze({
  theme: "ide",
  flow: "paginated",
  columns: 2,
  fontScale: 100,
  lineHeight: 1.5,
  maxWidth: 720,
  font: "publisher",
  justify: true,
});

export const LIMITS = Object.freeze({
  fontScale: { min: 60, max: 220, step: 10 },
  lineHeight: { min: 1, max: 2.4, step: 0.1 },
  maxWidth: { min: 400, max: 1600, step: 40 },
});

const clamp = (value: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/** Accepts anything (stored JSON may be old or hand-edited) and returns valid settings. */
export function normaliseSettings(raw: unknown): ReaderSettings {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    theme: READING_THEMES.includes(s.theme as ReadingTheme) ? (s.theme as ReadingTheme) : d.theme,
    flow: s.flow === "scrolled" ? "scrolled" : "paginated",
    columns: s.columns === 1 ? 1 : 2,
    fontScale: Math.round(clamp(s.fontScale, LIMITS.fontScale.min, LIMITS.fontScale.max, d.fontScale)),
    lineHeight: Math.round(clamp(s.lineHeight, LIMITS.lineHeight.min, LIMITS.lineHeight.max, d.lineHeight) * 10) / 10,
    maxWidth: Math.round(clamp(s.maxWidth, LIMITS.maxWidth.min, LIMITS.maxWidth.max, d.maxWidth)),
    font: s.font === "serif" || s.font === "sans" ? s.font : "publisher",
    justify: typeof s.justify === "boolean" ? s.justify : d.justify,
  };
}

export function withChange<K extends keyof ReaderSettings>(
  settings: ReaderSettings,
  key: K,
  value: ReaderSettings[K],
): ReaderSettings {
  return normaliseSettings({ ...settings, [key]: value });
}

/** Attributes for foliate-js's paginator element. */
export function rendererAttributes(settings: ReaderSettings): Record<string, string> {
  return {
    flow: settings.flow,
    "max-column-count": String(settings.columns),
    "max-inline-size": `${settings.maxWidth}px`,
    gap: "6%",
  };
}

const FONT_STACKS: Record<Exclude<FontChoice, "publisher">, string> = {
  serif: 'Georgia, "Iowan Old Style", "Times New Roman", serif',
  sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
};

/** CSS injected into every book page for these settings. */
export function settingsCss(settings: ReaderSettings): string {
  const font =
    settings.font === "publisher"
      ? ""
      : `body, p, li, blockquote, dd, div, span { font-family: ${FONT_STACKS[settings.font]} !important; }`;
  return `
    html { font-size: ${settings.fontScale}% !important; }
    p, li, blockquote, dd { line-height: ${settings.lineHeight} !important; text-align: ${settings.justify ? "justify" : "start"}; hyphens: auto; }
    [align="left"] { text-align: left; } [align="right"] { text-align: right; } [align="center"] { text-align: center; }
    ${font}
  `;
}
