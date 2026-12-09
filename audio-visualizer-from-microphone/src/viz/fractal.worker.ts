import { FractalVisualizer } from './fractal';

export interface FractalRequest {
  data: Uint8Array;
  width: number;
  height: number;
}

export interface FractalResponse {
  pixels: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
}

const fractal = new FractalVisualizer();

self.onmessage = (event: MessageEvent<FractalRequest>) => {
  const { data, width, height } = event.data;
  const pixels = fractal.render(data, width, height);
  (self as unknown as Worker).postMessage({ pixels, width, height } satisfies FractalResponse, [pixels.buffer]);
};
