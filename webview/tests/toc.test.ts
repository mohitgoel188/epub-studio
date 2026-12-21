import { describe, expect, it, vi } from "vitest";
import { renderToc } from "../src/toc";

describe("renderToc", () => {
  const toc = [
    { label: "One", href: "ch1.xhtml" },
    { label: "Two", href: "ch2.xhtml", subitems: [{ label: "Two A", href: "ch2.xhtml#a" }] },
  ];

  it("renders nested entries and navigates on click", () => {
    const container = document.createElement("div");
    const onSelect = vi.fn();
    renderToc(container, toc, onSelect);
    const buttons = Array.from(container.querySelectorAll("button"));
    expect(buttons.map((b) => b.textContent)).toEqual(["One", "Two", "Two A"]);
    expect(container.querySelectorAll("ol ol")).toHaveLength(1);
    buttons[2].click();
    expect(onSelect).toHaveBeenCalledWith("ch2.xhtml#a");
  });

  it("marks exactly one current entry", () => {
    const container = document.createElement("div");
    const mark = renderToc(container, toc, () => {});
    mark("ch2.xhtml");
    mark("ch1.xhtml");
    const current = container.querySelectorAll('[aria-current="true"]');
    expect(current).toHaveLength(1);
    expect(current[0].textContent).toBe("One");
    mark(undefined);
    expect(container.querySelectorAll('[aria-current="true"]')).toHaveLength(0);
  });

  it("says so when there is no TOC", () => {
    const container = document.createElement("div");
    renderToc(container, [], () => {});
    expect(container.textContent).toContain("no table of contents");
  });
});
