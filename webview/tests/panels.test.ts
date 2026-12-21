import { describe, expect, it, vi } from "vitest";
import { addHighlight, EMPTY, toggleBookmark } from "../src/annotations";
import { renderNotes } from "../src/notesPanel";
import { renderHit } from "../src/searchPanel";
import { toPageRect } from "../src/selectionMenu";

describe("search hits", () => {
  it("shows book text as text, never as markup", () => {
    const onSelect = vi.fn();
    const hit = renderHit({ cfi: "epubcfi(/6/2)", excerpt: { pre: "<img src=x onerror=alert(1)> before ", match: "word", post: " after" } }, onSelect);
    expect(hit.querySelector("img")).toBeNull();
    expect(hit.querySelector("mark")?.textContent).toBe("word");
    expect(hit.textContent).toContain("<img src=x");
    hit.click();
    expect(onSelect).toHaveBeenCalledWith("epubcfi(/6/2)");
  });
});

describe("notes panel", () => {
  it("lists bookmarks and highlights and wires their buttons", () => {
    let a = addHighlight(EMPTY, { cfi: "epubcfi(/6/4!/4/2,/1:0,/1:5)", colour: "blue", text: "<b>Hello</b>", chapter: "Two" });
    a = toggleBookmark(a, { cfi: "epubcfi(/6/2!/4/2,/2/1:0,/4/1:10)", chapter: "One", excerpt: "Start", fraction: 0.1 });
    const container = document.createElement("div");
    const actions = { go: vi.fn(), removeBookmark: vi.fn(), removeHighlight: vi.fn() };
    renderNotes(container, a, false, actions);
    expect(container.querySelectorAll("h4")[0].textContent).toBe("Bookmarks (1)");
    expect(container.querySelectorAll("h4")[1].textContent).toBe("Highlights (1)");
    expect(container.querySelector("b")).toBeNull();
    const [bookmarkGo, highlightGo] = Array.from(container.querySelectorAll<HTMLButtonElement>(".note-go"));
    highlightGo.click();
    expect(actions.go).toHaveBeenCalledWith("epubcfi(/6/4!/4/2,/1:0,/1:5)");
    bookmarkGo.click();
    (container.querySelectorAll<HTMLButtonElement>(".note-remove")[1]).click();
    expect(actions.removeHighlight).toHaveBeenCalledWith(a.highlights[0].id);
  });

  it("explains how to add notes when there are none", () => {
    const container = document.createElement("div");
    renderNotes(container, EMPTY, false, { go() {}, removeBookmark() {}, removeHighlight() {} });
    expect(container.textContent).toContain("Select text in the book");
  });
});

describe("toPageRect", () => {
  it("offsets a rect inside a frame by the frame's position", () => {
    const frame = { getBoundingClientRect: () => ({ left: 100, top: 50 }) } as unknown as Element;
    const rect = { left: 10, top: 20, bottom: 40, width: 30 } as DOMRect;
    expect(toPageRect(rect, frame)).toEqual({ left: 110, top: 70, bottom: 90, width: 30 });
    expect(toPageRect(rect, null)).toEqual({ left: 10, top: 20, bottom: 40, width: 30 });
  });
});
