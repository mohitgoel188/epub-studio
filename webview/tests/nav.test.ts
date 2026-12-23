import { describe, expect, it } from "vitest";
import { createNavQueue, MAX_PENDING, pageOffset, SLIDER_KEYS } from "../src/nav";

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

describe("createNavQueue", () => {
  it("runs turns one after another instead of dropping the ones that arrive mid-turn", async () => {
    const done: string[] = [];
    let active = 0;
    let maxActive = 0;
    const queue = createNavQueue<string>(async (a) => {
      active++;
      maxActive = Math.max(maxActive, active);
      await tick(5);
      done.push(a);
      active--;
    });
    queue.push("next");
    queue.push("next");
    queue.push("prev");
    expect(queue.busy).toBe(true);
    await tick(40);
    expect(done).toEqual(["next", "next", "prev"]);
    expect(maxActive).toBe(1);
    expect(queue.busy).toBe(false);
  });

  it("keeps a held key from building a backlog", async () => {
    const done: string[] = [];
    const queue = createNavQueue<string>(async (a) => {
      await tick(5);
      done.push(a);
    });
    for (let i = 0; i < 30; i++) queue.push(`k${i}`);
    expect(queue.pending).toBeLessThanOrEqual(MAX_PENDING);
    await tick(60);
    expect(done.length).toBe(1 + MAX_PENDING);
    expect(done.at(-1)).toBe("k29"); // the latest press wins
  });

  it("keeps going after a failed turn", async () => {
    const done: string[] = [];
    const errors: unknown[] = [];
    const queue = createNavQueue<string>(async (a) => {
      if (a === "bad") throw new Error("boom");
      done.push(a);
    }, (e) => errors.push(e));
    queue.push("bad");
    queue.push("good");
    await tick(10);
    expect(done).toEqual(["good"]);
    expect(errors).toHaveLength(1);
  });
});

describe("pageOffset", () => {
  it("is zero on page boundaries, allowing sub-pixel sizes", () => {
    expect(pageOffset(2256, 1128)).toBe(0);
    expect(pageOffset(5 * 1165.6, 1165.6)).toBeLessThan(0.01);
  });

  it("measures the distance to the nearest boundary", () => {
    expect(pageOffset(1128 + 564, 1128)).toBe(564);
    expect(pageOffset(1128 * 3 - 10, 1128)).toBeCloseTo(10);
    expect(pageOffset(100, 0)).toBe(0);
  });
});

describe("SLIDER_KEYS", () => {
  it("covers the keys a range input would otherwise use", () => {
    for (const k of ["ArrowLeft", "ArrowRight", "PageDown", "Home", " "]) expect(SLIDER_KEYS.has(k)).toBe(true);
    expect(SLIDER_KEYS.has("a")).toBe(false);
  });
});
