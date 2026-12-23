import type { Annotations } from "./annotations";
import type { ReaderSettings } from "./settings";

/** Page → IDE messages, sent through `window.__host` (injected by EpubReaderEditor). */
export type HostMessage =
  | { type: "ready" }
  | { type: "opened"; title: string }
  | { type: "error"; message: string }
  | { type: "relocate"; cfi: string; fraction: number }
  | { type: "settings"; settings: ReaderSettings }
  | { type: "open-link"; href: string }
  | { type: "copy-image"; dataUrl: string }
  | { type: "save-image"; name: string; dataUrl: string }
  | { type: "copy-text"; text: string }
  | { type: "annotations"; annotations: Annotations }
  | { type: "diagnostic"; message: string };

export interface Theme {
  dark: boolean;
  background: string;
  foreground: string;
}

/** What the IDE passes to `start`: everything the page needs before it shows the book. */
export interface StartOptions {
  theme?: Partial<Theme>;
  settings?: unknown;
  lastLocation?: string | null;
  annotations?: unknown;
}

/** IDE → page calls (see EpubReaderEditor.call). */
export interface ReaderApi {
  start(options: StartOptions): void;
  setTheme(theme: Partial<Theme>): void;
}

declare global {
  interface Window {
    __host?: (message: HostMessage) => void;
    __epubReady?: boolean;
    epubStudio?: ReaderApi;
  }
}

export function sendToHost(message: HostMessage): void {
  if (window.__host) {
    window.__host(message);
  } else if (message.type === "error") {
    console.error(message.message); // browser harness: no IDE attached
  }
}

/** Marks the page ready; the injected bridge answers with `ready` whichever runs first. */
export function announceReady(): void {
  window.__epubReady = true;
  window.dispatchEvent(new Event("epub-webview-ready"));
}
