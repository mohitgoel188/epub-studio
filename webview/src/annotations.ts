import { collapse, compare } from "foliate-js/epubcfi.js";

/**
 * Bookmarks and highlights for one book. Stored by the IDE next to the book as
 * `<book>.epub.reader.json`; the page owns the format and validates whatever it reads back.
 */
export const HIGHLIGHT_COLOURS = ["yellow", "green", "blue", "pink"] as const;
export type HighlightColour = (typeof HIGHLIGHT_COLOURS)[number];

export interface Highlight {
  id: string;
  cfi: string;
  colour: HighlightColour;
  text: string;
  chapter: string;
  created: string;
}

export interface Bookmark {
  id: string;
  cfi: string;
  chapter: string;
  excerpt: string;
  fraction: number;
  created: string;
}

export interface Annotations {
  version: 1;
  bookmarks: readonly Bookmark[];
  highlights: readonly Highlight[];
}

export const EMPTY: Annotations = Object.freeze({ version: 1, bookmarks: [], highlights: [] });

const MAX_ITEMS = 5_000;
const MAX_TEXT = 2_000;
const MAX_CFI = 4_000;

const str = (value: unknown, max: number): string => (typeof value === "string" ? value.slice(0, max) : "");
const isCfi = (value: unknown): value is string =>
  typeof value === "string" && value.startsWith("epubcfi(") && value.length <= MAX_CFI;

function safeCompare(a: string, b: string): number {
  try {
    return compare(a, b);
  } catch {
    return a.localeCompare(b);
  }
}

const byPosition = <T extends { cfi: string }>(items: readonly T[]): T[] =>
  [...items].sort((a, b) => safeCompare(a.cfi, b.cfi));

export function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/** Accepts anything read from disk and returns valid annotations (invalid entries are dropped). */
export function normaliseAnnotations(raw: unknown): Annotations {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const list = (value: unknown): Record<string, unknown>[] =>
    Array.isArray(value) ? value.filter((x) => x && typeof x === "object").slice(0, MAX_ITEMS) : [];

  const highlights = list(obj.highlights)
    .filter((h) => isCfi(h.cfi))
    .map<Highlight>((h) => ({
      id: str(h.id, 64) || newId(),
      cfi: h.cfi as string,
      colour: HIGHLIGHT_COLOURS.includes(h.colour as HighlightColour) ? (h.colour as HighlightColour) : "yellow",
      text: str(h.text, MAX_TEXT),
      chapter: str(h.chapter, 300),
      created: str(h.created, 40),
    }));
  const bookmarks = list(obj.bookmarks)
    .filter((b) => isCfi(b.cfi))
    .map<Bookmark>((b) => ({
      id: str(b.id, 64) || newId(),
      cfi: b.cfi as string,
      chapter: str(b.chapter, 300),
      excerpt: str(b.excerpt, 300),
      fraction: typeof b.fraction === "number" && Number.isFinite(b.fraction) ? Math.min(1, Math.max(0, b.fraction)) : 0,
      created: str(b.created, 40),
    }));
  return { version: 1, bookmarks: byPosition(bookmarks), highlights: byPosition(highlights) };
}

export function addHighlight(a: Annotations, highlight: Omit<Highlight, "id" | "created">, now = new Date()): Annotations {
  const entry: Highlight = { ...highlight, text: highlight.text.slice(0, MAX_TEXT), id: newId(), created: now.toISOString() };
  return { ...a, highlights: byPosition([...a.highlights.filter((h) => h.cfi !== entry.cfi), entry]) };
}

export function recolourHighlight(a: Annotations, id: string, colour: HighlightColour): Annotations {
  return { ...a, highlights: a.highlights.map((h) => (h.id === id ? { ...h, colour } : h)) };
}

export function removeHighlight(a: Annotations, id: string): Annotations {
  return { ...a, highlights: a.highlights.filter((h) => h.id !== id) };
}

/** The bookmark that sits on the visible page (a range CFI), if any. */
export function bookmarkOnPage(a: Annotations, pageCfi: string | undefined): Bookmark | undefined {
  if (!pageCfi) return undefined;
  try {
    const start = collapse(pageCfi);
    const end = collapse(pageCfi, true);
    return a.bookmarks.find((b) => compare(b.cfi, start) >= 0 && compare(b.cfi, end) <= 0);
  } catch {
    return undefined;
  }
}

/** Adds a bookmark at the start of the visible page, or removes the one already on it. */
export function toggleBookmark(
  a: Annotations,
  page: { cfi: string; chapter: string; excerpt: string; fraction: number },
  now = new Date(),
): Annotations {
  const existing = bookmarkOnPage(a, page.cfi);
  if (existing) return { ...a, bookmarks: a.bookmarks.filter((b) => b.id !== existing.id) };
  const bookmark: Bookmark = {
    id: newId(),
    cfi: collapse(page.cfi),
    chapter: page.chapter.slice(0, 300),
    excerpt: page.excerpt.replace(/\s+/g, " ").trim().slice(0, 140),
    fraction: page.fraction,
    created: now.toISOString(),
  };
  return { ...a, bookmarks: byPosition([...a.bookmarks, bookmark]) };
}

export function removeBookmark(a: Annotations, id: string): Annotations {
  return { ...a, bookmarks: a.bookmarks.filter((b) => b.id !== id) };
}

/** “Passage” — Book title, Chapter */
export function citation(text: string, title: string, chapter: string): string {
  const passage = text.replace(/\s+/g, " ").trim();
  const source = [title, chapter].filter((s) => s.trim()).join(", ");
  return source ? `“${passage}”\n— ${source}` : `“${passage}”`;
}

/** Highlight fill colours, tuned to stay readable on light and dark pages. */
export function colourValue(colour: HighlightColour, dark: boolean): string {
  const light = { yellow: "#ffd400", green: "#5fd068", blue: "#4ea3ff", pink: "#ff6fb5" };
  const night = { yellow: "#c9a800", green: "#3fae4a", blue: "#3a83d6", pink: "#d4569a" };
  return (dark ? night : light)[colour];
}
