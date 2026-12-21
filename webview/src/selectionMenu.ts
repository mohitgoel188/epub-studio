import { HIGHLIGHT_COLOURS, type HighlightColour, colourValue } from "./annotations";

export interface MenuChoice {
  colour?: HighlightColour;
  action?: "copy" | "cite" | "remove";
}

/** Where to show the menu: a rect in the top page's coordinates. */
export interface Anchor {
  left: number;
  top: number;
  bottom: number;
  width: number;
}

/** Converts a rect inside a book frame to the top page's coordinates. */
export function toPageRect(rect: DOMRect, frame: Element | null): Anchor {
  const offset = frame?.getBoundingClientRect() ?? { left: 0, top: 0 };
  return { left: rect.left + offset.left, top: rect.top + offset.top, bottom: rect.bottom + offset.top, width: rect.width };
}

/**
 * The small floating menu shown over a text selection (colours, Copy, Copy with citation) or an
 * existing highlight (colours, Copy with citation, Remove).
 */
export class SelectionMenu {
  private onChoose: ((choice: MenuChoice) => void) | null = null;

  constructor(private readonly root: HTMLElement) {
    root.hidden = true;
    root.addEventListener("pointerdown", (event) => event.preventDefault()); // keep the book selection
    root.addEventListener("click", (event) => {
      const button = (event.target as Element).closest("button");
      if (!button) return;
      const choice: MenuChoice = button.dataset.colour
        ? { colour: button.dataset.colour as HighlightColour }
        : { action: button.dataset.action as MenuChoice["action"] };
      const handler = this.onChoose;
      this.hide();
      handler?.(choice);
    });
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  show(anchor: Anchor, mode: "selection" | "highlight", dark: boolean, onChoose: (choice: MenuChoice) => void): void {
    this.onChoose = onChoose;
    const swatches = HIGHLIGHT_COLOURS.map(
      (c) => `<button type="button" class="swatch-btn" data-colour="${c}" title="Highlight ${c}" style="background:${colourValue(c, dark)}"></button>`,
    ).join("");
    const actions =
      mode === "selection"
        ? `<button type="button" data-action="copy">Copy</button><button type="button" data-action="cite">Copy with citation</button>`
        : `<button type="button" data-action="cite">Copy with citation</button><button type="button" data-action="remove">Remove</button>`;
    this.root.innerHTML = `<span class="swatches">${swatches}</span>${actions}`;
    this.root.hidden = false;
    const { width, height } = this.root.getBoundingClientRect();
    const left = Math.min(Math.max(8, anchor.left + anchor.width / 2 - width / 2), window.innerWidth - width - 8);
    const above = anchor.top - height - 8;
    const top = above > 40 ? above : Math.min(anchor.bottom + 8, window.innerHeight - height - 8);
    this.root.style.left = `${left}px`;
    this.root.style.top = `${top}px`;
  }

  hide(): void {
    this.root.hidden = true;
    this.onChoose = null;
  }
}
