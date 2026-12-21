import { describe, expect, it } from "vitest";
import { bookTitle, formatProgress } from "../src/book";
import { bookCss, normaliseTheme, safeColour } from "../src/theme";

describe("theme", () => {
  it("rejects anything that is not a hex colour", () => {
    expect(safeColour("#1e1f22", "#fff")).toBe("#1e1f22");
    expect(safeColour("red; } body { display:none", "#fff")).toBe("#fff");
  });

  it("falls back to defaults for the scheme", () => {
    expect(normaliseTheme({ dark: true })).toEqual({ dark: true, background: "#1e1f22", foreground: "#bcbec4" });
    expect(normaliseTheme({}).dark).toBe(false);
  });

  it("matches the book's colour-scheme to the page", () => {
    expect(bookCss(normaliseTheme({ dark: true }))).toContain("color-scheme: dark");
    expect(bookCss(normaliseTheme({ dark: false }))).toContain("color-scheme: light");
  });
});

describe("book helpers", () => {
  it("reads string and language-map titles", () => {
    expect(bookTitle("Alice")).toBe("Alice");
    expect(bookTitle({ en: "Kusamakura", ja: "草枕" })).toBe("Kusamakura");
    expect(bookTitle(undefined)).toBe("");
  });

  it("formats and clamps progress", () => {
    expect(formatProgress(0.426)).toBe("43%");
    expect(formatProgress(1.2)).toBe("100%");
    expect(formatProgress(Number.NaN)).toBe("");
  });
});
