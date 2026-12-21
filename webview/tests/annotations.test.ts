import { describe, expect, it } from "vitest";
import {
  addHighlight,
  bookmarkOnPage,
  citation,
  EMPTY,
  normaliseAnnotations,
  recolourHighlight,
  removeHighlight,
  toggleBookmark,
} from "../src/annotations";

const now = new Date("2026-12-21T10:00:00Z");

describe("normaliseAnnotations", () => {
  it("drops invalid entries and fixes colours", () => {
    const a = normaliseAnnotations({
      highlights: [
        { cfi: "epubcfi(/6/4!/4/2,/1:0,/1:5)", colour: "purple", text: "Hello" },
        { cfi: "javascript:alert(1)" },
        "nonsense",
      ],
      bookmarks: [{ cfi: "epubcfi(/6/2!/4/2/1:0)", fraction: 7 }, { cfi: 3 }],
    });
    expect(a.highlights).toHaveLength(1);
    expect(a.highlights[0].colour).toBe("yellow");
    expect(a.bookmarks).toHaveLength(1);
    expect(a.bookmarks[0].fraction).toBe(1);
  });

  it("returns empty annotations for garbage", () => {
    expect(normaliseAnnotations(null)).toEqual(EMPTY);
    expect(normaliseAnnotations([1, 2])).toEqual(EMPTY);
  });

  it("sorts by position in the book", () => {
    const a = normaliseAnnotations({
      highlights: [
        { cfi: "epubcfi(/6/6!/4/2,/1:0,/1:3)", text: "later" },
        { cfi: "epubcfi(/6/2!/4/2,/1:0,/1:3)", text: "earlier" },
      ],
    });
    expect(a.highlights.map((h) => h.text)).toEqual(["earlier", "later"]);
  });
});

describe("highlights", () => {
  const cfi = "epubcfi(/6/4!/4/2,/1:0,/1:5)";

  it("adds, recolours and removes without mutating", () => {
    const one = addHighlight(EMPTY, { cfi, colour: "green", text: "Hello", chapter: "One" }, now);
    expect(EMPTY.highlights).toHaveLength(0);
    expect(one.highlights[0]).toMatchObject({ cfi, colour: "green", created: now.toISOString() });
    const blue = recolourHighlight(one, one.highlights[0].id, "blue");
    expect(blue.highlights[0].colour).toBe("blue");
    expect(one.highlights[0].colour).toBe("green");
    expect(removeHighlight(blue, blue.highlights[0].id).highlights).toHaveLength(0);
  });

  it("replaces a highlight on exactly the same text", () => {
    const one = addHighlight(EMPTY, { cfi, colour: "green", text: "Hello", chapter: "" });
    const two = addHighlight(one, { cfi, colour: "pink", text: "Hello", chapter: "" });
    expect(two.highlights).toHaveLength(1);
    expect(two.highlights[0].colour).toBe("pink");
  });
});

describe("bookmarks", () => {
  const page = { cfi: "epubcfi(/6/4!/4/2,/2/1:0,/8/1:120)", chapter: "Chapter 2", excerpt: "  Some   text on the page ", fraction: 0.4 };

  it("toggles a bookmark for the visible page", () => {
    const marked = toggleBookmark(EMPTY, page, now);
    expect(marked.bookmarks).toHaveLength(1);
    expect(marked.bookmarks[0]).toMatchObject({ cfi: "epubcfi(/6/4!/4/2/2/1:0)", excerpt: "Some text on the page", chapter: "Chapter 2" });
    expect(bookmarkOnPage(marked, page.cfi)).toBeDefined();
    expect(toggleBookmark(marked, page, now).bookmarks).toHaveLength(0);
  });

  it("does not see a bookmark from another page", () => {
    const marked = toggleBookmark(EMPTY, page, now);
    expect(bookmarkOnPage(marked, "epubcfi(/6/6!/4/2,/2/1:0,/4/1:10)")).toBeUndefined();
    expect(bookmarkOnPage(marked, undefined)).toBeUndefined();
  });
});

describe("citation", () => {
  it("quotes the passage and names the source", () => {
    expect(citation("  To be,\n or not  ", "Hamlet", "Act 3")).toBe("“To be, or not”\n— Hamlet, Act 3");
    expect(citation("x", "", "")).toBe("“x”");
  });
});
