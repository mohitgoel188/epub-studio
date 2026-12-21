/** What a key press does in the reader. Left/right follow the book's direction (RTL books flip). */
export type KeyAction = "left" | "right" | "prev" | "next";

export interface KeyLike {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

/** Keys with Ctrl/Cmd/Alt are left alone so IDE shortcuts still work inside the reader. */
export function actionForKey(event: KeyLike): KeyAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  switch (event.key) {
    case "ArrowLeft":
    case "h":
      return "left";
    case "ArrowRight":
    case "l":
      return "right";
    case "PageUp":
      return "prev";
    case "PageDown":
      return "next";
    case " ":
      return event.shiftKey ? "prev" : "next";
    default:
      return null;
  }
}
