/** Book metadata titles may be a string or a language map ({ en: "...", ja: "..." }). */
export function bookTitle(title: string | Record<string, string> | undefined): string {
  if (!title) return "";
  if (typeof title === "string") return title;
  const first = Object.keys(title)[0];
  return first ? title[first] : "";
}

export function formatProgress(fraction: number): string {
  if (!Number.isFinite(fraction)) return "";
  const clamped = Math.min(1, Math.max(0, fraction));
  return `${Math.round(clamped * 100)}%`;
}

/** Fetches the book and wraps it as a File, which foliate-js reads with random access. */
export async function fetchBook(url: string): Promise<File> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`The book could not be loaded (HTTP ${response.status}).`);
  const blob = await response.blob();
  if (blob.size === 0) throw new Error("The book file is empty.");
  return new File([blob], "book.epub", { type: "application/epub+zip" });
}
