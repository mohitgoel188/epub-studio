import "foliate-js/view.js";
import type { RelocateDetail, View } from "foliate-js/view.js";
import { EMPTY, normaliseAnnotations } from "./annotations";
import { bookTitle, fetchBook, formatProgress } from "./book";
import { announceReady, sendToHost, type StartOptions, type Theme } from "./host";
import { attachImageHandlers, originalDataUrl, pngDataUrl, saveName } from "./images";
import { actionForKey, type KeyAction } from "./keys";
import { ImageViewer } from "./lightbox";
import { createNavQueue, pageOffset, SLIDER_KEYS } from "./nav";
import { normaliseSettings, type ReaderSettings, rendererAttributes, settingsCss } from "./settings";
import { NotesController } from "./notes";
import { SearchPanel } from "./searchPanel";
import { SelectionMenu } from "./selectionMenu";
import { createSettingsPanel } from "./settingsPanel";
import { bookCss, normaliseTheme, resolveTheme } from "./theme";
import { renderToc } from "./toc";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const stage = $<HTMLElement>("stage");
const status = $<HTMLElement>("status");
const sidebar = $<HTMLElement>("sidebar");
const tocPanel = $<HTMLElement>("toc");
const tocToggle = $<HTMLButtonElement>("toc-toggle");
const scrubber = $<HTMLInputElement>("scrubber");
const toast = $<HTMLElement>("toast");

const RELOCATE_DEBOUNCE_MS = 400;

let view: View | null = null;
/** The IDE's colours (from start/setTheme) and the colours actually used to read. */
let ideTheme: Theme = normaliseTheme({});
let theme: Theme = ideTheme;
let settings: ReaderSettings = normaliseSettings({});
let markToc: (href: string | undefined) => void = () => {};
let scrubbing = false;
let notes: NotesController | null = null;
const menu = new SelectionMenu($<HTMLElement>("selection-menu"));
const search = new SearchPanel($<HTMLInputElement>("search-input"), $("search-results"), $("search-status"), () => view);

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
  ideTheme = normaliseTheme(next);
  paint();
}

function paint(): void {
  theme = resolveTheme(settings.theme, ideTheme);
  const root = document.documentElement.style;
  root.setProperty("--bg", theme.background);
  root.setProperty("--fg", theme.foreground);
  root.setProperty("color-scheme", theme.dark ? "dark" : "light");
  restyle();
  notes?.redraw();
}

function applySettings(next: ReaderSettings, persist: boolean): void {
  const themeChanged = next.theme !== settings.theme;
  settings = next;
  if (themeChanged) paint();
  else restyle();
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

function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number): (...args: A) => void {
  let timer = 0;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), ms);
  };
}

const turns = createNavQueue<KeyAction>(async (action) => {
  if (!view) return;
  const go = { left: view.goLeft, right: view.goRight, prev: view.prev, next: view.next }[action];
  await go.call(view);
});

function run(action: KeyAction): void {
  turns.push(action);
}

/**
 * Safety net: in paginated mode the view must sit on a page boundary. If it ever does not (seen
 * once in the IDE, not reproduced in a browser), re-anchor to the current location and tell the
 * IDE log, so the cause can be traced.
 */
let lastSnap = 0;
const SNAP_TOLERANCE_PX = 2;
const checkAlignment = debounce(() => {
  const r = view?.renderer as (HTMLElement & { start?: number; size?: number }) | undefined;
  if (!view || !r || settings.flow !== "paginated" || turns.busy || scrubbing) return;
  const offset = pageOffset(r.start ?? 0, r.size ?? 0);
  if (offset <= SNAP_TOLERANCE_PX || Date.now() - lastSnap < 2000) return;
  lastSnap = Date.now();
  sendToHost({ type: "diagnostic", message: `page misaligned by ${Math.round(offset)}px of ${Math.round(r.size ?? 0)}px; re-anchored` });
  const cfi = view.lastLocation?.cfi;
  if (cfi) void view.goTo(cfi);
}, 250);

function onKeydown(event: KeyboardEvent): void {
  if (viewer.isOpen) return;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "f") {
    event.preventDefault();
    return openSearch();
  }
  const target = event.target as HTMLElement | null;
  if (target?.closest?.("input, select, textarea, form")) return;
  if (event.key === "Escape") {
    menu.hide();
    return panel.close();
  }
  if (!event.metaKey && !event.ctrlKey && !event.altKey) {
    if (event.key === "/") {
      event.preventDefault();
      return openSearch();
    }
    if (event.key === "b") return notes?.toggleBookmarkFromKeyboard();
  }
  const action = actionForKey(event);
  if (!action) return;
  event.preventDefault();
  run(action);
}

type Tab = "toc" | "search" | "notes";

function setSidebarOpen(open: boolean): void {
  sidebar.hidden = !open;
  tocToggle.setAttribute("aria-pressed", String(open));
}

function showTab(tab: Tab): void {
  setSidebarOpen(true);
  sidebar.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
  sidebar.querySelectorAll<HTMLElement>(".tab-panel").forEach((p) => (p.hidden = p.id !== tab));
}

function openSearch(): void {
  showTab("search");
  search.focus();
}

const reportLocation = debounce((cfi: string, fraction: number) => sendToHost({ type: "relocate", cfi, fraction }), RELOCATE_DEBOUNCE_MS);

async function open(bookUrl: string, started: Promise<StartOptions>): Promise<void> {
  const [file, options] = await Promise.all([fetchBook(bookUrl), started]);
  applyTheme(options.theme ?? {});
  const initial = normaliseSettings(options.settings);
  settings = initial;
  paint();
  panel.render(initial);

  const reader = document.createElement("foliate-view") as View;
  stage.append(reader);
  await reader.open(file);
  view = reader;

  reader.addEventListener("load", (event) => {
    const { doc } = (event as CustomEvent<{ doc: Document }>).detail;
    const { index } = (event as CustomEvent<{ index: number }>).detail;
    doc.addEventListener("keydown", onKeydown);
    attachImageHandlers(doc, (images, imageIndex) => viewer.open(images, imageIndex));
    notes?.attach(doc, index);
  });
  reader.addEventListener("relocate", (event) => {
    const detail = (event as CustomEvent<RelocateDetail>).detail;
    $("chapter").textContent = detail.tocItem?.label ?? "";
    $("progress").textContent = formatProgress(detail.fraction);
    if (!scrubbing) scrubber.value = String(Math.round(detail.fraction * 1000));
    markToc(detail.tocItem?.href);
    notes?.relocated(detail);
    if (detail.cfi) reportLocation(detail.cfi, detail.fraction);
    checkAlignment();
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
  notes = new NotesController({
    view: reader,
    title,
    isDark: () => theme.dark,
    send: sendToHost,
    toast: showToast,
    menu,
    panel: $("notes"),
    bookmarkButton: $<HTMLButtonElement>("bookmark-toggle"),
  });
  notes.load(options.annotations === undefined ? EMPTY : normaliseAnnotations(options.annotations));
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
tocToggle.addEventListener("click", () => setSidebarOpen(sidebar.hidden));
$("search-toggle").addEventListener("click", openSearch);
sidebar.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab as Tab)));
// The slider is for dragging only. Page keys pressed while it has focus turn pages, as they do
// everywhere else: as a range input it used to eat them, re-jump to its own position and get stuck.
scrubber.addEventListener("keydown", (event) => {
  if (!SLIDER_KEYS.has(event.key)) return;
  event.preventDefault();
  event.stopPropagation();
  const action = actionForKey(event);
  if (action) run(action);
});
scrubber.addEventListener("input", () => {
  scrubbing = true;
  $("progress").textContent = formatProgress(Number(scrubber.value) / 1000);
});
scrubber.addEventListener("change", () => {
  // "change" also fires on blur; only a real drag moves the book.
  if (!scrubbing) return;
  scrubbing = false;
  void view?.goToFraction(Number(scrubber.value) / 1000);
  scrubber.blur();
});
// Toolbar buttons should not keep keyboard focus after a mouse click (Space would re-press them).
$("bar").addEventListener("mousedown", (event) => {
  if ((event.target as Element).closest("button")) event.preventDefault();
});

open(params.get("book") ?? "/book.epub", started).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  status.textContent = `Could not open this book: ${message}`;
  sendToHost({ type: "error", message });
});
announceReady();
