/** The IDE side of the bridge. `window.__host` is injected by the plugin after the page loads. */
export type HostMessage =
  | { type: "ready" }
  | { type: "opened"; title: string }
  | { type: "error"; message: string };

declare global {
  interface Window {
    __host?: (message: HostMessage) => void;
    __epubReady?: boolean;
    epubStudio?: ReaderApi;
  }
}

/** Calls the IDE makes into the page (see EpubReaderEditor.call). */
export interface ReaderApi {
  setTheme(theme: Theme): void;
}

export interface Theme {
  dark: boolean;
  background: string;
  foreground: string;
}

export function sendToHost(message: HostMessage): void {
  if (window.__host) {
    window.__host(message);
  } else if (message.type === "error") {
    console.error(message.message); // dev harness: no IDE attached
  }
}

/** Marks the page ready; the injected bridge answers with `ready` whichever runs first. */
export function announceReady(): void {
  window.__epubReady = true;
  window.dispatchEvent(new Event("epub-webview-ready"));
}
