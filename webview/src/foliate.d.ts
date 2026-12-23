// foliate-js ships plain ES modules without types; this declares the part we use.
declare module "foliate-js/view.js" {
  export interface TocItem {
    label: string;
    href: string;
    subitems?: TocItem[];
  }

  export interface Book {
    metadata?: { title?: string | Record<string, string> };
    toc?: TocItem[];
    dir?: string;
  }

  export interface RelocateDetail {
    fraction: number;
    range?: Range;
    tocItem?: { label?: string; href?: string };
    cfi?: string;
  }

  export interface Renderer extends HTMLElement {
    start?: number;
    size?: number;
    setStyles?(css: string): void;
  }

  export class View extends HTMLElement {
    book: Book;
    renderer: Renderer;
    open(book: File | Blob | string): Promise<void>;
    init(options: { lastLocation?: string; showTextStart?: boolean }): Promise<void>;
    goLeft(): Promise<void>;
    goRight(): Promise<void>;
    prev(): Promise<void>;
    next(): Promise<void>;
    goTo(target: string): Promise<unknown>;
    goToFraction(fraction: number): Promise<void>;
    getCFI(index: number, range?: Range): string;
    addAnnotation(annotation: { value: string; [key: string]: unknown }, remove?: boolean): Promise<unknown>;
    deleteAnnotation(annotation: { value: string }): Promise<unknown>;
    search(options: { query: string; draw?: unknown; drawOptions?: Record<string, unknown> }): AsyncIterable<unknown>;
    clearSearch(): void;
    lastLocation?: RelocateDetail & { range?: Range };
  }
}

declare module "foliate-js/epubcfi.js" {
  /** Start (or end, with toEnd) point of a range CFI; a point CFI is returned unchanged. */
  export function collapse(cfi: string, toEnd?: boolean): string;
  /** Negative, zero or positive, in reading order. */
  export function compare(a: string, b: string): number;
}

declare module "foliate-js/overlayer.js" {
  export class Overlayer {
    static highlight(rects: unknown, options?: { color?: string }): SVGElement;
    static outline(rects: unknown, options?: { color?: string; width?: number; radius?: number }): SVGElement;
  }
}
