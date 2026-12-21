import { DEFAULT_SETTINGS, LIMITS, type ReaderSettings, withChange } from "./settings";

type StepKey = keyof typeof LIMITS;

const formatters: Record<StepKey, (value: number) => string> = {
  fontScale: (v) => `${v}%`,
  lineHeight: (v) => v.toFixed(1),
  maxWidth: (v) => `${v}px`,
};

/**
 * Wires the settings popover. `onChange` gets each new (immutable) settings value; `render`
 * shows a value that came from elsewhere (stored settings at start).
 */
export function createSettingsPanel(
  form: HTMLFormElement,
  toggle: HTMLButtonElement,
  onChange: (settings: ReaderSettings) => void,
): { render(settings: ReaderSettings): void; close(): void } {
  let current: ReaderSettings = DEFAULT_SETTINGS;

  const render = (settings: ReaderSettings) => {
    current = settings;
    form.querySelectorAll<HTMLElement>(".seg").forEach((seg) => {
      const value = String(settings[seg.dataset.key as keyof ReaderSettings]);
      seg.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === value)));
    });
    form.querySelectorAll<HTMLElement>(".step").forEach((step) => {
      const key = step.dataset.key as StepKey;
      (step.querySelector("output") as HTMLOutputElement).textContent = formatters[key](settings[key]);
    });
    (form.querySelector('[data-key="justify"]') as HTMLInputElement).checked = settings.justify;
  };

  const update = (next: ReaderSettings) => {
    render(next);
    onChange(next);
  };

  form.addEventListener("click", (event) => {
    const button = (event.target as Element).closest("button");
    if (!button) return;
    const seg = button.closest<HTMLElement>(".seg");
    const step = button.closest<HTMLElement>(".step");
    if (seg && button.dataset.value) {
      const key = seg.dataset.key as keyof ReaderSettings;
      const raw = button.dataset.value;
      const value = key === "columns" ? Number(raw) : raw;
      update(withChange(current, key, value as never));
    } else if (step && button.dataset.dir) {
      const key = step.dataset.key as StepKey;
      const value = current[key] + Number(button.dataset.dir) * LIMITS[key].step;
      update(withChange(current, key, value));
    } else if (button.id === "settings-reset") {
      update(DEFAULT_SETTINGS);
    }
  });
  form.addEventListener("change", (event) => {
    const input = event.target as HTMLInputElement;
    if (input.dataset.key === "justify") update(withChange(current, "justify", input.checked));
  });
  form.addEventListener("submit", (event) => event.preventDefault());

  const setOpen = (open: boolean) => {
    form.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", () => setOpen(form.hidden));
  document.addEventListener("pointerdown", (event) => {
    if (!form.hidden && !form.contains(event.target as Node) && event.target !== toggle) setOpen(false);
  });

  return { render, close: () => setOpen(false) };
}
