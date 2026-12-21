/**
 * Zoom/pan maths for the image viewer, kept free of the DOM so it can be tested. The image is
 * drawn at (x, y) with size (width * scale, height * scale) inside a stage of stageWidth × stageHeight.
 */
export interface Size {
  width: number;
  height: number;
}

export interface View {
  scale: number;
  x: number;
  y: number;
}

export const MIN_SCALE = 0.05;
export const MAX_SCALE = 32;

const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

/** Largest scale that shows the whole image, never enlarging small images past 1:1. */
export function fitScale(image: Size, stage: Size, padding = 24): number {
  if (image.width <= 0 || image.height <= 0) return 1;
  const w = Math.max(1, stage.width - padding * 2);
  const h = Math.max(1, stage.height - padding * 2);
  return clampScale(Math.min(1, w / image.width, h / image.height));
}

/** The image at `scale`, centred in the stage. */
export function centred(image: Size, stage: Size, scale: number): View {
  const s = clampScale(scale);
  return { scale: s, x: (stage.width - image.width * s) / 2, y: (stage.height - image.height * s) / 2 };
}

export function fit(image: Size, stage: Size): View {
  return centred(image, stage, fitScale(image, stage));
}

/** Zooms by `factor` keeping the image point under (px, py) fixed on screen. */
export function zoomAt(view: View, factor: number, px: number, py: number): View {
  const scale = clampScale(view.scale * factor);
  const ratio = scale / view.scale;
  return { scale, x: px - (px - view.x) * ratio, y: py - (py - view.y) * ratio };
}

/** Sets an absolute scale around (px, py). */
export function zoomTo(view: View, scale: number, px: number, py: number): View {
  return zoomAt(view, clampScale(scale) / view.scale, px, py);
}

/**
 * Keeps at least `margin` px of the image on screen so it can never be lost off an edge.
 * A small image stays where it is; it just cannot leave the stage.
 */
export function constrain(view: View, image: Size, stage: Size, margin = 48): View {
  const w = image.width * view.scale;
  const h = image.height * view.scale;
  const mx = Math.min(margin, w);
  const my = Math.min(margin, h);
  const x = Math.min(stage.width - mx, Math.max(mx - w, view.x));
  const y = Math.min(stage.height - my, Math.max(my - h, view.y));
  return { ...view, x, y };
}

/** Wheel delta → zoom factor. Trackpad pinches arrive as ctrl+wheel with small deltas. */
export function wheelFactor(deltaY: number, deltaMode: number, pinch: boolean): number {
  const pixels = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  const sensitivity = pinch ? 0.01 : 0.0015;
  return Math.exp(-pixels * sensitivity);
}
