/**
 * Page turns are async and foliate-js ignores a turn that arrives while another is running, so
 * fast or held keys used to be dropped. The queue runs turns one after another and keeps at most
 * [MAX_PENDING] waiting, so a held key keeps turning but never builds a runaway backlog.
 */
export const MAX_PENDING = 2;

export interface NavQueue<A> {
  push(action: A): void;
  readonly busy: boolean;
  readonly pending: number;
}

export function createNavQueue<A>(perform: (action: A) => Promise<unknown>, onError: (e: unknown) => void = console.error): NavQueue<A> {
  const waiting: A[] = [];
  let running = false;

  const pump = async (): Promise<void> => {
    running = true;
    while (waiting.length) {
      const next = waiting.shift() as A;
      try {
        await perform(next);
      } catch (error) {
        onError(error);
      }
    }
    running = false;
  };

  return {
    push(action) {
      if (running && waiting.length >= MAX_PENDING) waiting[waiting.length - 1] = action;
      else waiting.push(action);
      if (!running) void pump();
    },
    get busy() {
      return running;
    },
    get pending() {
      return waiting.length;
    },
  };
}

/** How far (px) the paginator's scroll position is from the nearest page boundary. */
export function pageOffset(start: number, size: number): number {
  if (!(size > 0) || !Number.isFinite(start)) return 0;
  const r = ((start % size) + size) % size;
  return Math.min(r, size - r);
}

/** Keys a range input would otherwise eat; in the reader they belong to page turning. */
export const SLIDER_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
