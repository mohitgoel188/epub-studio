import type { RelocateDetail, View } from "foliate-js/view.js";
import { Overlayer } from "foliate-js/overlayer.js";
import {
  type Annotations,
  addHighlight,
  bookmarkOnPage,
  citation,
  colourValue,
  EMPTY,
  type Highlight,
  type HighlightColour,
  recolourHighlight,
  removeBookmark,
  removeHighlight,
  toggleBookmark,
} from "./annotations";
import type { HostMessage } from "./host";
import { renderNotes } from "./notesPanel";
import { type MenuChoice, SelectionMenu, toPageRect } from "./selectionMenu";

const SAVE_DEBOUNCE_MS = 300;
const BLOCKS = "h1,h2,h3,h4,h5,h6,p,li,dt,dd,blockquote,figcaption,div,br,td,th";

/** The text of a range with a space between blocks, so "Title" + "Text" never reads "TitleText". */
export function visibleText(range: Range): string {
  const fragment = range.cloneContents();
  fragment.querySelectorAll(BLOCKS).forEach((el) => el.append(" "));
  return (fragment.textContent ?? "").replace(/\s+/g, " ").trim();
}

export interface NotesDeps {
  view: View;
  title: string;
  isDark: () => boolean;
  send: (message: HostMessage) => void;
  toast: (message: string) => void;
  menu: SelectionMenu;
  panel: HTMLElement;
  bookmarkButton: HTMLButtonElement;
}

/**
 * Owns the book's bookmarks and highlights: draws highlights through foliate-js's overlayer,
 * shows the selection menu, keeps the notes panel and the bookmark button current, and sends
 * every change to the IDE (which writes the sidecar file).
 */
export class NotesController {
  private annotations: Annotations = EMPTY;
  private location: RelocateDetail | null = null;
  private saveTimer = 0;

  constructor(private readonly deps: NotesDeps) {
    const { view } = deps;
    view.addEventListener("create-overlay", () => this.drawAll());
    view.addEventListener("draw-annotation", (event) => {
      const { draw, annotation } = (event as CustomEvent<{ draw: (fn: unknown, o: unknown) => void; annotation: { colour: HighlightColour } }>).detail;
      draw(Overlayer.highlight, { color: colourValue(annotation.colour, deps.isDark()) });
    });
    view.addEventListener("show-annotation", (event) => {
      const { value, range } = (event as CustomEvent<{ value: string; range: Range }>).detail;
      const highlight = this.annotations.highlights.find((h) => h.cfi === value);
      if (highlight && range) this.showHighlightMenu(highlight, range);
    });
    deps.bookmarkButton.addEventListener("click", () => this.toggleBookmark());
  }

  load(initial: Annotations): void {
    this.annotations = initial;
    this.refresh(false);
  }

  /** Hooks a newly loaded section: text selection opens the menu. */
  attach(doc: Document, index: number): void {
    const maybeShow = () => window.setTimeout(() => this.onSelection(doc, index), 0);
    doc.addEventListener("pointerup", maybeShow);
    doc.addEventListener("keyup", (event) => {
      if (event.shiftKey) maybeShow();
    });
    doc.addEventListener("pointerdown", () => this.deps.menu.hide());
  }

  relocated(detail: RelocateDetail): void {
    this.location = detail;
    this.updateBookmarkButton();
  }

  /** Theme changed: highlight colours depend on it. */
  redraw(): void {
    this.drawAll(true);
    this.renderPanel();
  }

  private onSelection(doc: Document, index: number): void {
    const selection = doc.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    const text = range.toString().trim();
    if (!text) return;
    const anchor = toPageRect(range.getBoundingClientRect(), doc.defaultView?.frameElement ?? null);
    this.deps.menu.show(anchor, "selection", this.deps.isDark(), (choice) => {
      this.onSelectionChoice(choice, { cfi: this.deps.view.getCFI(index, range), text });
      selection.removeAllRanges();
    });
  }

  private onSelectionChoice(choice: MenuChoice, picked: { cfi: string; text: string }): void {
    if (choice.colour) {
      const chapter = this.location?.tocItem?.label ?? "";
      this.update(addHighlight(this.annotations, { cfi: picked.cfi, colour: choice.colour, text: picked.text, chapter }));
      void this.deps.view.addAnnotation({ value: picked.cfi, colour: choice.colour });
    } else if (choice.action === "copy") {
      this.copy(picked.text, "Copied");
    } else if (choice.action === "cite") {
      this.copy(citation(picked.text, this.deps.title, this.location?.tocItem?.label ?? ""), "Copied with citation");
    }
  }

  private showHighlightMenu(highlight: Highlight, range: Range): void {
    const frame = range.startContainer.ownerDocument?.defaultView?.frameElement ?? null;
    this.deps.menu.show(toPageRect(range.getBoundingClientRect(), frame), "highlight", this.deps.isDark(), (choice) => {
      if (choice.colour) {
        this.update(recolourHighlight(this.annotations, highlight.id, choice.colour));
        void this.deps.view.addAnnotation({ value: highlight.cfi, colour: choice.colour });
      } else if (choice.action === "remove") {
        this.removeHighlightById(highlight.id);
      } else if (choice.action === "cite") {
        this.copy(citation(highlight.text, this.deps.title, highlight.chapter), "Copied with citation");
      }
    });
  }

  private removeHighlightById(id: string): void {
    const highlight = this.annotations.highlights.find((h) => h.id === id);
    if (highlight) void this.deps.view.deleteAnnotation({ value: highlight.cfi });
    this.update(removeHighlight(this.annotations, id));
  }

  private toggleBookmark(): void {
    const location = this.location;
    if (!location?.cfi) return;
    const before = this.annotations.bookmarks.length;
    const next = toggleBookmark(this.annotations, {
      cfi: location.cfi,
      chapter: location.tocItem?.label ?? "",
      excerpt: location.range ? visibleText(location.range) : "",
      fraction: location.fraction,
    });
    this.update(next);
    this.deps.toast(next.bookmarks.length > before ? "Bookmark added" : "Bookmark removed");
  }

  private copy(text: string, done: string): void {
    this.deps.send({ type: "copy-text", text });
    this.deps.toast(done);
  }

  private drawAll(replace = false): void {
    for (const h of this.annotations.highlights) {
      if (replace) void this.deps.view.deleteAnnotation({ value: h.cfi });
      void this.deps.view.addAnnotation({ value: h.cfi, colour: h.colour });
    }
  }

  private update(next: Annotations): void {
    this.annotations = next;
    this.refresh(true);
  }

  private refresh(persist: boolean): void {
    this.renderPanel();
    this.updateBookmarkButton();
    if (!persist) return;
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(
      () => this.deps.send({ type: "annotations", annotations: this.annotations }),
      SAVE_DEBOUNCE_MS,
    );
  }

  private renderPanel(): void {
    renderNotes(this.deps.panel, this.annotations, this.deps.isDark(), {
      go: (cfi) => void this.deps.view.goTo(cfi),
      removeBookmark: (id) => this.update(removeBookmark(this.annotations, id)),
      removeHighlight: (id) => this.removeHighlightById(id),
    });
  }

  private updateBookmarkButton(): void {
    const marked = bookmarkOnPage(this.annotations, this.location?.cfi) !== undefined;
    this.deps.bookmarkButton.setAttribute("aria-pressed", String(marked));
    this.deps.bookmarkButton.title = marked ? "Remove bookmark (b)" : "Bookmark this page (b)";
  }

  toggleBookmarkFromKeyboard(): void {
    this.toggleBookmark();
  }
}
