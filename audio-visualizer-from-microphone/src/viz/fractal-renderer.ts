import { FractalVisualizer } from './fractal';
import type { FractalRequest, FractalResponse } from './fractal.worker';

/**
 * Draws the fractal mode. The per-pixel Julia set is computed in a Web Worker so it does not block the main
 * thread (bars, level meter and controls keep running smoothly); the newest finished frame is painted each time.
 * If workers are unavailable, it falls back to computing on the main thread.
 */
export class FractalRenderer {
  private worker: Worker | null = null;
  private fallback: FractalVisualizer | null = null;
  private busy = false;
  private latest: ImageData | null = null;

  constructor() {
    try {
      this.worker = new Worker(new URL('./fractal.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (event: MessageEvent<FractalResponse>) => {
        const { pixels, width, height } = event.data;
        this.latest = new ImageData(pixels, width, height);
        this.busy = false;
      };
      this.worker.onerror = () => this.useFallback();
    } catch {
      this.useFallback();
    }
  }

  get usesWorker(): boolean {
    return this.worker !== null;
  }

  private useFallback() {
    this.worker?.terminate();
    this.worker = null;
    this.busy = false;
    this.fallback ??= new FractalVisualizer();
  }

  draw(ctx: CanvasRenderingContext2D, data: Uint8Array) {
    if (!this.worker) {
      (this.fallback ??= new FractalVisualizer()).draw(ctx, data);
      return;
    }
    const { width, height } = ctx.canvas;
    if (!this.busy) {
      this.busy = true;
      this.worker.postMessage({ data: data.slice(), width, height } satisfies FractalRequest);
    }
    // Show the last finished frame (skipped while the size differs, e.g. after a resize or fullscreen change).
    if (this.latest && this.latest.width === width && this.latest.height === height) {
      ctx.putImageData(this.latest, 0, 0);
    }
  }
}
