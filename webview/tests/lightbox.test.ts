import { beforeAll, describe, expect, it, vi } from "vitest";
import type { BookImage } from "../src/images";
import { ImageViewer } from "../src/lightbox";

beforeAll(() => {
  // jsdom has no layout or pointer capture; the viewer only needs these to exist.
  globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.setPointerCapture ??= () => {};
});

const image = (label: string): BookImage => ({ element: document.createElement("img"), label, name: `${label}.png`, url: () => `blob:${label}` });

function setup() {
  const root = document.createElement("div");
  document.body.append(root);
  const actions = { copy: vi.fn(), save: vi.fn() };
  const viewer = new ImageViewer(root, actions);
  viewer.open([image("a"), image("b"), image("c")], 1);
  const stage = root.querySelector(".lb-stage") as HTMLElement;
  const img = root.querySelector(".lb-image") as HTMLImageElement;
  const pointer = (type: string, target: Element, x: number, y: number) =>
    target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 }), { pointerId: 1 }));
  return { root, viewer, actions, stage, img, pointer };
}

describe("ImageViewer", () => {
  it("opens on the clicked image and shows its position", () => {
    const { root, viewer } = setup();
    expect(viewer.isOpen).toBe(true);
    expect(root.querySelector(".lb-caption")?.textContent).toBe("b  ·  2 / 3");
  });

  it("does not close when a drag that ends on the backdrop is released", () => {
    const { viewer, stage, img, pointer } = setup();
    pointer("pointerdown", img, 100, 100);
    pointer("pointermove", stage, 300, 300);
    pointer("pointerup", stage, 300, 300);
    stage.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 300, clientY: 300 }));
    expect(viewer.isOpen).toBe(true);
  });

  it("closes on a still click on the backdrop", () => {
    const { viewer, stage, pointer } = setup();
    pointer("pointerdown", stage, 10, 10);
    pointer("pointerup", stage, 10, 10);
    stage.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 11, clientY: 10 }));
    expect(viewer.isOpen).toBe(false);
  });

  it("walks through images with the arrow keys and closes on Escape", () => {
    const { root, viewer } = setup();
    const key = (k: string) => root.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
    key("ArrowRight");
    expect(root.querySelector(".lb-caption")?.textContent).toBe("c  ·  3 / 3");
    key("ArrowRight");
    expect(root.querySelector(".lb-caption")?.textContent).toBe("a  ·  1 / 3");
    key("Escape");
    expect(viewer.isOpen).toBe(false);
  });

  it("hands copy and save to the actions", () => {
    const { root, actions } = setup();
    (root.querySelector('[data-act="copy"]') as HTMLButtonElement).click();
    (root.querySelector('[data-act="save"]') as HTMLButtonElement).click();
    expect(actions.copy).toHaveBeenCalledTimes(1);
    expect(actions.save.mock.calls[0][0].label).toBe("b");
  });
});
