import { describe, expect, it } from "vitest";
import { actionForKey, type KeyLike } from "../src/keys";

const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({
  key: k,
  shiftKey: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...mods,
});

describe("actionForKey", () => {
  it("maps arrows to direction-aware moves", () => {
    expect(actionForKey(key("ArrowLeft"))).toBe("left");
    expect(actionForKey(key("ArrowRight"))).toBe("right");
  });

  it("maps paging keys to reading order", () => {
    expect(actionForKey(key("PageDown"))).toBe("next");
    expect(actionForKey(key("PageUp"))).toBe("prev");
    expect(actionForKey(key(" "))).toBe("next");
    expect(actionForKey(key(" ", { shiftKey: true }))).toBe("prev");
  });

  it("leaves IDE shortcuts alone", () => {
    expect(actionForKey(key("ArrowLeft", { metaKey: true }))).toBeNull();
    expect(actionForKey(key("ArrowRight", { ctrlKey: true }))).toBeNull();
    expect(actionForKey(key("ArrowRight", { altKey: true }))).toBeNull();
  });

  it("ignores other keys", () => {
    expect(actionForKey(key("a"))).toBeNull();
  });
});
