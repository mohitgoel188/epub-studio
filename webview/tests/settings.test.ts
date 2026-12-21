import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, normaliseSettings, rendererAttributes, settingsCss, withChange } from "../src/settings";

describe("normaliseSettings", () => {
  it("returns defaults for garbage", () => {
    expect(normaliseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normaliseSettings("x")).toEqual(DEFAULT_SETTINGS);
    expect(normaliseSettings({ flow: "sideways", columns: 7, font: "comic" })).toEqual(DEFAULT_SETTINGS);
  });

  it("clamps and rounds numbers", () => {
    const s = normaliseSettings({ fontScale: 999, lineHeight: 0.2, maxWidth: "800" });
    expect(s.fontScale).toBe(220);
    expect(s.lineHeight).toBe(1);
    expect(s.maxWidth).toBe(800);
    expect(normaliseSettings({ lineHeight: 1.6000000001 }).lineHeight).toBe(1.6);
  });

  it("keeps valid choices", () => {
    const s = normaliseSettings({ flow: "scrolled", columns: 1, font: "sans", justify: false });
    expect(s).toMatchObject({ flow: "scrolled", columns: 1, font: "sans", justify: false });
  });
});

describe("withChange", () => {
  it("returns a new object and leaves the original alone", () => {
    const next = withChange(DEFAULT_SETTINGS, "fontScale", 130);
    expect(next.fontScale).toBe(130);
    expect(DEFAULT_SETTINGS.fontScale).toBe(100);
    expect(next).not.toBe(DEFAULT_SETTINGS);
  });
});

describe("rendering", () => {
  it("maps settings to paginator attributes", () => {
    expect(rendererAttributes(normaliseSettings({ flow: "scrolled", columns: 1, maxWidth: 640 }))).toEqual({
      flow: "scrolled",
      "max-column-count": "1",
      "max-inline-size": "640px",
      gap: "6%",
    });
  });

  it("only overrides the book's font when asked", () => {
    expect(settingsCss(DEFAULT_SETTINGS)).not.toContain("font-family");
    expect(settingsCss(normaliseSettings({ font: "serif" }))).toContain("Georgia");
    expect(settingsCss(normaliseSettings({ fontScale: 130 }))).toContain("font-size: 130%");
    expect(settingsCss(normaliseSettings({ justify: false }))).toContain("text-align: start");
  });
});
