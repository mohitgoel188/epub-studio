import { type Annotations, colourValue } from "./annotations";

export interface NotesActions {
  go(cfi: string): void;
  removeBookmark(id: string): void;
  removeHighlight(id: string): void;
}

const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

function row(label: string, detail: string, onGo: () => void, onRemove: () => void, swatch?: string): HTMLElement {
  const item = document.createElement("div");
  item.className = "note";
  const go = document.createElement("button");
  go.type = "button";
  go.className = "note-go";
  if (swatch) {
    const dot = document.createElement("span");
    dot.className = "swatch";
    dot.style.background = swatch;
    go.append(dot);
  }
  const text = document.createElement("span");
  text.className = "note-text";
  text.textContent = label;
  const small = document.createElement("small");
  small.textContent = detail;
  go.append(text, small);
  go.addEventListener("click", onGo);
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "note-remove";
  remove.title = "Remove";
  remove.textContent = "✕";
  remove.addEventListener("click", onRemove);
  item.append(go, remove);
  return item;
}

/** Lists bookmarks and highlights in reading order. All book text goes in as textContent. */
export function renderNotes(container: HTMLElement, annotations: Annotations, dark: boolean, actions: NotesActions): void {
  const section = (title: string, empty: string, items: HTMLElement[]) => {
    const wrap = document.createElement("section");
    const heading = document.createElement("h4");
    heading.textContent = `${title} (${items.length})`;
    wrap.append(heading);
    if (items.length) wrap.append(...items);
    else {
      const p = document.createElement("p");
      p.className = "toc-empty";
      p.textContent = empty;
      wrap.append(p);
    }
    return wrap;
  };

  const bookmarks = annotations.bookmarks.map((b) =>
    row(b.excerpt || b.chapter || "Bookmark", [b.chapter, percent(b.fraction)].filter(Boolean).join(" · "), () => actions.go(b.cfi), () => actions.removeBookmark(b.id)),
  );
  const highlights = annotations.highlights.map((h) =>
    row(h.text, h.chapter, () => actions.go(h.cfi), () => actions.removeHighlight(h.id), colourValue(h.colour, dark)),
  );
  container.replaceChildren(
    section("Bookmarks", "No bookmarks yet. Use the 🔖 button to mark a page.", bookmarks),
    section("Highlights", "No highlights yet. Select text in the book to highlight it.", highlights),
  );
}
