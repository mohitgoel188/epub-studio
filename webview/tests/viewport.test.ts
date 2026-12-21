import { describe, expect, it } from "vitest";
import { MAX_SCALE, MIN_SCALE, centred, constrain, fit, fitScale, wheelFactor, zoomAt, zoomTo } from "../src/viewport";

const stage = { width: 1000, height: 600 };

describe("fit", () => {
  it("shrinks a large image to fit inside the padded stage", () => {
    const s = fitScale({ width: 1600, height: 1000 }, stage, 24);
    expect(s).toBeCloseTo((600 - 48) / 1000);
  });

  it("never enlarges a small image past 1:1", () => {
    expect(fitScale({ width: 100, height: 50 }, stage)).toBe(1);
  });

  it("centres the image", () => {
    const v = fit({ width: 100, height: 50 }, stage);
    expect(v).toEqual({ scale: 1, x: 450, y: 275 });
    expect(centred({ width: 100, height: 100 }, stage, 2)).toEqual({ scale: 2, x: 400, y: 200 });
  });
});

describe("zoomAt", () => {
  it("keeps the point under the cursor fixed", () => {
    const start = { scale: 1, x: 100, y: 50 };
    const cursor = [300, 200] as const;
    const imagePointBefore = [(cursor[0] - start.x) / start.scale, (cursor[1] - start.y) / start.scale];
    const zoomed = zoomAt(start, 2.5, ...cursor);
    const imagePointAfter = [(cursor[0] - zoomed.x) / zoomed.scale, (cursor[1] - zoomed.y) / zoomed.scale];
    expect(zoomed.scale).toBe(2.5);
    expect(imagePointAfter[0]).toBeCloseTo(imagePointBefore[0]);
    expect(imagePointAfter[1]).toBeCloseTo(imagePointBefore[1]);
  });

  it("clamps the scale", () => {
    expect(zoomAt({ scale: 1, x: 0, y: 0 }, 1000, 0, 0).scale).toBe(MAX_SCALE);
    expect(zoomAt({ scale: 1, x: 0, y: 0 }, 0.0001, 0, 0).scale).toBe(MIN_SCALE);
    expect(zoomTo({ scale: 0.5, x: 0, y: 0 }, 1, 0, 0).scale).toBe(1);
  });
});

describe("constrain", () => {
  const image = { width: 400, height: 300 };

  it("keeps part of the image on screen when panned far away", () => {
    const v = constrain({ scale: 1, x: 5000, y: -5000 }, image, stage, 48);
    expect(v.x).toBe(1000 - 48);
    expect(v.y).toBe(48 - 300);
  });

  it("leaves a visible image alone", () => {
    expect(constrain({ scale: 1, x: 10, y: 20 }, image, stage)).toEqual({ scale: 1, x: 10, y: 20 });
  });
});

describe("wheelFactor", () => {
  it("zooms in on scroll up and out on scroll down", () => {
    expect(wheelFactor(-100, 0, false)).toBeGreaterThan(1);
    expect(wheelFactor(100, 0, false)).toBeLessThan(1);
  });

  it("is more sensitive for trackpad pinches", () => {
    expect(wheelFactor(-10, 0, true)).toBeGreaterThan(wheelFactor(-10, 0, false));
  });

  it("converts line and page delta modes to pixels", () => {
    expect(wheelFactor(-1, 1, false)).toBeCloseTo(wheelFactor(-16, 0, false));
    expect(wheelFactor(-1, 2, false)).toBeCloseTo(wheelFactor(-400, 0, false));
  });
});
