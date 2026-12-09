import { describe, expect, it } from 'vitest';
import { ImageProcessor } from './image-processor';

const processor = new ImageProcessor();
const image = (pixels: number[][], width = pixels.length, height = 1) =>
  ({ data: new Uint8ClampedArray(pixels.flatMap(([r, g, b, a = 255]) => [r, g, b, a])), width, height }) as ImageData;
const px = (img: ImageData, i: number) => Array.from(img.data.slice(i * 4, i * 4 + 4));

describe('invertColors', () => {
  it('inverts RGB and keeps alpha', () => {
    const img = image([[0, 100, 255, 7]]);
    processor.invertColors(img);
    expect(px(img, 0)).toEqual([255, 155, 0, 7]);
  });
});

describe('grayscale', () => {
  it('uses the channel average', () => {
    const img = image([[30, 60, 90]]);
    processor.grayscale(img);
    expect(px(img, 0)).toEqual([60, 60, 60, 255]);
  });
});

describe('sepia', () => {
  it('turns white into the sepia white point, clamped to 255', () => {
    const img = image([[255, 255, 255]]);
    processor.sepia(img);
    expect(px(img, 0)).toEqual([255, 255, 239, 255]);
  });
  it('keeps black black', () => {
    const img = image([[0, 0, 0]]);
    processor.sepia(img);
    expect(px(img, 0)).toEqual([0, 0, 0, 255]);
  });
});

describe('pixelate', () => {
  it('averages each block, including partial blocks at the edge', () => {
    const img = image([[0, 0, 0], [100, 100, 100], [200, 200, 200]], 3, 1);
    processor.pixelate(img, 2);
    expect(px(img, 0)).toEqual([50, 50, 50, 255]);
    expect(px(img, 1)).toEqual([50, 50, 50, 255]);
    expect(px(img, 2)).toEqual([200, 200, 200, 255]);
  });
});

describe('edgeDetection', () => {
  it('turns a hard vertical edge white and flat areas black', () => {
    // 5x3: left two columns black, right three white
    const row = [[0, 0, 0], [0, 0, 0], [255, 255, 255], [255, 255, 255], [255, 255, 255]];
    const img = image([...row, ...row, ...row], 5, 3);
    processor.edgeDetection(img);
    const middleRow = (x: number) => px(img, 5 + x);
    expect(middleRow(1)[0]).toBe(255); // next to the edge
    expect(middleRow(2)[0]).toBe(255);
    expect(middleRow(3)[0]).toBe(0); // flat white
    expect(middleRow(1)[3]).toBe(255);
  });
});

describe('adjust', () => {
  it('does nothing at 0/0', () => {
    const img = image([[10, 128, 250]]);
    processor.adjust(img, 0, 0);
    expect(px(img, 0)).toEqual([10, 128, 250, 255]);
  });
  it('brightness shifts every channel (clamped) and keeps alpha', () => {
    const img = image([[100, 200, 250, 9]]);
    processor.adjust(img, 20, 0); // +51
    expect(px(img, 0)).toEqual([151, 251, 255, 9]);
    processor.adjust(img, -100, 0); // -255
    expect(px(img, 0)).toEqual([0, 0, 0, 9]);
  });
  it('positive contrast pushes values away from mid-grey, negative pulls them towards it', () => {
    const more = image([[100, 128, 160]]);
    processor.adjust(more, 0, 50);
    expect(more.data[0]).toBeLessThan(100);
    expect(more.data[1]).toBe(128);
    expect(more.data[2]).toBeGreaterThan(160);
    const less = image([[100, 128, 160]]);
    processor.adjust(less, 0, -50);
    expect(less.data[0]).toBeGreaterThan(100);
    expect(less.data[2]).toBeLessThan(160);
  });
  it('clamps out-of-range slider values', () => {
    const a = image([[100, 100, 100]]);
    const b = image([[100, 100, 100]]);
    processor.adjust(a, 500, -500);
    processor.adjust(b, 100, -100);
    expect(px(a, 0)).toEqual(px(b, 0));
  });
});
