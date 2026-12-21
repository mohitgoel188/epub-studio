import "foliate-js/view.js";
import type { RelocateDetail, View } from "foliate-js/view.js";
import { bookTitle, fetchBook, formatProgress } from "./book";
import { announceReady, sendToHost, type StartOptions, type Theme } from "./host";
import { attachImageHandlers, originalDataUrl, pngDataUrl, saveName } from "./images";
import { actionForKey, type KeyAction } from "./keys";
import { ImageViewer } from "./lightbox";
import { normaliseSettings, type ReaderSettings, rendererAttributes, settingsCss } from "./settings";
import { createSettingsPanel } from "./settingsPanel";
import { bookCss, normaliseTheme } from "./theme";
import { renderToc } from "./toc";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const stage = $<HTMLElement>("stage");
const status = $<HTMLElement>("status");
const tocPanel = $<HTMLElement>("toc");
const tocToggle = $<HTMLButtonElement>("toc-toggle");
const scrubber = $<HTMLInputElement>("scrubber");
const toast = $<HTMLElement>("toast");

const RELOCATE_DEBOUNCE_MS = 400;

let view: View | null = null;
let theme: Theme = normaliseTheme({});
let settings: ReaderSettings = normaliseSettings({});
let markToc: (href: string | undefined) => void = () => {};
let scrubbing = false;

function showToast(message: string): void {
  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => (toast.hidden = true), 2200);
}
showToast.timer = 0;

function restyle(): void {
  if (!view) return;
  for (const [name, value] of Object.entries(rendererAttributes(settings))) view.renderer.setAttribute(name, value);
  view.renderer.setStyles?.(bookCss(theme) + settingsCss(settings));
}

function applyTheme(next: Partial<Theme>): void {
  theme = normaliseTheme(next);
  const root = document.documentElement.style;
  root.setProperty("--bg", theme.background);
  root.setProperty("--fg", theme.foreground);
  root.setProperty("color-scheme", theme.dark ? "dark" : "light");
  restyle();
}

function applySettings(next: ReaderSettings, persist: boolean): void {
  settings = next;
  restyle();
  if (persist) sendToHost({ type: "settings", settings });
}

const panel = createSettingsPanel($<HTMLFormElement>("settings"), $<HTMLButtonElement>("settings-toggle"), (next) =>
  applySettings(next, true),
);

const viewer = new ImageViewer($<HTMLElement>("lightbox"), {
  copy(_image, img) {
    try {
      sendToHost({ type: "copy-image", dataUrl: pngDataUrl(img) });
      showToast("Image copied");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not copy the image.");
    }
  },
  save(image) {
    originalDataUrl(image.url())
      .then((dataUrl) => sendToHost({ type: "save-image", name: saveName(image.name, dataUrl), dataUrl }))
      .catch((error: unknown) => showToast(error instanceof Error ? error.message : "Could not save the image."));
  },
});

function run(action: KeyAction): void {
  if (!view) return;
  const go = { left: view.goLeft, right: view.goRight, prev: view.prev, next: view.next }[action];
  void go.call(view);
}

function onKeydown(event: KeyboardEvent): void {
  if (viewer.isOpen) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest?.("input, select, textarea, form")) return;
  if (event.key === "Escape") return panel.close();
  const action = actionForKey(event);
  if (!action) return;
  event.preventDefault();
  run(action);
}

function setTocOpen(open: boolean): void {
  tocPanel.hidden = !open;
  tocToggle.setAttribute("aria-pressed", String(open));
}

function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number): (...args: A) => void {
  let timer = 0;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), ms);
  };
}
const reportLocation = debounce((cfi: string, fraction: number) => sendToHost({ type: "relocate", cfi, fraction }), RELOCATE_DEBOUNCE_MS);

async function open(bookUrl: string, started: Promise<StartOptions>): Promise<void> {
  const [file, options] = await Promise.all([fetchBook(bookUrl), started]);
  applyTheme(options.theme ?? {});
  const initial = normaliseSettings(options.settings);
  panel.render(initial);

  const reader = document.createElement("foliate-view") as View;
  stage.append(reader);
  await reader.open(file);
  view = reader;

  reader.addEventListener("load", (event) => {
    const { doc } = (event as CustomEvent<{ doc: Document }>).detail;
    doc.addEventListener("keydown", onKeydown);
    attachImageHandlers(doc, (images, index) => viewer.open(images, index));
  });
  reader.addEventListener("relocate", (event) => {
    const detail = (event as CustomEvent<RelocateDetail>).detail;
    $("chapter").textContent = detail.tocItem?.label ?? "";
    $("progress").textContent = formatProgress(detail.fraction);
    if (!scrubbing) scrubber.value = String(Math.round(detail.fraction * 1000));
    markToc(detail.tocItem?.href);
    if (detail.cfi) reportLocation(detail.cfi, detail.fraction);
  });
  reader.addEventListener("external-link", (event) => {
    event.preventDefault(); // the IDE asks before opening anything outside the book
    const { href_ } = (event as CustomEvent<{ href_: string }>).detail;
    sendToHost({ type: "open-link", href: href_ });
  });

  const title = bookTitle(reader.book.metadata?.title);
  $("book-title").textContent = title;
  document.title = title || "EPUB Studio";
  markToc = renderToc(tocPanel, reader.book.toc, (href) => {
    void reader.goTo(href);
  });
  applySettings(initial, false);
  status.remove();

  const lastLocation = options.lastLocation ?? undefined;
  await reader.init(lastLocation ? { lastLocation } : { showTextStart: true });
  sendToHost({ type: "opened", title });
}

// In the IDE (?host) the page waits for start(); in the browser harness it starts at once.
const params = new URLSearchParams(location.search);
const started = new Promise<StartOptions>((resolve) => {
  window.epubStudio = { start: resolve, setTheme: applyTheme };
  if (!params.has("host")) resolve({});
});

document.addEventListener("keydown", onKeydown);
$("prev").addEventListener("click", () => run("left"));
$("next").addEventListener("click", () => run("right"));
tocToggle.addEventListener("click", () => setTocOpen(tocPanel.hidden));
scrubber.addEventListener("input", () => {
  scrubbing = true;
  $("progress").textContent = formatProgress(Number(scrubber.value) / 1000);
});
scrubber.addEventListener("change", () => {
  scrubbing = false;
  void view?.goToFraction(Number(scrubber.value) / 1000);
});

open(params.get("book") ?? "/book.epub", started).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  status.textContent = `Could not open this book: ${message}`;
  sendToHost({ type: "error", message });
});
announceReady();
