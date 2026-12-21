/** Finding the images in a book page, and turning them into bytes for copy / save. */
export const IMAGE_ATTR = "data-epub-studio-image";
const SVG_NS = "http://www.w3.org/2000/svg";
const XLINK_NS = "http://www.w3.org/1999/xlink";
const MIN_CLICKABLE_PX = 24;

export interface BookImage {
  /** The element marked as clickable: an <img>, or the <svg> holding the picture. */
  element: Element;
  /** Text for the viewer caption: alt text, figure caption or title. */
  label: string;
  /** Suggested file name for "Save image". */
  name: string;
  /** A URL the viewer can show (blob: for book resources; created on demand for inline SVG). */
  url(): string;
}

const basename = (path: string | null | undefined): string => {
  const clean = (path ?? "").split(/[?#]/)[0];
  const last = clean.split("/").pop() ?? "";
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
};

function labelFor(element: Element): string {
  const alt = element.getAttribute("alt") ?? element.getAttribute("aria-label") ?? "";
  if (alt.trim()) return alt.trim();
  const caption = element.closest("figure")?.querySelector("figcaption")?.textContent ?? "";
  if (caption.trim()) return caption.trim().replace(/\s+/g, " ");
  const title = element.querySelector?.("title")?.textContent ?? element.getAttribute("title") ?? "";
  return title.trim();
}

function svgImageHref(image: Element): string | null {
  return image.getAttribute("href") ?? image.getAttributeNS(XLINK_NS, "href");
}

const insideLink = (element: Element) => element.closest("a[href]") !== null;

/** Every picture on the page that is not part of a link, in document order. */
export function findImages(doc: Document): BookImage[] {
  const found: BookImage[] = [];
  const seen = new Set<Element>();
  const candidates = doc.querySelectorAll("img, svg");

  for (const element of Array.from(candidates)) {
    if (insideLink(element) || seen.has(element)) continue;
    if (element.localName === "img") {
      const img = element as HTMLImageElement;
      if (!img.getAttribute("src")) continue;
      found.push({ element, label: labelFor(element), name: basename(img.getAttribute("src")) || "image", url: () => img.currentSrc || img.src });
      seen.add(element);
      continue;
    }
    // <svg>: skip nested svgs (the outer one stands for the picture).
    if (element.parentElement?.closest("svg")) continue;
    seen.add(element);
    const embedded = element.getElementsByTagNameNS(SVG_NS, "image")[0];
    const href = embedded ? svgImageHref(embedded) : null;
    if (embedded && href) {
      const resolved = new URL(href, doc.baseURI).href;
      found.push({ element, label: labelFor(element), name: basename(href) || "image", url: () => resolved });
    } else {
      let cached: string | null = null;
      const view = doc.defaultView;
      found.push({
        element,
        label: labelFor(element),
        name: "figure.svg",
        url: () => {
          if (!cached) {
            const markup = new XMLSerializer().serializeToString(element);
            const blob = new Blob([markup], { type: "image/svg+xml" });
            cached = (view?.URL ?? URL).createObjectURL(blob);
          }
          return cached;
        },
      });
    }
  }
  return found;
}

/** Too small to be worth zooming (icons, decorative dingbats). */
export function isTiny(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && rect.width < MIN_CLICKABLE_PX && rect.height < MIN_CLICKABLE_PX;
}

/**
 * Marks the page's pictures as clickable and calls `onOpen` with all of them and the index of
 * the one clicked. Images inside links are left alone so the link still works.
 */
export function attachImageHandlers(doc: Document, onOpen: (images: BookImage[], index: number) => void): void {
  for (const image of findImages(doc)) image.element.setAttribute(IMAGE_ATTR, "");
  doc.addEventListener(
    "click",
    (event) => {
      const target = (event.target as Element | null)?.closest?.(`[${IMAGE_ATTR}]`);
      if (!target || insideLink(target) || isTiny(target)) return;
      const images = findImages(doc);
      const index = images.findIndex((image) => image.element === target);
      if (index < 0) return;
      event.preventDefault();
      event.stopPropagation();
      onOpen(images, index);
    },
    true,
  );
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the image."));
    reader.readAsDataURL(blob);
  });
}

/** The image's original bytes as a data: URL (for "Save image"). */
export async function originalDataUrl(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not read the image (HTTP ${response.status}).`);
  return blobToDataUrl(await response.blob());
}

/** The image as shown, rendered to PNG (for "Copy image": the clipboard wants a bitmap). */
export function pngDataUrl(img: HTMLImageElement): string {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, img.naturalWidth);
  canvas.height = Math.max(1, img.naturalHeight);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not render the image.");
  context.drawImage(img, 0, 0);
  return canvas.toDataURL("image/png");
}

/** File name with an extension matching the data, for the save dialog. */
export function saveName(name: string, dataUrl: string): string {
  const mime = /^data:([^;,]+)/.exec(dataUrl)?.[1] ?? "";
  const ext = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp", "image/svg+xml": "svg" }[mime];
  if (!ext) return name;
  const stem = name.replace(/\.[^.]*$/, "") || "image";
  return `${stem}.${ext}`;
}
