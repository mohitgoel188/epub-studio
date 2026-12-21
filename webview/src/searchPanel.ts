import { Overlayer } from "foliate-js/overlayer.js";
import type { View } from "foliate-js/view.js";

export interface SearchExcerpt {
  pre: string;
  match: string;
  post: string;
}

export interface SearchHit {
  cfi: string;
  excerpt: SearchExcerpt;
}

type SearchEvent = "done" | { progress: number } | { label: string; subitems: SearchHit[] };

const MAX_HITS = 500;

/** One result row; book text is only ever set as textContent, never parsed as HTML. */
export function renderHit(hit: SearchHit, onSelect: (cfi: string) => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "hit";
  const mark = document.createElement("mark");
  mark.textContent = hit.excerpt.match;
  button.append(document.createTextNode(hit.excerpt.pre), mark, document.createTextNode(hit.excerpt.post));
  button.addEventListener("click", () => onSelect(hit.cfi));
  return button;
}

/**
 * Full-book search. Each new query cancels the previous one (a generation counter), results are
 * grouped by chapter and capped at [MAX_HITS], and matches are outlined in the book.
 */
export class SearchPanel {
  private generation = 0;

  constructor(
    private readonly input: HTMLInputElement,
    private readonly results: HTMLElement,
    private readonly status: HTMLElement,
    private readonly getView: () => View | null,
  ) {
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        void this.run(input.value);
      } else if (event.key === "Escape") {
        this.clear();
      }
    });
  }

  focus(): void {
    this.input.focus();
    this.input.select();
  }

  clear(): void {
    this.generation++;
    this.input.value = "";
    this.results.replaceChildren();
    this.status.textContent = "";
    this.getView()?.clearSearch();
  }

  async run(query: string): Promise<void> {
    const view = this.getView();
    const generation = ++this.generation;
    this.results.replaceChildren();
    view?.clearSearch();
    const text = query.trim();
    if (!view || !text) {
      this.status.textContent = "";
      return;
    }
    this.status.textContent = "Searching…";
    let count = 0;
    const iterator = view.search({ query: text, draw: Overlayer.outline, drawOptions: { color: "#3574f0", width: 2, radius: 3 } }) as AsyncIterable<SearchEvent>;
    for await (const event of iterator) {
      if (generation !== this.generation) return; // a newer search replaced this one
      if (event === "done") break;
      if ("progress" in event) {
        this.status.textContent = `Searching… ${Math.round(event.progress * 100)}%`;
        continue;
      }
      const group = document.createElement("section");
      const heading = document.createElement("h4");
      heading.textContent = event.label || "Untitled";
      group.append(heading);
      for (const hit of event.subitems) {
        if (count >= MAX_HITS) break;
        group.append(renderHit(hit, (cfi) => void view.goTo(cfi)));
        count++;
      }
      this.results.append(group);
      if (count >= MAX_HITS) break;
    }
    if (generation !== this.generation) return;
    this.status.textContent =
      count === 0 ? "No matches." : count >= MAX_HITS ? `First ${MAX_HITS} matches.` : `${count} match${count === 1 ? "" : "es"}.`;
  }
}
