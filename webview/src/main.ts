import "foliate-js/view.js";
import type { RelocateDetail, View } from "foliate-js/view.js";
import { bookTitle, fetchBook, formatProgress } from "./book";
import { announceReady, sendToHost, type Theme } from "./host";
import { actionForKey, type KeyAction } from "./keys";
import { bookCss, normaliseTheme } from "./theme";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const stage = $<HTMLElement>("stage");
const status = $<HTMLElement>("status");
const flowButton = $<HTMLButtonElement>("flow");

let view: View | null = null;
let theme: Theme = normaliseTheme({});
let flow: "paginated" | "scrolled" = "paginated";

function applyTheme(next: Partial<Theme>): void {
  theme = normaliseTheme(next);
  const root = document.documentElement.style;
  root.setProperty("--bg", theme.background);
  root.setProperty("--fg", theme.foreground);
  root.setProperty("color-scheme", theme.dark ? "dark" : "light");
  view?.renderer.setStyles?.(bookCss(theme));
}

function run(action: KeyAction): void {
  if (!view) return;
  const go = { left: view.goLeft, right: view.goRight, prev: view.prev, next: view.next }[action];
  void go.call(view);
}

function onKeydown(event: KeyboardEvent): void {
  const action = actionForKey(event);
  if (!action) return;
  event.preventDefault();
  run(action);
}

function setFlow(next: typeof flow): void {
  flow = next;
  view?.renderer.setAttribute("flow", flow);
  flowButton.textContent = flow === "paginated" ? "Scroll" : "Pages";
}

async function open(bookUrl: string): Promise<void> {
  const file = await fetchBook(bookUrl);
  const reader = document.createElement("foliate-view") as View;
  stage.append(reader);
  await reader.open(file);
  view = reader;

  reader.addEventListener("load", (event) => {
    const { doc } = (event as CustomEvent<{ doc: Document }>).detail;
    doc.addEventListener("keydown", onKeydown);
  });
  reader.addEventListener("relocate", (event) => {
    const detail = (event as CustomEvent<RelocateDetail>).detail;
    $("chapter").textContent = detail.tocItem?.label ?? "";
    $("progress").textContent = formatProgress(detail.fraction);
  });

  const title = bookTitle(reader.book.metadata?.title);
  $("book-title").textContent = title;
  document.title = title || "EPUB Studio";
  reader.renderer.setAttribute("max-column-count", "2");
  reader.renderer.setAttribute("gap", "6%");
  setFlow(flow);
  applyTheme(theme);
  status.remove();
  await reader.init({ showTextStart: true });
  sendToHost({ type: "opened", title });
}

window.epubStudio = { setTheme: applyTheme };
document.addEventListener("keydown", onKeydown);
$("prev").addEventListener("click", () => run("left"));
$("next").addEventListener("click", () => run("right"));
flowButton.addEventListener("click", () => setFlow(flow === "paginated" ? "scrolled" : "paginated"));

const bookUrl = new URLSearchParams(location.search).get("book") ?? "/book.epub";
open(bookUrl).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  status.textContent = `Could not open this book: ${message}`;
  sendToHost({ type: "error", message });
});
announceReady();
