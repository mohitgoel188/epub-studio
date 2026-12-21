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
    tocItem?: { label?: string; href?: string };
    cfi?: string;
  }

  export interface Renderer extends HTMLElement {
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
  }
}
