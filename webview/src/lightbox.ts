import type { BookImage } from "./images";
import { constrain, fit, fitScale, type Size, type View, wheelFactor, zoomAt, zoomTo } from "./viewport";

export interface ViewerActions {
  copy(image: BookImage, img: HTMLImageElement): void;
  save(image: BookImage): void;
}

const ZOOM_STEP = 1.25;
const CLICK_SLOP_PX = 4;

/**
 * Full-screen image viewer: wheel / pinch zooms toward the cursor, drag pans, double-click
 * toggles fit and 2×, ←/→ moves through the page's images, Esc closes.
 */
export class ImageViewer {
  private readonly root: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly img: HTMLImageElement;
  private readonly zoomLabel: HTMLElement;
  private readonly caption: HTMLElement;
  private readonly prevButton: HTMLButtonElement;
  private readonly nextButton: HTMLButtonElement;
  private images: BookImage[] = [];
  private index = 0;
  private view: View = { scale: 1, x: 0, y: 0 };
  private natural: Size = { width: 1, height: 1 };
  private fitted = true;
  private drag: { id: number; x: number; y: number; view: View } | null = null;
  /** Set on pointerdown on the backdrop; a click closes the viewer only if it did not move since. */
  private backdropPress: { x: number; y: number } | null = null;
  private returnFocus: Element | null = null;

  constructor(root: HTMLElement, private readonly actions: ViewerActions) {
    this.root = root;
    root.innerHTML = `
      <div class="lb-stage"><img class="lb-image" alt="" draggable="false" /></div>
      <button class="lb-nav lb-prev" type="button" title="Previous image (←)">‹</button>
      <button class="lb-nav lb-next" type="button" title="Next image (→)">›</button>
      <div class="lb-bar">
        <span class="lb-caption"></span>
        <span class="lb-tools">
          <button type="button" data-act="out" title="Zoom out (−)">−</button>
          <span class="lb-zoom"></span>
          <button type="button" data-act="in" title="Zoom in (+)">+</button>
          <button type="button" data-act="fit" title="Fit to window (0)">Fit</button>
          <button type="button" data-act="actual" title="Actual size (1)">1:1</button>
          <button type="button" data-act="copy" title="Copy image">Copy</button>
          <button type="button" data-act="save" title="Save image…">Save</button>
          <button type="button" data-act="close" title="Close (Esc)">✕</button>
        </span>
      </div>`;
    this.stage = root.querySelector(".lb-stage") as HTMLElement;
    this.img = root.querySelector(".lb-image") as HTMLImageElement;
    this.zoomLabel = root.querySelector(".lb-zoom") as HTMLElement;
    this.caption = root.querySelector(".lb-caption") as HTMLElement;
    this.prevButton = root.querySelector(".lb-prev") as HTMLButtonElement;
    this.nextButton = root.querySelector(".lb-next") as HTMLButtonElement;
    root.tabIndex = -1;
    root.hidden = true;
    this.wire();
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open(images: BookImage[], index: number): void {
    if (!images.length) return;
    this.returnFocus = document.activeElement;
    this.images = images;
    this.root.hidden = false;
    this.root.focus();
    this.show(index);
  }

  close(): void {
    this.root.hidden = true;
    this.img.removeAttribute("src");
    (this.returnFocus as HTMLElement | null)?.focus?.();
  }

  private show(index: number): void {
    this.index = (index + this.images.length) % this.images.length;
    const image = this.images[this.index];
    const many = this.images.length > 1;
    this.prevButton.hidden = !many;
    this.nextButton.hidden = !many;
    const position = many ? `${this.index + 1} / ${this.images.length}` : "";
    this.caption.textContent = [image.label, position].filter(Boolean).join("  ·  ");
    this.img.alt = image.label;
    this.img.style.visibility = "hidden";
    this.img.onload = () => {
      this.natural = { width: this.img.naturalWidth || 1, height: this.img.naturalHeight || 1 };
      this.img.style.width = `${this.natural.width}px`;
      this.img.style.height = `${this.natural.height}px`;
      this.fitToStage();
      this.img.style.visibility = "visible";
    };
    this.img.src = image.url();
  }

  private stageSize(): Size {
    return { width: this.stage.clientWidth, height: this.stage.clientHeight };
  }

  private apply(view: View, fitted = false): void {
    this.view = constrain(view, this.natural, this.stageSize());
    this.fitted = fitted;
    this.img.style.transform = `translate(${this.view.x}px, ${this.view.y}px) scale(${this.view.scale})`;
    this.zoomLabel.textContent = `${Math.round(this.view.scale * 100)}%`;
    this.stage.classList.toggle("lb-pannable", !fitted);
  }

  private fitToStage(): void {
    this.apply(fit(this.natural, this.stageSize()), true);
  }

  private centre(): [number, number] {
    const { width, height } = this.stageSize();
    return [width / 2, height / 2];
  }

  private zoomBy(factor: number): void {
    this.apply(zoomAt(this.view, factor, ...this.centre()));
  }

  private actualSize(): void {
    this.apply(zoomTo(this.view, 1, ...this.centre()));
  }

  private local(event: MouseEvent): [number, number] {
    const rect = this.stage.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  }

  private isBackdropClick(event: MouseEvent): boolean {
    const press = this.backdropPress;
    this.backdropPress = null;
    return press !== null && Math.hypot(event.clientX - press.x, event.clientY - press.y) < CLICK_SLOP_PX;
  }

  private act(action: string): void {
    const image = this.images[this.index];
    switch (action) {
      case "in": return this.zoomBy(ZOOM_STEP);
      case "out": return this.zoomBy(1 / ZOOM_STEP);
      case "fit": return this.fitToStage();
      case "actual": return this.actualSize();
      case "copy": return image && this.actions.copy(image, this.img);
      case "save": return image && this.actions.save(image);
      case "close": return this.close();
      case "prev": return this.show(this.index - 1);
      case "next": return this.show(this.index + 1);
    }
  }

  private wire(): void {
    this.root.addEventListener("click", (event) => {
      const button = (event.target as Element).closest("button");
      if (button?.dataset.act) this.act(button.dataset.act);
      else if (event.target === this.stage && this.isBackdropClick(event)) this.close();
    });
    this.prevButton.addEventListener("click", () => this.act("prev"));
    this.nextButton.addEventListener("click", () => this.act("next"));

    this.stage.addEventListener(
      "wheel",
      (event) => {
        event.preventDefault();
        const factor = wheelFactor(event.deltaY, event.deltaMode, event.ctrlKey);
        this.apply(zoomAt(this.view, factor, ...this.local(event)));
      },
      { passive: false },
    );

    this.stage.addEventListener("dblclick", (event) => {
      const fitS = fitScale(this.natural, this.stageSize());
      if (this.view.scale > fitS * 1.05) this.fitToStage();
      else this.apply(zoomTo(this.view, Math.max(fitS * 2, 1), ...this.local(event)));
    });

    this.stage.addEventListener("pointerdown", (event) => {
      this.backdropPress = event.target === this.stage ? { x: event.clientX, y: event.clientY } : null;
      if (event.button !== 0 || event.target !== this.img) return;
      this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, view: this.view };
      this.stage.setPointerCapture(event.pointerId);
      this.stage.classList.add("lb-dragging");
    });
    this.stage.addEventListener("pointermove", (event) => {
      const drag = this.drag;
      if (!drag || drag.id !== event.pointerId) return;
      this.apply({ ...drag.view, x: drag.view.x + event.clientX - drag.x, y: drag.view.y + event.clientY - drag.y });
    });
    const endDrag = (event: PointerEvent) => {
      if (this.drag?.id !== event.pointerId) return;
      this.drag = null;
      this.stage.classList.remove("lb-dragging");
    };
    this.stage.addEventListener("pointerup", endDrag);
    this.stage.addEventListener("pointercancel", endDrag);

    this.root.addEventListener("keydown", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const action = { Escape: "close", ArrowLeft: "prev", ArrowRight: "next", "+": "in", "=": "in", "-": "out", "0": "fit", "1": "actual" }[event.key];
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      this.act(action);
    });

    new ResizeObserver(() => {
      if (!this.isOpen) return;
      if (this.fitted) this.fitToStage();
      else this.apply(this.view);
    }).observe(this.stage);
  }
}
