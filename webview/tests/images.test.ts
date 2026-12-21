import { describe, expect, it, vi } from "vitest";
import { attachImageHandlers, findImages, IMAGE_ATTR, saveName } from "../src/images";

function page(body: string): Document {
  return new DOMParser().parseFromString(
    `<html xmlns="http://www.w3.org/1999/xhtml"><head><base href="https://book.test/OEBPS/ch1.xhtml"/></head><body>${body}</body></html>`,
    "text/html",
  );
}

describe("findImages", () => {
  it("finds img, svg-wrapped image and inline svg, skipping linked images", () => {
    const doc = page(`
      <figure><img src="images/grid.png" alt=""/><figcaption>Figure 1. Grid</figcaption></figure>
      <a href="ch2.xhtml"><img src="images/link.png" alt="linked"/></a>
      <svg xmlns="http://www.w3.org/2000/svg"><image href="images/cover.jpg"/></svg>
      <svg xmlns="http://www.w3.org/2000/svg" aria-label="Diagram"><rect width="10" height="10"/><svg><rect/></svg></svg>`);
    const images = findImages(doc);
    expect(images.map((i) => i.name)).toEqual(["grid.png", "cover.jpg", "figure.svg"]);
    expect(images[0].label).toBe("Figure 1. Grid");
    expect(images[1].url()).toBe("https://book.test/OEBPS/images/cover.jpg");
    expect(images[2].label).toBe("Diagram");
  });
});

describe("attachImageHandlers", () => {
  it("marks images and opens the clicked one", () => {
    const doc = page(`<img src="a.png" alt="A"/><img src="b.png" alt="B"/>`);
    const onOpen = vi.fn();
    attachImageHandlers(doc, onOpen);
    const imgs = doc.querySelectorAll("img");
    expect(imgs[1].hasAttribute(IMAGE_ATTR)).toBe(true);
    imgs[1].dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    const [images, index] = onOpen.mock.calls[0];
    expect(images).toHaveLength(2);
    expect(index).toBe(1);
  });
});

describe("saveName", () => {
  it("matches the extension to the data", () => {
    expect(saveName("grid.png", "data:image/jpeg;base64,xx")).toBe("grid.jpg");
    expect(saveName("figure", "data:image/svg+xml;base64,xx")).toBe("figure.svg");
    expect(saveName("odd.bin", "data:application/x;base64,xx")).toBe("odd.bin");
  });
});
