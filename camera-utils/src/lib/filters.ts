import type { ImageProcessor } from './image-processor';

export const FILTER_NAMES = ['none', 'invert', 'grayscale', 'ascii', 'sepia', 'pixelate', 'edges'] as const;
export type FilterName = (typeof FILTER_NAMES)[number];

export function isFilterName(value: string | undefined): value is FilterName {
  return FILTER_NAMES.includes(value as FilterName);
}

export interface Adjustments {
  /** -100..100 */
  brightness: number;
  /** -100..100 */
  contrast: number;
}

export const NO_ADJUSTMENTS: Adjustments = { brightness: 0, contrast: 0 };

/** A copy of the image. Real canvases only accept real ImageData; the plain-object fallback is for tests (no DOM). */
function copyImage(source: ImageData): ImageData {
  const data = new Uint8ClampedArray(source.data);
  return typeof ImageData === 'undefined'
    ? ({ data, width: source.width, height: source.height } as ImageData)
    : new ImageData(data, source.width, source.height);
}

/**
 * Draws `source` onto `canvas` with the adjustments and the filter applied. This is the single code path for both the
 * on-screen preview and the download, so what you see is what you get.
 */
export function renderFiltered(
  processor: ImageProcessor,
  filter: FilterName,
  source: ImageData,
  canvas: HTMLCanvasElement,
  adjustments: Adjustments = NO_ADJUSTMENTS,
): void {
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d')!;
  // Work on a copy so the captured original stays untouched.
  const image = copyImage(source);

  processor.adjust(image, adjustments.brightness, adjustments.contrast);
  switch (filter) {
    case 'invert':
      processor.invertColors(image);
      break;
    case 'grayscale':
      processor.grayscale(image);
      break;
    case 'sepia':
      processor.sepia(image);
      break;
    case 'pixelate':
      processor.pixelate(image);
      break;
    case 'edges':
      processor.edgeDetection(image);
      break;
    case 'ascii':
      processor.toAscii(image, canvas); // draws on the canvas itself
      return;
    default:
      break;
  }
  ctx.putImageData(image, 0, 0);
}
