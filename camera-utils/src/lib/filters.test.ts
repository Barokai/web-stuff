import { afterEach, describe, expect, it, vi } from 'vitest';
import { FILTER_NAMES, isFilterName, renderFiltered, type FilterName } from './filters';
import { ImageProcessor } from './image-processor';

const processor = new ImageProcessor();
const source = () =>
  ({ data: new Uint8ClampedArray([200, 100, 50, 255, 10, 20, 30, 255]), width: 2, height: 1 }) as ImageData;

function fakeCanvas() {
  const calls: { image?: ImageData } = {};
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ putImageData: (image: ImageData) => (calls.image = image) }),
  } as unknown as HTMLCanvasElement;
  return { canvas, calls };
}

describe('isFilterName', () => {
  it('accepts the known filters only', () => {
    FILTER_NAMES.forEach(name => expect(isFilterName(name)).toBe(true));
    expect(isFilterName('blur')).toBe(false);
    expect(isFilterName(undefined)).toBe(false);
  });
});

describe('renderFiltered', () => {
  it('sizes the canvas and leaves the original untouched', () => {
    const original = source();
    const { canvas, calls } = fakeCanvas();
    renderFiltered(processor, 'invert', original, canvas);
    expect([canvas.width, canvas.height]).toEqual([2, 1]);
    expect(Array.from(calls.image!.data.slice(0, 4))).toEqual([55, 155, 205, 255]);
    expect(Array.from(original.data.slice(0, 4))).toEqual([200, 100, 50, 255]);
  });

  it.each(['invert', 'grayscale', 'sepia', 'pixelate', 'edges'] as FilterName[])(
    'actually applies the %s filter (regression: the download used to skip sepia, pixelate and edges)',
    filter => {
      const { canvas, calls } = fakeCanvas();
      renderFiltered(processor, filter, source(), canvas);
      expect(Array.from(calls.image!.data)).not.toEqual(Array.from(source().data));
    },
  );

  it('leaves the pixels alone for "none"', () => {
    const { canvas, calls } = fakeCanvas();
    renderFiltered(processor, 'none', source(), canvas);
    expect(Array.from(calls.image!.data)).toEqual(Array.from(source().data));
  });

  it('applies brightness and contrast before the filter', () => {
    const { canvas, calls } = fakeCanvas();
    renderFiltered(processor, 'invert', source(), canvas, { brightness: 100, contrast: 0 });
    // +255 clamps every channel to 255, inversion then gives 0
    expect(Array.from(calls.image!.data.slice(0, 3))).toEqual([0, 0, 0]);
  });

  it('lets the ASCII filter draw by itself', () => {
    const drawn: string[] = [];
    const ascii = { toAscii: () => drawn.push('ascii'), adjust: () => {} } as unknown as ImageProcessor;
    const { canvas, calls } = fakeCanvas();
    renderFiltered(ascii, 'ascii', source(), canvas);
    expect(drawn).toEqual(['ascii']);
    expect(calls.image).toBeUndefined();
  });
});

describe('renderFiltered with a real ImageData class', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('hands real ImageData instances to the canvas (a plain object is rejected by browsers)', () => {
    class FakeImageData {
      constructor(
        readonly data: Uint8ClampedArray,
        readonly width: number,
        readonly height: number,
      ) {}
    }
    vi.stubGlobal('ImageData', FakeImageData);
    const { canvas, calls } = fakeCanvas();
    renderFiltered(processor, 'invert', source(), canvas);
    expect(calls.image).toBeInstanceOf(FakeImageData);
    expect(Array.from(calls.image!.data.slice(0, 3))).toEqual([55, 155, 205]);
  });
});
