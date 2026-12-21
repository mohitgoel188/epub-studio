import type { TocItem } from "foliate-js/view.js";

/**
 * Renders the book's table of contents as nested lists of buttons. Returns a function that marks
 * the entry for the current location (by href) and scrolls it into view.
 */
export function renderToc(
  container: HTMLElement,
  toc: readonly TocItem[] | undefined,
  onSelect: (href: string) => void,
): (currentHref: string | undefined) => void {
  container.replaceChildren();
  const byHref = new Map<string, HTMLButtonElement>();

  const build = (items: readonly TocItem[], depth: number): HTMLOListElement => {
    const list = document.createElement("ol");
    for (const item of items) {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = item.label?.trim() || "Untitled";
      button.style.paddingInlineStart = `${8 + depth * 14}px`;
      button.dataset.href = item.href;
      button.addEventListener("click", () => onSelect(item.href));
      if (item.href && !byHref.has(item.href)) byHref.set(item.href, button);
      li.append(button);
      if (item.subitems?.length) li.append(build(item.subitems, depth + 1));
      list.append(li);
    }
    return list;
  };

  if (!toc?.length) {
    const empty = document.createElement("p");
    empty.className = "toc-empty";
    empty.textContent = "This book has no table of contents.";
    container.append(empty);
  } else {
    container.append(build(toc, 0));
  }

  let current: HTMLButtonElement | undefined;
  return (href) => {
    const next = href ? byHref.get(href) : undefined;
    if (next === current) return;
    current?.removeAttribute("aria-current");
    current = next;
    if (current) {
      current.setAttribute("aria-current", "true");
      current.scrollIntoView?.({ block: "nearest" });
    }
  };
}
