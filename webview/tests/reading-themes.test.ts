import { describe, expect, it } from "vitest";
import { visibleText } from "../src/notes";
import { normaliseSettings } from "../src/settings";
import { contrastRatio, PRESETS, READING_THEMES, resolveTheme } from "../src/theme";

describe("reading themes", () => {
  it("every preset is comfortably readable (WCAG AAA, 7:1)", () => {
    for (const [name, t] of Object.entries(PRESETS)) {
      expect(contrastRatio(t.foreground, t.background), name).toBeGreaterThanOrEqual(7);
    }
  });

  it("follows the IDE only when asked", () => {
    const ide = { dark: true, background: "#2b2b2b", foreground: "#a9b7c6" };
    expect(resolveTheme("ide", ide)).toBe(ide);
    expect(resolveTheme("sepia", ide)).toEqual(PRESETS.sepia);
    expect(resolveTheme("night", ide).dark).toBe(true);
  });

  it("is a validated setting that defaults to the IDE", () => {
    expect(normaliseSettings({}).theme).toBe("ide");
    expect(normaliseSettings({ theme: "sepia" }).theme).toBe("sepia");
    expect(normaliseSettings({ theme: "neon" }).theme).toBe("ide");
    expect(READING_THEMES).toContain("paper");
  });

  it("computes the known black/white ratio", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21);
    expect(contrastRatio("#fff", "#fff")).toBeCloseTo(1);
  });
});

describe("visibleText", () => {
  it("keeps a space between blocks", () => {
    document.body.innerHTML = "<h1>Chapter 1</h1><p>Reading   starts\nhere.</p>";
    const range = document.createRange();
    range.selectNodeContents(document.body);
    expect(visibleText(range)).toBe("Chapter 1 Reading starts here.");
  });
});
